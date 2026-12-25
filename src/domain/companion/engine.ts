import type {
  CompanionEvent,
  CompanionEventDraft,
  CompanionEventType,
  CompanionExpression,
  CompanionInteraction,
  CompanionMemory,
  CompanionProfile,
} from './types'
import { PERSONALITY_PRESETS } from './catalog.ts'

const importantEvents = new Set<CompanionEventType>([
  'USER_ONBOARDED',
  'USER_RETURNED',
  'DAILY_PLAN_COMPLETED',
  'HABIT_STREAK_MILESTONE',
  'PERSONAL_RECORD_ACHIEVED',
  'WEEKLY_REVIEW_COMPLETED',
  'MONTHLY_REVIEW_COMPLETED',
])

const quietEvents = new Set<CompanionEventType>([
  'HABIT_UNDONE',
  'TASK_UNDONE',
  'JOURNAL_ENTRY_CREATED',
  'COMPANION_PROFILE_UPDATED',
])
const celebrationEvents = new Set<CompanionEventType>([
  'DAILY_PLAN_COMPLETED',
  'HABIT_COMPLETED',
  'HABIT_STREAK_MILESTONE',
  'TASK_COMPLETED',
  'PERSONAL_RECORD_ACHIEVED',
])

const expressions: Record<CompanionEventType, CompanionExpression> = {
  USER_ONBOARDED: 'happy',
  USER_RETURNED: 'supportive',
  DAILY_PLAN_OPENED: 'curious',
  DAILY_PLAN_COMPLETED: 'celebrating',
  HABIT_CREATED: 'curious',
  HABIT_COMPLETED: 'happy',
  HABIT_UNDONE: 'supportive',
  HABIT_MISSED: 'supportive',
  HABIT_RESUMED: 'supportive',
  HABIT_STREAK_MILESTONE: 'excited',
  HABIT_TARGET_CHANGED: 'thinking',
  TASK_CREATED: 'curious',
  TASK_COMPLETED: 'happy',
  TASK_UNDONE: 'supportive',
  TASK_POSTPONED: 'thinking',
  TASK_RESCHEDULED: 'thinking',
  WEEKLY_REVIEW_COMPLETED: 'thinking',
  MONTHLY_REVIEW_COMPLETED: 'thinking',
  PERSONAL_RECORD_ACHIEVED: 'celebrating',
  CONSISTENCY_IMPROVED: 'excited',
  CONSISTENCY_DECLINED: 'supportive',
  JOURNAL_ENTRY_CREATED: 'idle',
  COMPANION_PROFILE_UPDATED: 'happy',
}

const responses: Record<CompanionEventType, readonly string[]> = {
  USER_ONBOARDED: ['We’re starting together — small steps, your pace.', 'Glad you’re here. One day at a time.'],
  USER_RETURNED: ['Welcome back — no catching up needed.', 'Good to see you. One small step is plenty.'],
  DAILY_PLAN_OPENED: ['Let’s pick what matters today.', 'A gentle plan beats a perfect one.'],
  DAILY_PLAN_COMPLETED: ['Plan complete — look at you!', 'You showed up for today. Nicely done.'],
  HABIT_CREATED: ['New habit started — keep it tiny.', 'That’s in. Small first steps stick.'],
  HABIT_COMPLETED: ['Nice — that’s a win.', 'Done. Consistency talking.'],
  HABIT_UNDONE: ['No worries — honest tracking counts.', 'Changed your mind? That’s okay.'],
  HABIT_MISSED: ['A missed day, not a verdict. Smaller next time?', 'Let’s shrink the next step.'],
  HABIT_RESUMED: ['Welcome back to that routine.', 'You returned — that counts.'],
  HABIT_STREAK_MILESTONE: ['{streak} days in a row — real momentum.', '{streak}-day streak. Steady wins.'],
  HABIT_TARGET_CHANGED: ['Adjusted to fit real life. Smart.', 'Plans can flex — good planning.'],
  TASK_CREATED: ['Captured — one less thing in your head.', 'On the list. Next step’s clear.'],
  TASK_COMPLETED: ['Done and dusted. Nice work.', 'Task complete — one less thing hanging around.'],
  TASK_UNDONE: ['No worries — honest tracking counts.', 'Changed your mind? That’s okay.'],
  TASK_POSTPONED: ['Still on your list. Smaller step, or a better time?', 'Plans move. Let’s find a kinder time.'],
  TASK_RESCHEDULED: ['Moved — good call.', 'A realistic time is a smart step.'],
  WEEKLY_REVIEW_COMPLETED: ['Review done — that counts too.', 'Nice pause to look back.'],
  MONTHLY_REVIEW_COMPLETED: ['Month reviewed. Well done.', 'A whole month, noticed.'],
  PERSONAL_RECORD_ACHIEVED: ['Personal record — that’s yours.', 'New record. Earned, not given.'],
  CONSISTENCY_IMPROVED: ['Up from {previous}% to {current}% — steady.', 'Follow-through up: {previous}% to {current}%.'],
  CONSISTENCY_DECLINED: ['Moved {previous}% to {current}%. Let’s shrink a step.', 'Quieter stretch: {previous}% to {current}%. Smaller next step?'],
  JOURNAL_ENTRY_CREATED: ['A quiet moment to reflect. Yours stays yours.', 'Nice pause. Your words stay yours.'],
  COMPANION_PROFILE_UPDATED: ['New style noted.', 'Love the look. Noted.'],
}

const shortResponses: Partial<Record<CompanionEventType, string>> = {
  HABIT_COMPLETED: 'Another small win.',
  TASK_COMPLETED: 'That task is done. Nice work.',
  DAILY_PLAN_COMPLETED: 'You showed up for today.',
  HABIT_STREAK_MILESTONE: '{streak} scheduled days in a row. Nice.',
  WEEKLY_REVIEW_COMPLETED: 'A thoughtful review is progress too.',
  MONTHLY_REVIEW_COMPLETED: 'You made space to reflect.',
}

function stableIndex(id: string, length: number): number {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return length ? hash % length : 0
}

export function createCompanionEvent(draft: CompanionEventDraft): CompanionEvent {
  const createdAt = draft.createdAt ?? new Date().toISOString()
  const entityKey = draft.entityId ?? 'app'
  return {
    id: draft.dedupeKey
      ? `event:${draft.eventType}:${encodeURIComponent(draft.dedupeKey)}`
      : `event:${draft.eventType}:${encodeURIComponent(entityKey)}:${encodeURIComponent(createdAt)}`,
    eventType: draft.eventType,
    entityId: draft.entityId,
    context: draft.context ?? {},
    createdAt,
  }
}

export function shouldRespondToEvent(
  event: CompanionEvent,
  profile: CompanionProfile,
  recentInteractions: readonly CompanionInteraction[],
): boolean {
  const settings = profile.interactionSettings
  if (!settings.enabled || settings.muted || !settings.contextualMessages || quietEvents.has(event.eventType)) return false

  const day = event.createdAt.slice(0, 10)
  const todayCount = recentInteractions.filter((item) => item.createdAt.slice(0, 10) === day).length
  if (settings.frequency === 'minimal') return importantEvents.has(event.eventType) && todayCount < 1
  if (settings.frequency === 'balanced') return todayCount < 4
  return todayCount < 12
}

function applyTone(text: string, profile: CompanionProfile, event: CompanionEvent): string {
  const { personalitySettings } = profile
  let result = text
  if (personalitySettings.communication === 'short') {
    result = shortResponses[event.eventType] ?? result.split(/[.!?]/, 1)[0] + '.'
  } else if (personalitySettings.communication === 'detailed' && event.context.habitName) {
    result += ` Keep ${event.context.habitName} flexible — your minimum action is there for busy days.`
  }

  if (event.eventType === 'TASK_POSTPONED' || event.eventType === 'HABIT_MISSED') {
    if (personalitySettings.reminders === 'gentle') {
      result = event.eventType === 'TASK_POSTPONED'
        ? 'Still on your list — smaller step, or a different time?'
        : 'Missed today — okay. Smaller next time?'
    } else if (personalitySettings.reminders === 'direct') {
      result = event.eventType === 'TASK_POSTPONED'
        ? 'This task is still open. Choose a realistic time or reduce its next step.'
        : 'This habit was missed. Choose one specific action for its next scheduled day.'
    } else if (personalitySettings.reminders === 'strict') {
      result = event.eventType === 'TASK_POSTPONED'
        ? 'Choose a realistic time or reduce the task. Keep the plan honest.'
        : 'The habit was missed today. Make the next scheduled action specific and achievable.'
    }
  }

  if (personalitySettings.humor === 'frequent' && ['TASK_COMPLETED', 'HABIT_COMPLETED'].includes(event.eventType)) {
    const playful = profile.personalityPreset === 'funny' || profile.personalityPreset === 'playful'
    result += playful ? ' Future you says thanks!' : ' Satisfying, right?'
  }

  if (personalitySettings.encouragement === 'expressive' && importantEvents.has(event.eventType) && !/[!]$/.test(result)) {
    result += ' You did that.'
  }
  const celebration = personalitySettings.celebration ?? personalitySettings.encouragement
  if (celebrationEvents.has(event.eventType)) {
    if (celebration === 'expressive' && !result.includes('worth celebrating')) {
      result += ' That deserves a little celebration!'
    } else if (celebration === 'subtle') {
      result = result.replace(/!$/, '.')
    }
  }
  return result
}

function applyTimeOfDay(text: string, event: CompanionEvent): string {
  if (!['USER_RETURNED', 'DAILY_PLAN_OPENED'].includes(event.eventType)) return text
  const greetings: Record<NonNullable<CompanionEvent['context']['timeOfDay']>, string> = {
    morning: 'Good morning.',
    afternoon: 'Good afternoon.',
    evening: 'Good evening.',
    night: 'Good night.',
  }
  const timeOfDay = event.context.timeOfDay
  return timeOfDay ? `${greetings[timeOfDay]} ${text}` : text
}

export function createCompanionInteraction(
  event: CompanionEvent,
  profile: CompanionProfile,
  memories: readonly CompanionMemory[],
  recentInteractions: readonly CompanionInteraction[],
): CompanionInteraction | null {
  if (!shouldRespondToEvent(event, profile, recentInteractions)) return null

  const choices = responses[event.eventType]
  let message = choices[stableIndex(event.id, choices.length)]
    .replaceAll('{streak}', String(event.context.streak ?? 0))
    .replaceAll('{current}', String(event.context.currentConsistency ?? 0))
    .replaceAll('{previous}', String(event.context.previousConsistency ?? 0))
  const previous = new Set(recentInteractions.slice(0, 5).map((item) => item.message))
  if (previous.has(message) && choices.length > 1) {
    message = choices[(stableIndex(event.id, choices.length) + 1) % choices.length]
      .replaceAll('{streak}', String(event.context.streak ?? 0))
      .replaceAll('{current}', String(event.context.currentConsistency ?? 0))
      .replaceAll('{previous}', String(event.context.previousConsistency ?? 0))
  }

  const memory = profile.interactionSettings.memoryEnabled
    ? memories.find((item) => item.relatedEntityId && item.relatedEntityId === event.entityId && item.category === 'habit-context')
    : undefined
  if (memory && event.eventType === 'HABIT_COMPLETED') {
    message += ` Still keeping ${memory.value} in view.`
  }
  message = applyTone(applyTimeOfDay(message, event), profile, event)

  return {
    id: `interaction:${event.id}`,
    eventId: event.id,
    message,
    expression: expressions[event.eventType],
    createdAt: event.createdAt,
  }
}

export function createMemoryForEvent(event: CompanionEvent): CompanionMemory | null {
  const createdAt = event.createdAt
  if (event.eventType === 'HABIT_CREATED' && event.entityId && event.context.habitName) {
    return {
      id: `memory:habit:${event.entityId}`,
      category: 'habit-context',
      key: 'chosen-habit',
      value: event.context.habitName,
      sourceEventId: event.id,
      relatedEntityId: event.entityId,
      createdAt,
      lastAccessedAt: createdAt,
    }
  }
  if (event.eventType === 'HABIT_STREAK_MILESTONE' && event.entityId) {
    return {
      id: `memory:progress:${event.entityId}:${event.context.streak ?? 0}`,
      category: 'progress',
      key: 'scheduled-streak',
      value: `${event.context.streak ?? 0} scheduled days`,
      sourceEventId: event.id,
      relatedEntityId: event.entityId,
      createdAt,
      lastAccessedAt: createdAt,
    }
  }
  if (event.eventType === 'PERSONAL_RECORD_ACHIEVED') {
    return {
      id: `memory:progress:${event.id}`,
      category: 'progress',
      key: 'personal-record',
      value: 'A personal record was reached.',
      sourceEventId: event.id,
      createdAt,
      lastAccessedAt: createdAt,
    }
  }
  return null
}

export function getPersonalityDescription(profile: CompanionProfile): string {
  return PERSONALITY_PRESETS[profile.personalityPreset].description
}
