import assert from 'node:assert/strict'
import test from 'node:test'
import {
  calculateBestStreak,
  calculateHabitAdherence,
  calculateTaskProgress,
  detectMilestones,
  endOfMonth,
  formatReviewMonth,
  formatReviewWeek,
  generateGrowthInsights,
  getDateRange,
  monthRange,
  startOfWeek,
  summarizeLifeAreas,
} from '../src/domain/analytics/analytics.ts'
import type { Habit, HabitCompletion, Task } from '../src/domain/habits/types.ts'

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'read',
    name: 'Read',
    description: '',
    category: 'Learning',
    identityGoal: 'Learn',
    trigger: '',
    stacking: '',
    minimumAction: 'One page',
    targetAction: 'Ten pages',
    starterAction: 'Open the book',
    expectedDuration: 10,
    trackingType: 'binary',
    schedule: { frequency: 'daily', weekdays: [], weeklyTarget: 7, startDate: '2025-01-01' },
    preferredTime: 'Evening',
    reminder: { enabled: false },
    status: 'active',
    pausedPeriods: [],
    createdAt: '2025-01-01T12:00:00.000Z',
    updatedAt: '2025-01-01T12:00:00.000Z',
    order: 0,
    ...overrides,
  }
}

function record(
  habitId: string,
  date: string,
  status: HabitCompletion['status'] = 'completed',
  completedAt = `${date}T18:00:00.000Z`,
): HabitCompletion {
  return { id: `${habitId}:${date}`, habitId, scheduledDate: date, status, completedAt, notes: '' }
}

function makeTask(date: string, status: Task['status']): Task {
  return {
    id: `${date}:${status}`,
    title: 'Task',
    description: '',
    priority: 'normal',
    category: 'Personal',
    dueDate: date,
    notes: '',
    status,
    createdAt: `${date}T08:00:00.000Z`,
    updatedAt: `${date}T08:00:00.000Z`,
    order: 0,
  }
}

test('adherence counts eligible scheduled occurrences and reports skips/partials separately', () => {
  const habit = makeHabit({
    schedule: { frequency: 'weekdays', weekdays: [], weeklyTarget: 5, startDate: '2025-01-06' },
    pausedPeriods: [{ startDate: '2025-01-08', endDate: '2025-01-08' }],
  })
  const stats = calculateHabitAdherence([
    habit,
  ], [
    record(habit.id, '2025-01-06'),
    record(habit.id, '2025-01-07', 'partial'),
    record(habit.id, '2025-01-09', 'skipped'),
  ], { start: '2025-01-06', end: '2025-01-12' }, '2025-01-12', 'UTC')[0]

  assert.deepEqual(stats, {
    habitId: 'read',
    scheduled: 4,
    completed: 1,
    partial: 1,
    skipped: 1,
    missed: 1,
    late: 0,
    adherence: 25,
  })
})

test('late completion does not rewrite the scheduled day and future dates are excluded', () => {
  const habit = makeHabit()
  const stats = calculateHabitAdherence([habit], [
    record(habit.id, '2025-01-02', 'completed', '2025-01-03T08:00:00.000Z'),
    record(habit.id, '2025-01-05'),
  ], { start: '2025-01-02', end: '2025-01-10' }, '2025-01-04', 'UTC')[0]

  assert.equal(stats.scheduled, 3)
  assert.equal(stats.completed, 0)
  assert.equal(stats.late, 1)
  assert.equal(stats.missed, 1)
})

test('timezone boundaries remain correct through the spring daylight-saving change', () => {
  const habit = makeHabit({
    createdAt: '2025-03-01T12:00:00.000Z',
    schedule: { frequency: 'daily', weekdays: [], weeklyTarget: 7, startDate: '2025-03-09' },
  })
  const beforeLocalMidnight = calculateHabitAdherence([habit], [
    record(habit.id, '2025-03-09', 'completed', '2025-03-10T06:30:00.000Z'),
  ], { start: '2025-03-09', end: '2025-03-09' }, '2025-03-10', 'America/Los_Angeles')[0]
  const afterLocalMidnight = calculateHabitAdherence([habit], [
    record(habit.id, '2025-03-09', 'completed', '2025-03-10T08:00:00.000Z'),
  ], { start: '2025-03-09', end: '2025-03-09' }, '2025-03-10', 'America/Los_Angeles')[0]
  assert.equal(beforeLocalMidnight.completed, 1)
  assert.equal(afterLocalMidnight.late, 1)
})

test('best streak respects scheduled weekdays and intentionally paused dates', () => {
  const habit = makeHabit({
    schedule: { frequency: 'weekdays', weekdays: [], weeklyTarget: 5, startDate: '2025-01-06' },
    pausedPeriods: [{ startDate: '2025-01-08', endDate: '2025-01-08' }],
  })
  const completions = [
    record(habit.id, '2025-01-06'),
    record(habit.id, '2025-01-07'),
    record(habit.id, '2025-01-09'),
    record(habit.id, '2025-01-10'),
  ]
  assert.equal(calculateBestStreak(habit, completions, '2025-01-10', 'UTC'), 4)
})

test('period ranges use Monday weeks, local date keys and valid month boundaries', () => {
  assert.equal(startOfWeek('2025-01-01'), '2024-12-30')
  assert.deepEqual(getDateRange('last-7', '2025-01-08'), { start: '2025-01-02', end: '2025-01-08' })
  assert.deepEqual(getDateRange('custom', '2025-01-08', { start: '2025-01-01', end: '2025-01-10' }), {
    start: '2025-01-01', end: '2025-01-08',
  })
  assert.equal(endOfMonth('2024-02-01'), '2024-02-29')
  assert.deepEqual(monthRange('2024-02'), { start: '2024-02-01', end: '2024-02-29' })
  assert.deepEqual(formatReviewWeek('2025-01-08'), { periodStart: '2025-01-01', periodEnd: '2025-01-07' })
  assert.deepEqual(formatReviewMonth('2025-01-08'), { month: '2024-12' })
})

test('life area summaries and task rates are based on saved records', () => {
  const habits = [
    makeHabit({ id: 'read', category: 'Learning' }),
    makeHabit({ id: 'walk', category: 'Health', name: 'Walk' }),
  ]
  const stats = calculateHabitAdherence(habits, [
    record('read', '2025-01-01'),
    record('read', '2025-01-02', 'partial'),
    record('walk', '2025-01-01'),
  ], { start: '2025-01-01', end: '2025-01-02' }, '2025-01-03', 'UTC')
  const areas = summarizeLifeAreas(habits, stats)
  assert.equal(areas.find((area) => area.area === 'Learning & Knowledge')?.adherence, 50)
  assert.equal(areas.find((area) => area.area === 'Physical Health')?.completed, 1)
  assert.deepEqual(calculateTaskProgress([
    makeTask('2025-01-01', 'completed'),
    makeTask('2025-01-02', 'active'),
  ], { start: '2025-01-01', end: '2025-01-02' }), { planned: 2, completed: 1, rate: 50 })
})

test('insights require supporting history and milestone IDs remain stable', () => {
  const habit = makeHabit()
  const tooNew = makeHabit({ schedule: { frequency: 'daily', weekdays: [], weeklyTarget: 7, startDate: '2025-01-14' } })
  assert.deepEqual(generateGrowthInsights([tooNew], [], '2025-01-14', 'UTC'), [])

  const completions = Array.from({ length: 9 }, (_, index) => {
    const date = `2025-01-${String(index + 1).padStart(2, '0')}`
    return record(habit.id, date)
  })
  const insights = generateGrowthInsights([habit], completions.slice(0, 14), '2025-01-14', 'UTC')
  assert.ok(insights.some((item) => item.kind === 'habit-trend'))

  const milestones = detectMilestones([habit], completions.slice(0, 14), '2025-01-14', 'UTC')
  assert.ok(milestones.some((item) => item.id === 'first-completion'))
  assert.ok(milestones.some((item) => item.id === `habit-streak:${habit.id}:7`))
  assert.deepEqual(detectMilestones([habit], completions.slice(0, 14), '2025-01-14', 'UTC').map((item) => item.id), milestones.map((item) => item.id))
})
