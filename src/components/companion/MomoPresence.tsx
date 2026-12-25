import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { X } from 'lucide-react'
import { usePreviewData } from '../../state/preview-data'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { Companion } from './Companion'
import type { CompanionMood } from './moods'
import { isHabitScheduledOn } from '../../domain/habits/scheduling'

interface BubbleState {
  key: string
  message: string
  mood: CompanionMood
  interactionId?: string
}

const BUBBLE_MS = 6000
const BURST_MS = 2800

function latestBy<T extends { id: string; createdAt: string }>(items: readonly T[]): T | undefined {
  let best: T | undefined
  for (const item of items) {
    if (!best || item.createdAt > best.createdAt) best = item
  }
  return best
}

/** Short on-tap line per route, used only when the user asks Momo a question. */
function contextualLine(pathname: string, done: number, total: number, name: string, hour: number): { message: string; mood: CompanionMood } {
  if (total > 0 && done === total) return { message: 'Everything planned is done. Lovely.', mood: 'celebrating' }
  if (pathname.startsWith('/habits')) return { message: 'Small steps, tied to cues.', mood: 'curious' }
  if (pathname.startsWith('/growth')) return { message: 'Patterns, not scores.', mood: 'thinking' }
  if (pathname.startsWith('/reviews')) return { message: 'Your words stay yours.', mood: 'supportive' }
  if (pathname.startsWith('/rewards')) return { message: 'Look what showing up built.', mood: 'happy' }
  if (pathname.startsWith('/world')) return { message: 'Your little room, shaped by showing up.', mood: 'happy' }
  if (pathname.startsWith('/profile')) return { message: 'Looking good, together.', mood: 'happy' }
  if (pathname.startsWith('/calendar')) return { message: 'Every dot is a real day.', mood: 'thinking' }
  if (hour >= 21 || hour < 5) return { message: 'Late night — gentle is good.', mood: 'sleepy' }
  if (done > 0) return { message: `${done} ${done === 1 ? 'win' : 'wins'} so far today.`, mood: 'happy' }
  return { message: `Hi ${name}. Start small today.`, mood: 'happy' }
}

/**
 * Momo's persistent presence on mobile/tablet: a small floating companion
 * that stays quiet until something happens — a completion earns a +XP float
 * and a brief expression change, milestones pop a short bubble, and tapping
 * Momo asks for a one-line thought. Bubbles fade on their own; nothing here
 * blocks the workflow. Hidden at desktop widths, where the panel lives.
 */
export function MomoPresence() {
  const location = useLocation()
  const isPhone = useMediaQuery('(max-width: 767px)')
  const {
    ready, profile, habits, completions, todayTasks, todayKey,
    companionProfile, companionInteractions, rewardTransactions, celebrationHistory,
    dismissCompanionInteraction, setError,
  } = usePreviewData()
  const [bubble, setBubble] = useState<BubbleState | null>(null)
  const [xpFloat, setXpFloat] = useState<{ key: string; amount: number } | null>(null)
  const [burstMood, setBurstMood] = useState<CompanionMood | null>(null)
  const [scrolling, setScrolling] = useState(false)

  const primedRef = useRef(false)
  const seenInteractionRef = useRef<string | null>(null)
  const seenTransactionRef = useRef<string | null>(null)
  const seenCelebrationRef = useRef<string | null>(null)
  const bubbleTimerRef = useRef<number | undefined>(undefined)
  const burstTimerRef = useRef<number | undefined>(undefined)
  const xpTimerRef = useRef<number | undefined>(undefined)

  const latestInteraction = useMemo(() => latestBy(companionInteractions), [companionInteractions])
  const latestTransaction = useMemo(() => latestBy(rewardTransactions), [rewardTransactions])
  const latestCelebration = useMemo(
    () => latestBy(celebrationHistory.filter((item) => !item.dismissedAt)),
    [celebrationHistory],
  )

  const doneToday = completions.filter((item) => item.scheduledDate === todayKey && item.status === 'completed').length
    + todayTasks.filter((task) => task.status === 'completed').length
  const totalToday = habits.filter((habit) => isHabitScheduledOn(habit, todayKey, profile?.timezone)).length + todayTasks.length
  // oxlint-disable-next-line react/purity
  const hour = Number(new Intl.DateTimeFormat('en', { hour: '2-digit', hourCycle: 'h23', timeZone: profile?.timezone }).format(new Date()))

  const showBubble = (next: BubbleState, holdMs = BUBBLE_MS) => {
    window.clearTimeout(bubbleTimerRef.current)
    setBubble(next)
    bubbleTimerRef.current = window.setTimeout(() => setBubble(null), holdMs)
  }
  const burst = (mood: CompanionMood) => {
    window.clearTimeout(burstTimerRef.current)
    setBurstMood(mood)
    burstTimerRef.current = window.setTimeout(() => setBurstMood(null), BURST_MS)
  }

  // Prime the "seen" baseline once data loads so old activity never pops.
  useEffect(() => {
    if (!ready || primedRef.current) return
    primedRef.current = true
    seenInteractionRef.current = latestInteraction?.id ?? null
    seenTransactionRef.current = latestTransaction?.id ?? null
    seenCelebrationRef.current = latestCelebration?.id ?? null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  // New companion interaction (habit/task done, streak, milestone, missed…)
  useEffect(() => {
    if (!primedRef.current || !latestInteraction) return
    if (seenInteractionRef.current === latestInteraction.id) return
    seenInteractionRef.current = latestInteraction.id
    if (latestInteraction.dismissedAt) return
    // oxlint-disable-next-line react/set-state-in-effect
    burst(latestInteraction.expression)
    showBubble({ key: latestInteraction.id, message: latestInteraction.message, mood: latestInteraction.expression, interactionId: latestInteraction.id })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestInteraction])

  // New Growth Points → satisfying +XP float beside Momo.
  useEffect(() => {
    if (!primedRef.current || !latestTransaction) return
    if (seenTransactionRef.current === latestTransaction.id) return
    seenTransactionRef.current = latestTransaction.id
    if (latestTransaction.amount > 0) {
      window.clearTimeout(xpTimerRef.current)
      // oxlint-disable-next-line react/set-state-in-effect
      setXpFloat({ key: latestTransaction.id, amount: latestTransaction.amount })
      xpTimerRef.current = window.setTimeout(() => setXpFloat(null), 2400)
      burst('happy')
    } else if (latestTransaction.amount < 0) {
      burst('supportive')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestTransaction])

  // Level-ups and major milestones get a celebrating bubble.
  useEffect(() => {
    if (!primedRef.current || !latestCelebration) return
    if (seenCelebrationRef.current === latestCelebration.id) return
    seenCelebrationRef.current = latestCelebration.id
    burst('celebrating')
    showBubble({
      key: `celebration:${latestCelebration.id}`,
      message: latestCelebration.title,
      mood: 'celebrating',
    }, 6500)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestCelebration])

  // Fade while the user is scrolling so Momo never fights for attention mid-swipe.
  useEffect(() => {
    let timer: number | undefined
    const onScroll = () => {
      // oxlint-disable-next-line react/set-state-in-effect
      setScrolling(true)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setScrolling(false), 900)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); window.clearTimeout(timer) }
  }, [])

  useEffect(() => () => {
    window.clearTimeout(bubbleTimerRef.current)
    window.clearTimeout(burstTimerRef.current)
    window.clearTimeout(xpTimerRef.current)
  }, [])

  const settings = companionProfile.interactionSettings
  if (!ready || !settings.enabled || !settings.contextualMessages) return null
  if (location.pathname.startsWith('/companion') || location.pathname.startsWith('/onboarding')) return null
  // On phones, Home's cinematic hero already hosts Momo in the scene.
  if (isPhone && location.pathname === '/home') return null

  const name = companionProfile.name || 'Momo'
  const ambientMood: CompanionMood = totalToday > 0 && doneToday === totalToday
    ? 'celebrating'
    : bubble?.mood ?? burstMood ?? (hour >= 21 || hour < 5 ? 'sleepy' : doneToday > 0 ? 'happy' : 'idle')
  const mood: CompanionMood = bubble?.mood ?? burstMood ?? ambientMood

  const dismissBubble = () => {
    window.clearTimeout(bubbleTimerRef.current)
    setBubble(null)
    if (bubble?.interactionId) {
      void dismissCompanionInteraction(bubble.interactionId).catch((cause: unknown) =>
        setError(cause instanceof Error ? cause.message : 'Could not dismiss that message.'))
    }
  }

  const onTapMomo = () => {
    if (bubble) {
      dismissBubble()
      return
    }
    if (settings.muted) return
    if (latestInteraction && !latestInteraction.dismissedAt) {
      showBubble({ key: `tap:${latestInteraction.id}:${Date.now()}`, message: latestInteraction.message, mood: latestInteraction.expression, interactionId: latestInteraction.id })
      return
    }
    const line = contextualLine(location.pathname, doneToday, totalToday, profile?.displayName?.trim().split(/\s+/)[0] ?? 'there', hour)
    showBubble({ key: `tap:${location.pathname}:${Date.now()}`, message: line.message, mood: line.mood })
  }

  return (
    <div className="momo-presence" data-bubble={bubble ? 'true' : 'false'} data-scrolling={scrolling ? 'true' : 'false'}>
      {bubble && (
        <div className="momo-presence__bubble" role="status">
          <p aria-live="polite">{bubble.message}</p>
          <button type="button" className="momo-presence__dismiss" onClick={dismissBubble} aria-label={`Dismiss message from ${name}`}>
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}
      {xpFloat && settings.animationsEnabled && (
        <span key={xpFloat.key} className="momo-presence__xp" aria-hidden="true">+{xpFloat.amount} XP</span>
      )}
      {settings.muted ? (
        <Link to="/companion" className="momo-presence__avatar" aria-label={`${name} — messages muted. Open companion settings`}>
          <Companion mood="idle" size="sm" characterId={companionProfile.characterId} appearance={companionProfile.appearance} animated={false} />
        </Link>
      ) : (
        <button
          type="button"
          className="momo-presence__avatar"
          onClick={onTapMomo}
          aria-label={bubble ? `Hide ${name}'s message` : `Ask ${name}`}
          aria-expanded={Boolean(bubble)}
        >
          <Companion mood={mood} size="sm" characterId={companionProfile.characterId} appearance={companionProfile.appearance} animated={settings.animationsEnabled} />
        </button>
      )}
    </div>
  )
}
