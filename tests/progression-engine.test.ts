import assert from 'node:assert/strict'
import test from 'node:test'
import {
  activateProgressionQuest,
  createDefaultProgressionSnapshot,
  getLevelState,
  getTotalGrowthPoints,
  processProgressionEvent,
  validateWorldLayout,
} from '../src/domain/progression/engine.ts'
import { createDefaultCompanionProfile } from '../src/domain/companion/types.ts'
import type { ProgressionEvent, ProgressionSnapshot } from '../src/domain/progression/types.ts'

const testDate = '2025-06-02'

function event(
  id: string,
  eventType: ProgressionEvent['eventType'],
  entityId: string,
  context: ProgressionEvent['context'] = {},
): ProgressionEvent {
  return {
    id,
    eventType,
    entityId,
    context: { activityDate: testDate, ...context },
    createdAt: `${testDate}T12:00:00.000Z`,
  }
}

function process(state: ProgressionSnapshot, value: ProgressionEvent) {
  return processProgressionEvent({
    event: value,
    now: `${testDate}T12:01:00.000Z`,
    profile: state.progressionProfile!,
    transactions: state.rewardTransactions!,
    receipts: state.progressionReceipts!,
    levelHistory: state.levelHistory!,
    unlocks: state.userUnlocks!,
    quests: state.userQuests!,
    achievements: state.userAchievements!,
    celebrations: state.celebrationHistory!,
    worldLayout: state.worldLayout!,
    companionProfile: createDefaultCompanionProfile(),
  })
}

function snapshotFrom(result: ReturnType<typeof process>): ProgressionSnapshot {
  return {
    progressionProfile: result.profile,
    rewardTransactions: result.transactions,
    progressionReceipts: result.receipts,
    levelHistory: result.levelHistory,
    userUnlocks: result.unlocks,
    userQuests: result.quests,
    worldLayout: result.worldLayout,
    userAchievements: result.achievements,
    celebrationHistory: result.celebrations,
  }
}

test('habit points are idempotent, reversible, and restored without farming', () => {
  const start = createDefaultProgressionSnapshot(`${testDate}T00:00:00.000Z`)
  const completion = event('completion-1', 'HABIT_COMPLETED', 'read', { completionTier: 'target' })
  const first = process(start, completion)
  assert.equal(getTotalGrowthPoints(first.transactions), 10)
  assert.equal(process(snapshotFrom(first), completion).duplicate, true)

  const undone = process(snapshotFrom(first), event('undo-1', 'HABIT_UNDONE', 'read'))
  assert.equal(getTotalGrowthPoints(undone.transactions), 0)
  const restored = process(snapshotFrom(undone), event('completion-2', 'HABIT_COMPLETED', 'read', { completionTier: 'target' }))
  assert.equal(getTotalGrowthPoints(restored.transactions), 10)
  assert.equal(restored.transactions.filter((item) => item.sourceType === 'habit').length, 3)
})

test('a recorded minimum action earns less than a target and status corrections reconcile points', () => {
  const start = createDefaultProgressionSnapshot(`${testDate}T00:00:00.000Z`)
  const partial = process(start, event('minimum-1', 'HABIT_COMPLETED', 'read', { completionTier: 'minimum' }))
  assert.equal(getTotalGrowthPoints(partial.transactions), 5)
  const correctedToTarget = process(snapshotFrom(partial), event('undo-minimum', 'HABIT_UNDONE', 'read'))
  const target = process(snapshotFrom(correctedToTarget), event('target-1', 'HABIT_COMPLETED', 'read', { completionTier: 'target' }))
  assert.equal(getTotalGrowthPoints(target.transactions), 10)
})

test('task rewards have a daily cap and duplicate completion events do not add points', () => {
  let state = createDefaultProgressionSnapshot(`${testDate}T00:00:00.000Z`)
  for (let index = 0; index < 7; index += 1) {
    const result = process(state, event(`task-${index}`, 'TASK_COMPLETED', `task-${index}`, { taskPriority: 'normal' }))
    state = snapshotFrom(result)
  }
  assert.equal(getTotalGrowthPoints(state.rewardTransactions!), 30)
  assert.equal(process(state, event('task-duplicate', 'TASK_COMPLETED', 'task-0', { taskPriority: 'critical' })).transactions.length, 6)
})

test('optional quests only count after activation and award their defined completion points', () => {
  const start = createDefaultProgressionSnapshot(`${testDate}T00:00:00.000Z`)
  const quest = activateProgressionQuest('two-small-promises', [], `${testDate}T09:00:00.000Z`)
  assert.ok(quest)
  let state: ProgressionSnapshot = { ...start, userQuests: [quest] }
  state = snapshotFrom(process(state, event('first', 'HABIT_COMPLETED', 'habit-a')))
  assert.equal(state.userQuests?.[0].progress, 1)
  state = snapshotFrom(process(state, event('second', 'HABIT_COMPLETED', 'habit-b')))
  assert.equal(state.userQuests?.[0].status, 'completed')
  assert.equal(getTotalGrowthPoints(state.rewardTransactions!), 25)
  assert.equal(activateProgressionQuest('two-small-promises', state.userQuests!, `${testDate}T15:00:00.000Z`), null)
})

test('undoing a qualifying activity reverses quest progress and its bonus points', () => {
  const start = createDefaultProgressionSnapshot(`${testDate}T00:00:00.000Z`)
  const quest = activateProgressionQuest('two-small-promises', [], `${testDate}T09:00:00.000Z`)
  assert.ok(quest)
  let state: ProgressionSnapshot = { ...start, userQuests: [quest] }
  state = snapshotFrom(process(state, event('quest-habit-a', 'HABIT_COMPLETED', 'habit-a')))
  state = snapshotFrom(process(state, event('quest-habit-b', 'HABIT_COMPLETED', 'habit-b')))
  assert.equal(state.userQuests?.[0].status, 'completed')
  assert.equal(getTotalGrowthPoints(state.rewardTransactions!), 25)

  state = {
    ...state,
    progressionProfile: { ...state.progressionProfile!, questsEnabled: false },
  }
  state = snapshotFrom(process(state, event('undo-quest-habit-a', 'HABIT_UNDONE', 'habit-a')))
  assert.equal(state.userQuests?.[0].status, 'active')
  assert.equal(state.userQuests?.[0].progress, 1)
  assert.equal(state.rewardTransactions?.filter((item) => item.sourceType === 'quest').reduce((sum, item) => sum + item.amount, 0), 0)
  assert.equal(getTotalGrowthPoints(state.rewardTransactions!), 10)

  state = {
    ...state,
    progressionProfile: { ...state.progressionProfile!, questsEnabled: true },
  }
  state = snapshotFrom(process(state, event('restore-quest-habit-a', 'HABIT_COMPLETED', 'habit-a')))
  assert.equal(state.userQuests?.[0].status, 'completed')
  assert.equal(getTotalGrowthPoints(state.rewardTransactions!), 25)
  assert.equal(state.rewardTransactions?.filter((item) => item.sourceType === 'quest').reduce((sum, item) => sum + item.amount, 0), 5)
})

test('level unlocks and companion evolution follow earned points without replacing identity', () => {
  let state = createDefaultProgressionSnapshot(`${testDate}T00:00:00.000Z`)
  let companion = createDefaultCompanionProfile()
  for (let index = 0; index < 5; index += 1) {
    const result = processProgressionEvent({
      event: event(`level-habit-${index}`, 'HABIT_COMPLETED', `habit-${index}`),
      now: `${testDate}T12:01:00.000Z`,
      profile: state.progressionProfile!,
      transactions: state.rewardTransactions!,
      receipts: state.progressionReceipts!,
      levelHistory: state.levelHistory!,
      unlocks: state.userUnlocks!,
      quests: state.userQuests!,
      achievements: state.userAchievements!,
      celebrations: state.celebrationHistory!,
      worldLayout: state.worldLayout!,
      companionProfile: companion,
    })
    state = snapshotFrom(result)
    companion = result.companionProfile!
  }
  assert.equal(getLevelState(getTotalGrowthPoints(state.rewardTransactions!)).level, 2)
  assert.equal(state.userUnlocks?.some((unlock) => unlock.rewardId === 'sprout-pot'), true)
  assert.equal(companion.evolution.stage, 'familiar')
  assert.equal(companion.characterId, 'fox')
  assert.equal(state.levelHistory?.map((item) => item.level).join(','), '2')
})

test('world placements cannot use locked items or backgrounds', () => {
  const start = createDefaultProgressionSnapshot(`${testDate}T00:00:00.000Z`)
  assert.equal(validateWorldLayout(start.worldLayout!, []), true)
  assert.equal(validateWorldLayout({
    ...start.worldLayout!,
    backgroundId: 'starlit-room',
  }, []), false)
  assert.equal(validateWorldLayout({
    ...start.worldLayout!,
    objects: [{ id: 'plant-1', rewardId: 'sprout-pot', x: 50, y: 60, rotation: 0 }],
  }, []), false)
})
