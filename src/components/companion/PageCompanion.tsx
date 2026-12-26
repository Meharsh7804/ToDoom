import { useCallback, useEffect, useRef, useState } from 'react'
import { Companion, type CompanionSize } from './Companion'
import {
  COMPANION_GESTURE_LABELS,
  PAGE_COMPANION_BEHAVIOUR,
  PLAYFUL_SIDE_EYE_REACTION,
  WELCOME_REACTION,
  acceptReaction,
  createCelebrationReaction,
  createEventReaction,
  createReactionGateState,
  createUnlockReaction,
  resolveAmbientPose,
  type CompanionPageKey,
  type CompanionPose,
  type CompanionReaction,
  type ReactionGateState,
} from '../../domain/companion/behaviour'
import type { CompanionProfile } from '../../domain/companion/types'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { usePreviewData } from '../../state/preview-data'

export interface CompanionReactionRequest {
  reaction: CompanionReaction
  nonce: number
  /** Explicit Studio previews always restart immediately. */
  force?: boolean
}

interface PageCompanionProps {
  page: CompanionPageKey
  /** Ambient variation chosen by the page from real state (e.g. empty list). */
  context?: string
  /** Override part of the ambient pose (Companion Studio personality preview). */
  poseOverride?: Partial<CompanionPose>
  /** Explicit non-verbal reaction, e.g. from Companion Studio controls. */
  reactionRequest?: CompanionReactionRequest | null
  /** Play one welcoming wave on mount (Companion Studio). */
  welcome?: boolean
  /** Preview a draft profile without saving (Companion Studio). */
  profileOverride?: CompanionProfile
  /** Keep the preview visible even when the saved companion is disabled. */
  alwaysVisible?: boolean
  /** Watch real app events, unlocks and celebrations for reactions. */
  watchEvents?: boolean
  /** Tapping Momo answers with a playful side-eye (never a message box). */
  interactive?: boolean
  size?: CompanionSize
  className?: string
}

interface ActiveReaction {
  reaction: CompanionReaction
  endsAt: number
  token: number
}

const FIDGET_INTERVAL_MS = {
  minimal: 0,
  balanced: 12000,
  frequent: 7500,
} as const

/**
 * Shared contextual companion presence.
 *
 * Every page mounts this one component with its page key; placement, ambient
 * pose, contextual variations and event reactions all come from the shared
 * companion behaviour definitions. Momo only communicates non-verbally.
 */
export function PageCompanion({
  page,
  context,
  poseOverride,
  reactionRequest,
  welcome = false,
  profileOverride,
  alwaysVisible = false,
  watchEvents = true,
  interactive = true,
  size = 'md',
  className,
}: PageCompanionProps) {
  const {
    ready,
    companionProfile,
    companionEvents,
    userUnlocks,
    celebrationHistory,
  } = usePreviewData()
  const profile = profileOverride ?? companionProfile
  const settings = profile.interactionSettings
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

  const [activeState, setActiveState] = useState<ActiveReaction | null>(null)
  const activeRef = useRef<ActiveReaction | null>(null)
  const gateRef = useRef<ReactionGateState>(createReactionGateState())
  const tokenRef = useRef(0)

  /** Apply a reaction through the shared priority + cooldown gate. */
  const applyReaction = useCallback((candidate: CompanionReaction, force = false) => {
    const now = Date.now()
    let accepted = false
    if (force) {
      gateRef.current = {
        active: { reaction: candidate, endsAt: now + candidate.durationMs },
        cooldowns: { ...gateRef.current.cooldowns, [candidate.cooldownKey]: now + candidate.cooldownMs },
      }
      accepted = true
    } else {
      const result = acceptReaction(gateRef.current, candidate, now)
      gateRef.current = result.state
      accepted = result.accepted
    }
    if (!accepted) return
    const next: ActiveReaction = {
      reaction: candidate,
      endsAt: gateRef.current.active?.endsAt ?? now + candidate.durationMs,
      token: ++tokenRef.current,
    }
    activeRef.current = next
    setActiveState(next)
  }, [])

  // Timer lives in its own effect keyed by the active reaction so a StrictMode
  // re-run safely restores it instead of losing the timeout.
  useEffect(() => {
    if (!activeState) return
    const remaining = Math.max(0, activeState.endsAt - Date.now())
    const timer = window.setTimeout(() => {
      if (activeRef.current?.token !== activeState.token) return
      activeRef.current = null
      setActiveState((current) => (current?.token === activeState.token ? null : current))
      if (gateRef.current.active?.reaction.id === activeState.reaction.id) {
        gateRef.current = { ...gateRef.current, active: null }
      }
    }, remaining)
    return () => window.clearTimeout(timer)
  }, [activeState])

  // Prime the snapshot once real data is ready, then react only to what is new.
  const primedRef = useRef(false)
  const seenEventsRef = useRef<Set<string>>(new Set())
  const seenUnlocksRef = useRef<Set<string>>(new Set())
  const seenCelebrationsRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (!ready) return
    if (!primedRef.current) {
      primedRef.current = true
      seenEventsRef.current = new Set(companionEvents.map((item) => item.id))
      seenUnlocksRef.current = new Set(userUnlocks.map((item) => item.id))
      seenCelebrationsRef.current = new Set(celebrationHistory.map((item) => item.id))
      return
    }

    const freshEvents = companionEvents.filter((item) => !seenEventsRef.current.has(item.id))
    const freshUnlocks = userUnlocks.filter((item) => !seenUnlocksRef.current.has(item.id))
    const freshCelebrations = celebrationHistory.filter((item) => !seenCelebrationsRef.current.has(item.id))
    for (const item of companionEvents) seenEventsRef.current.add(item.id)
    for (const item of userUnlocks) seenUnlocksRef.current.add(item.id)
    for (const item of celebrationHistory) seenCelebrationsRef.current.add(item.id)

    if (!freshEvents.length && !freshUnlocks.length && !freshCelebrations.length) return
    if (!watchEvents || !settings.enabled || settings.muted) return

    // companionEvents is newest-first; replay the batch oldest-first so a later
    // higher-priority event can interrupt an earlier lower-priority one.
    for (const event of [...freshEvents].reverse()) {
      applyReaction(createEventReaction(event.eventType, event.id))
    }
    for (const unlock of freshUnlocks) {
      applyReaction(createUnlockReaction(unlock.id))
    }
    for (const celebration of freshCelebrations) {
      applyReaction(createCelebrationReaction(celebration.id))
    }
  }, [
    ready,
    companionEvents,
    userUnlocks,
    celebrationHistory,
    watchEvents,
    settings.enabled,
    settings.muted,
    applyReaction,
  ])

  // Companion Studio opens with a welcoming wave.
  const welcomePlayedRef = useRef(false)
  useEffect(() => {
    if (!ready || !welcome || welcomePlayedRef.current) return
    welcomePlayedRef.current = true
    applyReaction({ ...WELCOME_REACTION, id: `studio:welcome:${Date.now()}` }, true)
  }, [ready, welcome, applyReaction])

  // Explicit reaction requests from Companion Studio controls.
  const lastRequestRef = useRef(0)
  useEffect(() => {
    if (!reactionRequest) return
    if (reactionRequest.nonce === lastRequestRef.current) return
    lastRequestRef.current = reactionRequest.nonce
    applyReaction(reactionRequest.reaction, reactionRequest.force ?? false)
  }, [reactionRequest, applyReaction])

  const useContext = settings.contextualMessages !== false
  const ambientPose = resolveAmbientPose(page, useContext ? context : undefined, poseOverride)

  // Subtle ambient life for sitting poses, paced by the frequency preference.
  useEffect(() => {
    if (page === 'companion' || !ready) return
    if (!settings.enabled || !settings.animationsEnabled || reducedMotion) return
    const interval = FIDGET_INTERVAL_MS[settings.frequency]
    if (!interval) return
    if (ambientPose.prop !== 'none') return
    if (ambientPose.gesture !== 'sit' && ambientPose.gesture !== 'idle') return
    const timer = window.setInterval(() => {
      applyReaction({
        id: `ambient:fidget:${Date.now()}`,
        mood: 'curious',
        gesture: 'look-around',
        prop: 'none',
        priority: 0,
        durationMs: 2800,
        cooldownKey: 'ambient:fidget',
        cooldownMs: 3000,
      })
    }, interval)
    return () => window.clearInterval(timer)
  }, [
    page,
    ready,
    settings.enabled,
    settings.animationsEnabled,
    settings.frequency,
    reducedMotion,
    ambientPose.prop,
    ambientPose.gesture,
    applyReaction,
  ])

  const playPlayfully = () => {
    // Tapping Momo always answers, even in the middle of a bigger reaction.
    applyReaction({ ...PLAYFUL_SIDE_EYE_REACTION, id: `playful:${Date.now()}` }, true)
  }

  if (!settings.enabled && !alwaysVisible) return null

  const pose: CompanionPose = activeState
    ? {
        mood: activeState.reaction.mood,
        gesture: activeState.reaction.gesture,
        prop: activeState.reaction.prop,
      }
    : ambientPose
  const placement = PAGE_COMPANION_BEHAVIOUR[page].placement
  const name = profile.name.trim() || 'Momo'
  const poseLabel = COMPANION_GESTURE_LABELS[pose.gesture]
  const accessibleName = `${name}: ${poseLabel}`

  return (
    <div
      className={['companion-presence', `companion-presence--${placement}`, className ?? '']
        .filter(Boolean)
        .join(' ')}
      data-placement={placement}
      data-context={context ?? 'ambient'}
      data-mood={pose.mood}
      data-gesture={pose.gesture}
      data-prop={pose.prop}
      data-reacting={activeState ? 'true' : 'false'}
    >
      {interactive ? (
        <button
          type="button"
          className="companion-presence__trigger"
          onClick={playPlayfully}
          aria-label={accessibleName}
        >
          <Companion
            mood={pose.mood}
            gesture={pose.gesture}
            prop={pose.prop}
            size={size}
            characterId={profile.characterId}
            appearance={profile.appearance}
            animated={settings.animationsEnabled}
            alt=""
          />
        </button>
      ) : (
        <Companion
          mood={pose.mood}
          gesture={pose.gesture}
          prop={pose.prop}
          size={size}
          characterId={profile.characterId}
          appearance={profile.appearance}
          animated={settings.animationsEnabled}
          alt={accessibleName}
        />
      )}
    </div>
  )
}
