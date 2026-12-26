import type {
  CompanionEventType,
  CompanionExpression,
  CompanionPersonalityPreset,
} from './types.ts'

/**
 * Shared, non-verbal companion language.
 *
 * Every surface renders the same Momo through a `CompanionPose`:
 * an expression (`mood`), a full-body `gesture`, and an optional held `prop`.
 * Pages only configure placement + ambient pose; real app events are mapped
 * to reaction drafts here so behaviour stays consistent everywhere.
 */
export type CompanionGesture =
  | 'idle'
  | 'look-around'
  | 'wave'
  | 'stretch'
  | 'sit'
  | 'sleep'
  | 'celebrate'
  | 'cheer'
  | 'curious'
  | 'surprised'
  | 'disappointed'
  | 'side-eye'
  | 'hold'
  | 'peek'
  | 'inspect'
  | 'point'
  | 'think'

export type CompanionProp = 'none' | 'dumbbell' | 'magnifier' | 'gift'

/** Plain-language pose descriptions used for accessible names. */
export const COMPANION_GESTURE_LABELS: Record<CompanionGesture, string> = {
  idle: 'resting',
  'look-around': 'looking around',
  wave: 'waving',
  stretch: 'stretching',
  sit: 'sitting',
  sleep: 'sleeping',
  celebrate: 'celebrating',
  cheer: 'cheering',
  curious: 'looking curious',
  surprised: 'surprised',
  disappointed: 'a little disappointed',
  'side-eye': 'giving a playful side-eye',
  hold: 'holding something',
  peek: 'peeking out',
  inspect: 'inspecting',
  point: 'pointing',
  think: 'thinking',
}

export type CompanionPlacement =
  | 'hero'
  | 'greeting'
  | 'peek'
  | 'chart'
  | 'gift'
  | 'profile'
  | 'studio'

export type CompanionPageKey = 'home' | 'habits' | 'growth' | 'companion' | 'rewards' | 'profile'

export interface CompanionPose {
  mood: CompanionExpression
  gesture: CompanionGesture
  prop: CompanionProp
}

export interface CompanionReaction extends CompanionPose {
  id: string
  priority: number
  durationMs: number
  cooldownKey: string
  cooldownMs: number
}

export type CompanionReactionDraft = Omit<CompanionReaction, 'id'> & { id?: string }

export interface PageCompanionBehaviour {
  placement: CompanionPlacement
  ambient: CompanionPose
  /** Ambient variations chosen by the page from real state (e.g. empty list). */
  contexts: Record<string, CompanionPose>
}

const pose = (
  mood: CompanionExpression,
  gesture: CompanionGesture,
  prop: CompanionProp = 'none',
): CompanionPose => ({ mood, gesture, prop })

export const PAGE_COMPANION_BEHAVIOUR: Record<CompanionPageKey, PageCompanionBehaviour> = {
  home: {
    placement: 'hero',
    ambient: pose('idle', 'sit'),
    contexts: {
      active: pose('happy', 'wave'),
      complete: pose('celebrating', 'celebrate'),
      night: pose('sleepy', 'sleep'),
    },
  },
  habits: {
    placement: 'peek',
    ambient: pose('curious', 'peek', 'dumbbell'),
    contexts: {
      list: pose('curious', 'peek', 'dumbbell'),
      empty: pose('thinking', 'think'),
    },
  },
  growth: {
    placement: 'chart',
    ambient: pose('curious', 'inspect', 'magnifier'),
    contexts: {
      chart: pose('curious', 'inspect', 'magnifier'),
      empty: pose('curious', 'inspect', 'magnifier'),
      milestone: pose('happy', 'point'),
    },
  },
  companion: {
    placement: 'studio',
    ambient: pose('happy', 'wave'),
    contexts: {
      calm: pose('supportive', 'sit'),
    },
  },
  rewards: {
    placement: 'gift',
    ambient: pose('happy', 'hold', 'gift'),
    contexts: {
      complete: pose('celebrating', 'celebrate', 'gift'),
      quiet: pose('supportive', 'hold', 'gift'),
    },
  },
  profile: {
    placement: 'profile',
    ambient: pose('happy', 'sit'),
    contexts: {
      welcome: pose('happy', 'wave'),
    },
  },
}

export function resolveAmbientPose(
  page: CompanionPageKey,
  context?: string,
  override?: Partial<CompanionPose>,
): CompanionPose {
  const behaviour = PAGE_COMPANION_BEHAVIOUR[page]
  const base = (context && behaviour.contexts[context]) || behaviour.ambient
  if (!override) return base
  return {
    mood: override.mood ?? base.mood,
    gesture: override.gesture ?? base.gesture,
    prop: override.prop ?? base.prop,
  }
}

type ReactionDraftCore = Omit<CompanionReactionDraft, 'id'>

const reaction = (
  mood: CompanionExpression,
  gesture: CompanionGesture,
  prop: CompanionProp,
  priority: number,
  durationMs: number,
  cooldownKey: string,
  cooldownMs: number,
): ReactionDraftCore => ({ mood, gesture, prop, priority, durationMs, cooldownKey, cooldownMs })

/** Real companion events mapped to non-verbal reactions with priority + cooldown. */
export const EVENT_REACTIONS: Record<CompanionEventType, ReactionDraftCore> = {
  USER_ONBOARDED: reaction('happy', 'wave', 'none', 2, 3000, 'wave', 1800),
  USER_RETURNED: reaction('happy', 'wave', 'none', 2, 3000, 'wave', 1800),
  DAILY_PLAN_OPENED: reaction('curious', 'look-around', 'none', 1, 2400, 'look', 1800),
  DAILY_PLAN_COMPLETED: reaction('celebrating', 'celebrate', 'none', 5, 4800, 'big-celebration', 5000),
  HABIT_CREATED: reaction('curious', 'inspect', 'magnifier', 2, 2800, 'inspect', 2400),
  HABIT_COMPLETED: reaction('celebrating', 'celebrate', 'none', 3, 3400, 'habit-complete', 2600),
  HABIT_UNDONE: reaction('supportive', 'sit', 'none', 1, 2200, 'quiet', 2200),
  HABIT_MISSED: reaction('supportive', 'disappointed', 'none', 2, 3000, 'disappointed', 4200),
  HABIT_RESUMED: reaction('excited', 'stretch', 'dumbbell', 2, 3200, 'stretch', 3200),
  HABIT_STREAK_MILESTONE: reaction('celebrating', 'celebrate', 'none', 5, 4600, 'big-celebration', 5000),
  HABIT_TARGET_CHANGED: reaction('thinking', 'inspect', 'magnifier', 2, 2800, 'inspect', 2400),
  TASK_CREATED: reaction('curious', 'look-around', 'none', 1, 2400, 'look', 1800),
  TASK_COMPLETED: reaction('excited', 'cheer', 'none', 3, 3200, 'task-complete', 2400),
  TASK_UNDONE: reaction('supportive', 'sit', 'none', 1, 2200, 'quiet', 2200),
  TASK_POSTPONED: reaction('thinking', 'think', 'none', 1, 2400, 'think', 2400),
  TASK_RESCHEDULED: reaction('thinking', 'think', 'none', 1, 2400, 'think', 2400),
  WEEKLY_REVIEW_COMPLETED: reaction('happy', 'sit', 'none', 2, 3000, 'review', 3000),
  MONTHLY_REVIEW_COMPLETED: reaction('celebrating', 'celebrate', 'none', 3, 3600, 'review', 3000),
  PERSONAL_RECORD_ACHIEVED: reaction('celebrating', 'celebrate', 'none', 5, 4600, 'big-celebration', 5000),
  CONSISTENCY_IMPROVED: reaction('excited', 'point', 'none', 3, 3600, 'insight', 3000),
  CONSISTENCY_DECLINED: reaction('supportive', 'disappointed', 'none', 2, 3000, 'disappointed', 4200),
  JOURNAL_ENTRY_CREATED: reaction('supportive', 'sit', 'none', 1, 2200, 'quiet', 2200),
  COMPANION_PROFILE_UPDATED: reaction('happy', 'wave', 'none', 2, 2800, 'profile-updated', 1600),
}

export function createEventReaction(eventType: CompanionEventType, eventId: string): CompanionReaction {
  return { ...EVENT_REACTIONS[eventType], id: `event:${eventId}` }
}

/** New reward unlocked: Momo holds / shows off the gift. */
export function createUnlockReaction(unlockId: string): CompanionReaction {
  return {
    id: `unlock:${unlockId}`,
    ...reaction('happy', 'hold', 'gift', 4, 4200, 'gift', 4000),
  }
}

/** Milestones & level-ups: the biggest non-verbal celebration. */
export function createCelebrationReaction(celebrationId: string): CompanionReaction {
  return {
    id: `celebration:${celebrationId}`,
    ...reaction('celebrating', 'celebrate', 'none', 5, 4600, 'big-celebration', 5000),
  }
}

/** Companion Studio opened: a welcoming wave. */
export const WELCOME_REACTION: CompanionReaction = {
  id: 'studio:welcome',
  ...reaction('happy', 'wave', 'none', 2, 3200, 'welcome', 2500),
}

/** A little non-verbal interaction for tapping Momo (never opens a message box). */
export const PLAYFUL_SIDE_EYE_REACTION: CompanionReaction = {
  id: 'playful:side-eye',
  ...reaction('happy', 'side-eye', 'none', 1, 2600, 'playful', 1200),
}

/** Personality presets are demonstrated through a signature expression/gesture. */
export const PERSONALITY_POSES: Record<CompanionPersonalityPreset, CompanionPose> = {
  cheerful: pose('happy', 'wave'),
  calm: pose('supportive', 'sit'),
  funny: pose('happy', 'side-eye'),
  strict: pose('thinking', 'point'),
  wise: pose('thinking', 'think'),
  playful: pose('excited', 'cheer'),
}

export function personalityReaction(preset: CompanionPersonalityPreset): CompanionReaction {
  return {
    id: `personality:${preset}`,
    ...PERSONALITY_POSES[preset],
    priority: 2,
    durationMs: 3200,
    cooldownKey: 'personality',
    cooldownMs: 600,
  }
}

export type StudioChangeKind = 'character' | 'appearance' | 'accessory' | 'environment' | 'name'

const STUDIO_CHANGE_REACTIONS: Record<StudioChangeKind, ReactionDraftCore> = {
  character: reaction('happy', 'wave', 'none', 2, 2400, 'studio:character', 250),
  appearance: reaction('excited', 'cheer', 'none', 2, 2200, 'studio:appearance', 250),
  accessory: reaction('curious', 'look-around', 'none', 2, 2200, 'studio:accessory', 250),
  environment: reaction('excited', 'stretch', 'none', 2, 2400, 'studio:environment', 250),
  name: reaction('happy', 'wave', 'none', 2, 2200, 'studio:name', 250),
}

/** A small visible acknowledgement when a Studio customization changes. */
export function createStudioChangeReaction(kind: StudioChangeKind, nonce = 0): CompanionReaction {
  return { id: `studio:${kind}:${nonce}`, ...STUDIO_CHANGE_REACTIONS[kind] }
}

/** Explicit pose preview from Companion Studio (always responds to the click). */
export function createStudioDemoReaction(demoId: string, pose: CompanionPose, nonce = 0): CompanionReaction {
  return {
    id: `studio:demo:${demoId}:${nonce}`,
    ...pose,
    priority: 3,
    durationMs: 3400,
    cooldownKey: `studio:demo:${demoId}`,
    cooldownMs: 150,
  }
}

/** Short pose demos exposed in Companion Studio (visual, non-verbal). */
export const STUDIO_DEMOS: readonly { id: string; label: string; pose: CompanionPose }[] = [
  { id: 'wave', label: 'Wave', pose: pose('happy', 'wave') },
  { id: 'stretch', label: 'Stretch', pose: pose('happy', 'stretch', 'dumbbell') },
  { id: 'inspect', label: 'Inspect', pose: pose('curious', 'inspect', 'magnifier') },
  { id: 'celebrate', label: 'Celebrate', pose: pose('celebrating', 'celebrate') },
  { id: 'side-eye', label: 'Side-eye', pose: pose('happy', 'side-eye') },
  { id: 'nap', label: 'Nap', pose: pose('sleepy', 'sleep') },
]

export interface ReactionGateState {
  active: { reaction: CompanionReaction; endsAt: number } | null
  cooldowns: Record<string, number>
}

export function createReactionGateState(): ReactionGateState {
  return { active: null, cooldowns: {} }
}

/**
 * Priority + cooldown gate shared by every page. Higher priority reactions can
 * interrupt lower priority ones; equal/lower ones wait rather than pile up.
 */
export function acceptReaction(
  state: ReactionGateState,
  candidate: CompanionReaction,
  now: number,
): { state: ReactionGateState; accepted: boolean } {
  const cooldownUntil = state.cooldowns[candidate.cooldownKey] ?? 0
  if (now < cooldownUntil) return { state, accepted: false }
  if (state.active && now < state.active.endsAt) {
    if (state.active.reaction.id === candidate.id) return { state, accepted: false }
    if (candidate.priority <= state.active.reaction.priority) return { state, accepted: false }
  }
  return {
    accepted: true,
    state: {
      active: { reaction: candidate, endsAt: now + candidate.durationMs },
      cooldowns: { ...state.cooldowns, [candidate.cooldownKey]: now + candidate.cooldownMs },
    },
  }
}

export function activeReactionAt(state: ReactionGateState, now: number): CompanionReaction | null {
  if (!state.active) return null
  return now < state.active.endsAt ? state.active.reaction : null
}
