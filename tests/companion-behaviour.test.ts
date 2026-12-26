import assert from 'node:assert/strict'
import test from 'node:test'
import {
  EVENT_REACTIONS,
  PAGE_COMPANION_BEHAVIOUR,
  PERSONALITY_POSES,
  PLAYFUL_SIDE_EYE_REACTION,
  STUDIO_DEMOS,
  WELCOME_REACTION,
  acceptReaction,
  createCelebrationReaction,
  createEventReaction,
  createReactionGateState,
  createStudioChangeReaction,
  createStudioDemoReaction,
  createUnlockReaction,
  personalityReaction,
  resolveAmbientPose,
} from '../src/domain/companion/behaviour.ts'
import type { CompanionEventType, CompanionPersonalityPreset } from '../src/domain/companion/types.ts'

const EVENT_TYPES: CompanionEventType[] = [
  'USER_ONBOARDED',
  'USER_RETURNED',
  'DAILY_PLAN_OPENED',
  'DAILY_PLAN_COMPLETED',
  'HABIT_CREATED',
  'HABIT_COMPLETED',
  'HABIT_UNDONE',
  'HABIT_MISSED',
  'HABIT_RESUMED',
  'HABIT_STREAK_MILESTONE',
  'HABIT_TARGET_CHANGED',
  'TASK_CREATED',
  'TASK_COMPLETED',
  'TASK_UNDONE',
  'TASK_POSTPONED',
  'TASK_RESCHEDULED',
  'WEEKLY_REVIEW_COMPLETED',
  'MONTHLY_REVIEW_COMPLETED',
  'PERSONAL_RECORD_ACHIEVED',
  'CONSISTENCY_IMPROVED',
  'CONSISTENCY_DECLINED',
  'JOURNAL_ENTRY_CREATED',
  'COMPANION_PROFILE_UPDATED',
]

test('every page defines a placement, ambient pose and non-empty contexts', () => {
  const pages = ['home', 'habits', 'growth', 'companion', 'rewards', 'profile'] as const
  const placements = new Set<string>()
  for (const page of pages) {
    const behaviour = PAGE_COMPANION_BEHAVIOUR[page]
    assert.ok(behaviour.placement)
    assert.ok(behaviour.ambient.mood)
    assert.ok(behaviour.ambient.gesture)
    assert.ok(behaviour.ambient.prop)
    placements.add(behaviour.placement)
    const resolved = resolveAmbientPose(page, undefined)
    assert.deepEqual(resolved, behaviour.ambient)
  }
  assert.equal(placements.size, pages.length)
})

test('contexts resolve real page variations and pose overrides', () => {
  assert.equal(resolveAmbientPose('habits', 'empty').gesture, 'think')
  assert.equal(resolveAmbientPose('habits', 'list').prop, 'dumbbell')
  assert.equal(resolveAmbientPose('growth', 'empty').prop, 'magnifier')
  assert.equal(resolveAmbientPose('home', 'complete').gesture, 'celebrate')
  assert.equal(resolveAmbientPose('home', 'night').gesture, 'sleep')
  assert.equal(resolveAmbientPose('rewards', 'quiet').prop, 'gift')
  assert.equal(resolveAmbientPose('rewards', 'quiet').mood, 'supportive')
  assert.equal(resolveAmbientPose('profile', 'welcome').gesture, 'wave')
  assert.deepEqual(resolveAmbientPose('companion', 'calm', { gesture: 'wave' }), {
    mood: PAGE_COMPANION_BEHAVIOUR.companion.contexts.calm.mood,
    gesture: 'wave',
    prop: PAGE_COMPANION_BEHAVIOUR.companion.ambient.prop,
  })
})

test('every companion event maps to a non-verbal reaction draft', () => {
  for (const eventType of EVENT_TYPES) {
    const draft = EVENT_REACTIONS[eventType]
    assert.ok(draft, `missing reaction for ${eventType}`)
    assert.ok(draft.mood && draft.gesture && draft.prop)
    assert.ok(draft.priority >= 1)
    assert.ok(draft.durationMs > 0)
    const reaction = createEventReaction(eventType, proofId(eventType))
    assert.equal(reaction.id, `event:${proofId(eventType)}`)
    assert.equal(reaction.gesture, draft.gesture)
  }
  assert.equal(EVENT_REACTIONS.HABIT_COMPLETED.gesture, 'celebrate')
  assert.equal(EVENT_REACTIONS.TASK_COMPLETED.mood, 'excited')
  assert.equal(EVENT_REACTIONS.HABIT_CREATED.prop, 'magnifier')
})

test('priority gate interrupts only with higher priority and honors cooldowns', () => {
  let state = createReactionGateState()
  const low = createEventReaction('DAILY_PLAN_OPENED', 'low')
  const high = createEventReaction('HABIT_STREAK_MILESTONE', 'high')

  let result = acceptReaction(state, low, 1000)
  assert.equal(result.accepted, true)
  assert.equal(result.state.active?.reaction.id, 'event:low')
  state = result.state

  // Same or lower priority cannot interrupt an active reaction.
  result = acceptReaction(state, { ...low, id: 'low-2' }, 1500)
  assert.equal(result.accepted, false)
  state = result.state

  // Higher priority interrupts.
  result = acceptReaction(state, high, 1600)
  assert.equal(result.accepted, true)
  assert.equal(result.state.active?.reaction.id, 'event:high')
  state = result.state

  // Once expired, the same low-priority key is still cooling down.
  result = acceptReaction(state, createEventReaction('DAILY_PLAN_OPENED', 'low-3'), 4000)
  assert.equal(result.accepted, false)
  state = result.state

  // After its cooldown, a fresh low-priority reaction is accepted once nothing is active.
  result = acceptReaction(state, createEventReaction('DAILY_PLAN_OPENED', 'low-4'), 7000)
  assert.equal(result.accepted, true)
})

function proofId(eventType: CompanionEventType): string {
  return `proof-${eventType}`
}

test('unlock, celebration, welcome and playful reactions keep shared priorities', () => {
  const unlock = createUnlockReaction('reward-1')
  assert.equal(unlock.prop, 'gift')
  assert.equal(unlock.gesture, 'hold')
  assert.equal(unlock.priority, 4)

  const celebration = createCelebrationReaction('celebration-1')
  assert.equal(celebration.gesture, 'celebrate')
  assert.equal(celebration.priority, 5)

  assert.equal(WELCOME_REACTION.gesture, 'wave')
  assert.ok(WELCOME_REACTION.durationMs > 0)
  assert.equal(PLAYFUL_SIDE_EYE_REACTION.gesture, 'side-eye')
})

test('studio personas, change reactions and demo poses are defined for every control', () => {
  const presets: CompanionPersonalityPreset[] = ['cheerful', 'calm', 'funny', 'strict', 'wise', 'playful']
  for (const preset of presets) {
    assert.ok(PERSONALITY_POSES[preset])
    const reaction = personalityReaction(preset)
    assert.ok(reaction.gesture)
    assert.equal(reaction.priority, 2)
  }
  assert.notDeepEqual(PERSONALITY_POSES.calm, PERSONALITY_POSES.funny)

  const kinds = ['character', 'appearance', 'accessory', 'environment', 'name'] as const
  for (const kind of kinds) {
    const reaction = createStudioChangeReaction(kind, 7)
    assert.equal(reaction.priority, 2)
    assert.ok(reaction.durationMs >= 2200)
  }

  assert.ok(STUDIO_DEMOS.length >= 6)
  for (const demo of STUDIO_DEMOS) {
    const reaction = createStudioDemoReaction(demo.id, demo.pose, 3)
    assert.equal(reaction.priority, 3)
    assert.deepEqual(
      { mood: reaction.mood, gesture: reaction.gesture, prop: reaction.prop },
      demo.pose,
    )
  }
})
