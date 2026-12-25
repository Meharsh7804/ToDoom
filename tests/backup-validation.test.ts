import assert from 'node:assert/strict'
import test from 'node:test'
import { validateSnapshot } from '../src/persistence/database.ts'
import { createDefaultCompanionProfile } from '../src/domain/companion/types.ts'
import { createDefaultProgressionSnapshot, createQuestInstance } from '../src/domain/progression/engine.ts'

const validBackup = {
  version: 1,
  exportedAt: '2025-06-01T00:00:00.000Z',
  profile: {
    id: 'local',
    displayName: 'Ari',
    timezone: 'Asia/Kolkata',
    lifeAreas: [],
    goals: [],
    createdAt: '2025-06-01T00:00:00.000Z',
    updatedAt: '2025-06-01T00:00:00.000Z',
  },
  habits: [{
    id: 'h1',
    name: 'Read',
    description: '',
    category: 'Learning',
    identityGoal: '',
    trigger: '',
    stacking: '',
    minimumAction: 'One page',
    targetAction: 'Ten pages',
    starterAction: 'Open book',
    expectedDuration: 10,
    trackingType: 'binary',
    schedule: { frequency: 'daily', weekdays: [], weeklyTarget: 7, startDate: '2025-06-01' },
    preferredTime: 'Evening',
    reminder: { enabled: false },
    status: 'active',
    pausedPeriods: [],
    createdAt: '2025-06-01T00:00:00.000Z',
    updatedAt: '2025-06-01T00:00:00.000Z',
    order: 0,
  }],
  completions: [],
  tasks: [],
  reflections: [],
}

test('backup validator accepts a complete local export shape', () => {
  assert.equal(validateSnapshot(validBackup), true)
})

test('backup validator accepts Phase 2 reflections and milestones while retaining Phase 1 imports', () => {
  const phaseTwoBackup = {
    ...validBackup,
    version: 2,
    weeklyReflections: [{
      id: '2025-06-02',
      periodStart: '2025-06-02',
      periodEnd: '2025-06-08',
      biggestWin: 'Kept reading',
      challenges: '',
      lessons: '',
      nextWeekFocus: '',
      createdAt: '2025-06-09T00:00:00.000Z',
      updatedAt: '2025-06-09T00:00:00.000Z',
    }],
    monthlyReflections: [{
      id: '2025-05',
      month: '2025-05',
      achievements: '',
      challenges: '',
      lessons: '',
      nextMonthFocus: '',
      createdAt: '2025-06-01T00:00:00.000Z',
      updatedAt: '2025-06-01T00:00:00.000Z',
    }],
    milestones: [{
      id: 'first-completion',
      type: 'first-completion',
      title: 'First habit completed',
      description: 'A real record.',
      achievedAt: '2025-06-01T12:00:00.000Z',
      relatedEntityId: 'h1',
    }],
  }
  assert.equal(validateSnapshot(phaseTwoBackup), true)
  assert.equal(validateSnapshot({ ...phaseTwoBackup, monthlyReflections: [{ ...phaseTwoBackup.monthlyReflections[0], month: '2025-13' }] }), false)
  assert.equal(validateSnapshot({ ...phaseTwoBackup, milestones: [{ ...phaseTwoBackup.milestones[0], relatedEntityId: 'missing' }] }), false)
})

test('backup validator accepts Phase 3 companion data without changing older backup compatibility', () => {
  const phaseThreeBackup = {
    ...validBackup,
    version: 3,
    weeklyReflections: [],
    monthlyReflections: [],
    milestones: [],
    companionProfile: createDefaultCompanionProfile('2025-06-01T00:00:00.000Z'),
    companionMemories: [],
    companionInteractions: [],
    companionEvents: [],
    companionTutorials: [],
  }
  assert.equal(validateSnapshot(phaseThreeBackup), true)
  assert.equal(validateSnapshot({ ...phaseThreeBackup, companionProfile: { ...phaseThreeBackup.companionProfile, characterId: 'unknown' } }), false)
  assert.equal(validateSnapshot({
    ...phaseThreeBackup,
    companionMemories: [{
      id: 'memory:habit:h1',
      category: 'habit-context',
      key: 'chosen-habit',
      value: 'Read two pages',
      sourceEventId: 'pruned-event',
      relatedEntityId: 'h1',
      createdAt: '2025-06-01T12:00:00.000Z',
      lastAccessedAt: '2025-06-01T12:00:00.000Z',
    }],
  }), true)
  const olderCompanionProfile = createDefaultCompanionProfile('2025-06-01T00:00:00.000Z')
  delete olderCompanionProfile.personalitySettings.celebration
  assert.equal(validateSnapshot({ ...phaseThreeBackup, companionProfile: olderCompanionProfile }), true)
  assert.equal(validateSnapshot({ ...phaseThreeBackup, version: 2 }), true)
  assert.equal(validateSnapshot(validBackup), true)
})

test('backup validator accepts the additive Phase 4 progression stores and rejects malformed ledger data', () => {
  const timestamp = '2025-06-01T00:00:00.000Z'
  const progression = createDefaultProgressionSnapshot(timestamp)
  const phaseFourBackup = {
    ...validBackup,
    version: 4,
    weeklyReflections: [],
    monthlyReflections: [],
    milestones: [],
    companionProfile: createDefaultCompanionProfile(timestamp),
    companionMemories: [],
    companionInteractions: [],
    companionEvents: [],
    companionTutorials: [],
    progressionProfile: progression.progressionProfile,
    rewardTransactions: [],
    progressionReceipts: [],
    levelHistory: [],
    userUnlocks: [],
    userQuests: [],
    worldLayout: progression.worldLayout,
    userAchievements: [],
    celebrationHistory: [],
  }
  assert.equal(validateSnapshot(phaseFourBackup), true)
  const legacyQuest = createQuestInstance('two-small-promises', timestamp, '2025-06-01')
  assert.ok(legacyQuest)
  const previouslyPersistedQuest = { ...legacyQuest }
  delete previouslyPersistedQuest.contributionIds
  assert.equal(validateSnapshot({
    ...phaseFourBackup,
    userQuests: [previouslyPersistedQuest],
  }), true)
  assert.equal(validateSnapshot({ ...phaseFourBackup, rewardTransactions: [{
    id: 'invalid',
    eventId: 'unprocessed',
    sourceType: 'habit',
    sourceId: 'h1:2025-06-01',
    rewardType: 'growth-points',
    amount: -5,
    reason: 'Invalid reversal without source',
    activityDate: '2025-06-01',
    createdAt: timestamp,
  }] }), false)
  assert.equal(validateSnapshot({ ...phaseFourBackup, worldLayout: { ...progression.worldLayout!, backgroundId: 'locked-room' } }), false)
})

test('backup validator rejects malformed records, invalid dates, duplicates and orphan history', () => {
  assert.equal(validateSnapshot({ ...validBackup, habits: [{ id: 'broken' }] }), false)
  assert.equal(validateSnapshot({
    ...validBackup,
    habits: [{ ...validBackup.habits[0], schedule: { ...validBackup.habits[0].schedule, startDate: '2025-02-30' } }],
  }), false)
  assert.equal(validateSnapshot({
    ...validBackup,
    completions: [
      { id: 'one', habitId: 'h1', scheduledDate: '2025-06-01', status: 'completed', notes: '', completedAt: '2025-06-01T00:00:00.000Z' },
      { id: 'two', habitId: 'h1', scheduledDate: '2025-06-01', status: 'skipped', notes: '', completedAt: '2025-06-01T01:00:00.000Z' },
    ],
  }), false)
  assert.equal(validateSnapshot({
    ...validBackup,
    completions: [{ id: 'one', habitId: 'missing', scheduledDate: '2025-06-01', status: 'completed', notes: '', completedAt: '2025-06-01T00:00:00.000Z' }],
  }), false)
})
