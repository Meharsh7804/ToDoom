import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateStreak, getHabitDayState, isHabitScheduledOn, localDateKey } from '../src/domain/habits/scheduling.ts'
import type { Habit, HabitCompletion } from '../src/domain/habits/types.ts'

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'habit-1',
    name: 'Read',
    description: '',
    category: 'Learning',
    identityGoal: '',
    trigger: '',
    stacking: '',
    minimumAction: 'One page',
    targetAction: 'Ten pages',
    starterAction: 'Open the book',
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
    ...overrides,
  }
}

function completion(habitId: string, scheduledDate: string, status: HabitCompletion['status'] = 'completed'): HabitCompletion {
  return {
    id: `${habitId}:${scheduledDate}`,
    habitId,
    scheduledDate,
    status,
    notes: '',
    completedAt: `${scheduledDate}T20:00:00.000Z`,
  }
}

test('daily and selected-weekday schedules only expect their scheduled days', () => {
  const daily = makeHabit()
  const weekdays = makeHabit({
    schedule: { frequency: 'weekdays', weekdays: [], weeklyTarget: 5, startDate: '2025-06-01' },
  })
  const custom = makeHabit({
    schedule: { frequency: 'custom', weekdays: [1, 3, 5], weeklyTarget: 3, startDate: '2025-06-01' },
  })

  assert.equal(isHabitScheduledOn(daily, '2025-06-03'), true)
  assert.equal(isHabitScheduledOn(weekdays, '2025-06-03'), true)
  assert.equal(isHabitScheduledOn(weekdays, '2025-06-07'), false)
  assert.equal(isHabitScheduledOn(custom, '2025-06-02'), true)
  assert.equal(isHabitScheduledOn(custom, '2025-06-03'), false)
})

test('custom weekly frequency falls back to a deterministic spread of weekdays', () => {
  const twiceWeekly = makeHabit({
    schedule: { frequency: 'custom', weekdays: [], weeklyTarget: 2, startDate: '2025-06-01' },
  })
  assert.equal(isHabitScheduledOn(twiceWeekly, '2025-06-01'), true)
  assert.equal(isHabitScheduledOn(twiceWeekly, '2025-06-04'), true)
  assert.equal(isHabitScheduledOn(twiceWeekly, '2025-06-02'), false)
})

test('future, paused, ended and archived dates are not marked missed', () => {
  const habit = makeHabit({
    pausedPeriods: [{ startDate: '2025-06-03', endDate: '2025-06-04' }],
  })
  assert.equal(getHabitDayState(habit, '2025-06-06', '2025-06-05'), 'scheduled')
  assert.equal(getHabitDayState(habit, '2025-06-04', '2025-06-05'), 'paused')
  assert.equal(getHabitDayState(habit, '2025-06-02', '2025-06-05'), 'missed')
  const archived = makeHabit({ status: 'archived', archivedOn: '2025-06-04' })
  assert.equal(getHabitDayState(archived, '2025-06-05', '2025-06-06'), 'not-scheduled')
  assert.equal(getHabitDayState(archived, '2025-06-03', '2025-06-06'), 'missed')
})

test('dates before a habit was created are not treated as missed history', () => {
  const habit = makeHabit({ createdAt: '2025-06-03T18:00:00.000Z' })
  assert.equal(isHabitScheduledOn(habit, '2025-06-02', 'America/Los_Angeles'), false)
  assert.equal(getHabitDayState(habit, '2025-06-02', '2025-06-05', undefined, 'America/Los_Angeles'), 'not-scheduled')
  assert.equal(calculateStreak(habit, [completion(habit.id, '2025-06-02')], '2025-06-05', 'America/Los_Angeles'), 0)
})

test('completion, partial completion and intentional skip are distinct states', () => {
  const habit = makeHabit()
  assert.equal(getHabitDayState(habit, '2025-06-03', '2025-06-03', completion(habit.id, '2025-06-03'), 'UTC'), 'completed')
  assert.equal(getHabitDayState(habit, '2025-06-03', '2025-06-03', completion(habit.id, '2025-06-03', 'partial'), 'UTC'), 'partially-completed')
  assert.equal(getHabitDayState(habit, '2025-06-03', '2025-06-03', completion(habit.id, '2025-06-03', 'skipped'), 'UTC'), 'skipped')
})

test('a record logged after the scheduled day stays late and does not repair the missed day', () => {
  const habit = makeHabit()
  const late = completion(habit.id, '2025-06-02')
  late.completedAt = '2025-06-03T08:00:00.000Z'
  assert.equal(getHabitDayState(habit, '2025-06-02', '2025-06-04', late, 'UTC'), 'missed')
  assert.equal(calculateStreak(habit, [late], '2025-06-04', 'UTC'), 0)
})

test('streaks skip unscheduled and paused dates but stop at a missed scheduled date', () => {
  const weekdays = makeHabit({
    schedule: { frequency: 'weekdays', weekdays: [], weeklyTarget: 5, startDate: '2025-06-01' },
  })
  assert.equal(calculateStreak(weekdays, [completion(weekdays.id, '2025-06-02')], '2025-06-03', 'UTC'), 1)

  const daily = makeHabit()
  assert.equal(calculateStreak(daily, [
    completion(daily.id, '2025-06-01'),
    completion(daily.id, '2025-06-02'),
    completion(daily.id, '2025-06-04'),
  ], '2025-06-05', 'UTC'), 1)

  const paused = makeHabit({ pausedPeriods: [{ startDate: '2025-06-02', endDate: '2025-06-03' }] })
  assert.equal(calculateStreak(paused, [
    completion(paused.id, '2025-06-01'),
    completion(paused.id, '2025-06-04'),
  ], '2025-06-04', 'UTC'), 2)
})

test('timezone date keys follow the selected timezone across UTC boundaries', () => {
  assert.equal(localDateKey(new Date('2025-06-01T01:00:00.000Z'), 'America/Los_Angeles'), '2025-05-31')
  assert.equal(localDateKey(new Date('2025-06-01T01:00:00.000Z'), 'Asia/Kolkata'), '2025-06-01')
})
