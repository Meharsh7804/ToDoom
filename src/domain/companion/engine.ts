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
  USER_ONBOARDED: ['We have a starting point. We can make it yours one day at a time.', 'I’m glad we get to build this at your pace.'],
  USER_RETURNED: ['Welcome back. There is no catching up required; we can start with today.', 'Good to see you again. One small step is plenty.'],
  DAILY_PLAN_OPENED: ['Let’s choose what matters today, not what would make a perfect list.', 'A plan is a guide, not a scorecard.'],
  DAILY_PLAN_COMPLETED: ['You showed up for the activities you planned. Take a moment to notice that.', 'Today counted because you chose to be here for it.'],
  HABIT_CREATED: ['A clear cue and a small first step make this easier to begin.', 'Your new routine has a place to start. Keep the first version kind.'],
  HABIT_COMPLETED: ['Another small win. You are building consistency.', 'You kept a promise to yourself, at the size you chose.'],
  HABIT_UNDONE: ['Changed your record? That is okay. Honest tracking is useful tracking.', 'No pressure to make the record look perfect.'],
  HABIT_MISSED: ['A missed day is information, not a verdict. What would make the next start easier?', 'We can make the next step smaller; nothing needs to be made up.'],
  HABIT_RESUMED: ['Welcome back to this routine. We can pick up without a perfect record.', 'You chose to return. That is a real step.'],
  HABIT_STREAK_MILESTONE: ['{streak} scheduled days in a row. That is a pattern you built one day at a time.', 'A {streak}-day streak: steady choices are adding up.'],
  HABIT_TARGET_CHANGED: ['Adjusting the target is part of making a routine fit your real life.', 'A useful plan can change when you learn what works.'],
  TASK_CREATED: ['That is on the list. You can keep the next step clear and manageable.', 'One task captured; now it does not have to live in your head.'],
  TASK_COMPLETED: ['That task is done. Nice to have one less thing taking up space.', 'You followed through on that task. Take the win.'],
  TASK_UNDONE: ['Changed your task record? Honest tracking is useful tracking.', 'No pressure to make the record look perfect.'],
  TASK_POSTPONED: ['Still on your list. Want to make the next step smaller or choose a better time?', 'Plans can move. Let’s make sure the new timing works for you.'],
  TASK_RESCHEDULED: ['You adjusted the plan instead of forcing it. That is useful information.', 'A more realistic time can be the right next step.'],
  WEEKLY_REVIEW_COMPLETED: ['You made time to notice what is working. That can help next week feel more intentional.', 'A thoughtful review is progress too. Keep the next adjustment practical.'],
  MONTHLY_REVIEW_COMPLETED: ['You gave the month a proper look. Carry forward what genuinely helped.', 'A month is a lot of small days. Thanks for taking a moment to reflect.'],
  PERSONAL_RECORD_ACHIEVED: ['A personal record, backed by your real activity. Take a moment to enjoy it.', 'This milestone came from what you actually did. Well earned.'],
  CONSISTENCY_IMPROVED: ['Scheduled-habit follow-through moved from {previous}% to {current}%. Keep the pace sustainable.', 'The recent pattern moved from {previous}% to {current}%. No need to rush it.'],
  CONSISTENCY_DECLINED: ['Scheduled-habit follow-through moved from {previous}% to {current}%. We can look at the plan with curiosity, not blame.', 'A quieter stretch moved from {previous}% to {current}%. It can be a cue to simplify, not a reason to be hard on yourself.'],
  JOURNAL_ENTRY_CREATED: ['Thanks for taking a moment to reflect. Your words stay yours.', 'A little reflection can be enough. I will not read or summarize your journal.'],
  COMPANION_PROFILE_UPDATED: ['I’ll keep this new style in mind.', 'Thanks for showing me how you like us to work together.'],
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
    result += ` ${event.context.habitName} can stay flexible; your minimum action is a useful fallback when a day gets busy.`
  }

  if (event.eventType === 'TASK_POSTPONED' || event.eventType === 'HABIT_MISSED') {
    if (personalitySettings.reminders === 'gentle') {
      result = event.eventType === 'TASK_POSTPONED'
        ? 'This task is still on your list. Would a smaller next step or a different time help?'
        : 'This habit did not happen today. That is okay; what would make the next start easier?'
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

  if (personalitySettings.humor !== 'none' && ['TASK_COMPLETED', 'HABIT_COMPLETED'].includes(event.eventType)) {
    const playful = profile.personalityPreset === 'funny' || profile.personalityPreset === 'playful'
    const addendum = playful
      ? 'Your future self just gave that a tiny thumbs-up.'
      : 'Quietly satisfying, isn’t it?'
    if (personalitySettings.humor === 'frequent' || stableIndex(event.id, 2) === 0) result += ` ${addendum}`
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
    night: 'Let’s keep tonight’s next step gentle.',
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
    message += ` You have kept ${memory.value} in view before.`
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
