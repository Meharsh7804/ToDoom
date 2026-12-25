import assert from 'node:assert/strict'
import test from 'node:test'
import { validateSnapshot } from '../src/persistence/database.ts'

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
