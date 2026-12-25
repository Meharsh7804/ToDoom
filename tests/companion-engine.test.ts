import assert from 'node:assert/strict'
import test from 'node:test'
import { COMPANION_CHARACTERS_CATALOG, PERSONALITY_PRESETS } from '../src/domain/companion/catalog.ts'
import {
  createCompanionEvent,
  createCompanionInteraction,
  createMemoryForEvent,
  shouldRespondToEvent,
} from '../src/domain/companion/engine.ts'
import { createDefaultCompanionProfile, type CompanionEventDraft } from '../src/domain/companion/types.ts'

function makeEvent(draft: Partial<CompanionEventDraft> = {}) {
  return createCompanionEvent({
    eventType: 'HABIT_COMPLETED',
    entityId: 'read',
    createdAt: '2025-06-01T12:00:00.000Z',
    ...draft,
  })
}

test('the local character catalog and personality presets are complete and unique', () => {
  assert.equal(COMPANION_CHARACTERS_CATALOG.length, 12)
  assert.equal(new Set(COMPANION_CHARACTERS_CATALOG.map((character) => character.id)).size, 12)
  assert.equal(Object.keys(PERSONALITY_PRESETS).length, 6)
  assert.equal(createDefaultCompanionProfile().interactionSettings.memoryEnabled, true)
})

test('event IDs are stable for action dedupe keys', () => {
  const first = makeEvent({ dedupeKey: 'habit:read:2025-06-01' })
  const second = makeEvent({ dedupeKey: 'habit:read:2025-06-01', createdAt: '2025-06-01T13:00:00.000Z' })
  assert.equal(first.id, second.id)
})

test('personality preferences change deterministic local responses', () => {
  const event = makeEvent({ context: { habitName: 'Read' } })
  const profile = createDefaultCompanionProfile()
  const baseline = createCompanionInteraction(event, profile, [], [])
  const concise = createCompanionInteraction(event, {
    ...profile,
    personalitySettings: { ...profile.personalitySettings, communication: 'short', humor: 'none' },
  }, [], [])
  assert.ok(baseline)
  assert.ok(concise)
  assert.notEqual(baseline.message, concise.message)
  assert.equal(concise.message, 'Another small win.')
  assert.equal(createCompanionInteraction(event, profile, [], [])?.message, baseline.message)
})

test('consistency responses use event-supported comparison values', () => {
  const event = makeEvent({
    eventType: 'CONSISTENCY_DECLINED',
    dedupeKey: 'consistency:week-2',
    context: { currentConsistency: 42, previousConsistency: 67 },
  })
  const interaction = createCompanionInteraction(event, createDefaultCompanionProfile(), [], [])
  assert.match(interaction?.message ?? '', /67%/)
  assert.match(interaction?.message ?? '', /42%/)
})

test('welcome responses use the stored local time-of-day context', () => {
  const event = makeEvent({
    eventType: 'USER_RETURNED',
    dedupeKey: 'return:2025-06-01',
    context: { timeOfDay: 'evening' },
  })
  const interaction = createCompanionInteraction(event, createDefaultCompanionProfile(), [], [])
  assert.match(interaction?.message ?? '', /^Good evening\./)
})

test('reminder directness and celebration intensity alter event responses', () => {
  const profile = createDefaultCompanionProfile()
  const postponed = makeEvent({ eventType: 'TASK_POSTPONED' })
  const direct = createCompanionInteraction(postponed, {
    ...profile,
    personalitySettings: { ...profile.personalitySettings, reminders: 'direct' },
  }, [], [])
  assert.equal(direct?.message, 'This task is still open. Choose a realistic time or reduce its next step.')

  const completed = makeEvent()
  const expressive = createCompanionInteraction(completed, {
    ...profile,
    personalitySettings: { ...profile.personalitySettings, celebration: 'expressive', humor: 'none' },
  }, [], [])
  assert.match(expressive?.message ?? '', /little celebration/)
})

test('muted and minimal interaction settings suppress non-milestone messages', () => {
  const profile = createDefaultCompanionProfile()
  const routineEvent = makeEvent()
  const milestone = makeEvent({ eventType: 'HABIT_STREAK_MILESTONE', context: { streak: 7 } })
  assert.equal(shouldRespondToEvent(routineEvent, { ...profile, interactionSettings: { ...profile.interactionSettings, frequency: 'minimal' } }, []), false)
  assert.equal(shouldRespondToEvent(milestone, { ...profile, interactionSettings: { ...profile.interactionSettings, frequency: 'minimal' } }, []), true)
  assert.equal(shouldRespondToEvent(milestone, { ...profile, interactionSettings: { ...profile.interactionSettings, muted: true } }, []), false)
  assert.equal(shouldRespondToEvent(milestone, { ...profile, interactionSettings: { ...profile.interactionSettings, enabled: false } }, []), false)
})

test('balanced responses stay to one short bubble-sized line for every event', () => {
  const profile = {
    ...createDefaultCompanionProfile(),
    personalitySettings: { ...createDefaultCompanionProfile().personalitySettings, humor: 'none' as const, communication: 'balanced' as const },
  }
  const eventTypes = [
    'USER_ONBOARDED', 'USER_RETURNED', 'DAILY_PLAN_OPENED', 'DAILY_PLAN_COMPLETED',
    'HABIT_CREATED', 'HABIT_COMPLETED', 'HABIT_MISSED', 'HABIT_RESUMED',
    'HABIT_STREAK_MILESTONE', 'HABIT_TARGET_CHANGED', 'TASK_CREATED', 'TASK_COMPLETED',
    'TASK_POSTPONED', 'TASK_RESCHEDULED', 'WEEKLY_REVIEW_COMPLETED', 'MONTHLY_REVIEW_COMPLETED',
    'PERSONAL_RECORD_ACHIEVED', 'CONSISTENCY_IMPROVED', 'CONSISTENCY_DECLINED',
  ] as const
  for (const eventType of eventTypes) {
    const interaction = createCompanionInteraction(
      makeEvent({ eventType, dedupeKey: `short:${eventType}`, context: { streak: 7, currentConsistency: 80, previousConsistency: 60 } }),
      profile,
      [],
      [],
    )
    assert.ok(interaction, `${eventType} should respond`)
    assert.ok(interaction.message.length <= 72, `${eventType} message too long: ${interaction.message}`)
    assert.ok(!interaction.message.includes('\n'))
  }
})

test('celebration events carry expressive moods for visual reactions', () => {
  const profile = createDefaultCompanionProfile()
  const habit = createCompanionInteraction(makeEvent({ eventType: 'HABIT_COMPLETED' }), profile, [], [])
  const streak = createCompanionInteraction(makeEvent({ eventType: 'HABIT_STREAK_MILESTONE', context: { streak: 7 } }), profile, [], [])
  const daily = createCompanionInteraction(makeEvent({ eventType: 'DAILY_PLAN_COMPLETED' }), profile, [], [])
  assert.equal(habit?.expression, 'happy')
  assert.equal(streak?.expression, 'excited')
  assert.equal(daily?.expression, 'celebrating')
})

test('memory is based on supported habit context and never journal content', () => {
  const habitCreated = makeEvent({
    eventType: 'HABIT_CREATED',
    entityId: 'read',
    dedupeKey: 'created:read',
    context: { habitName: 'Read two pages' },
  })
  const memory = createMemoryForEvent(habitCreated)
  assert.equal(memory?.value, 'Read two pages')
  const interaction = createCompanionInteraction(makeEvent(), createDefaultCompanionProfile(), [memory!], [])
  assert.match(interaction?.message ?? '', /Read two pages/)
  const noMemoryProfile = createDefaultCompanionProfile()
  noMemoryProfile.interactionSettings.memoryEnabled = false
  assert.doesNotMatch(createCompanionInteraction(makeEvent(), noMemoryProfile, [memory!], [])?.message ?? '', /Read two pages/)

  const journalEvent = makeEvent({ eventType: 'JOURNAL_ENTRY_CREATED', context: { goal: 'private journal text' } })
  assert.equal(createMemoryForEvent(journalEvent), null)
  assert.equal(createCompanionInteraction(journalEvent, createDefaultCompanionProfile(), [], []), null)
})
