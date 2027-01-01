import { describe, it, expect } from 'vitest'
import { buildOverallHeatmap, buildWeeklyCompletionSeries, buildCategoryBreakdown } from '../services/analyticsEngine'
import type { Habit, HabitLog } from '../types'

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'h1',
    name: 'Test',
    icon: 'Star',
    color: '#7dd9a8',
    category: 'health',
    frequency: { type: 'daily' },
    targetType: 'boolean',
    targetValue: 1,
    timeOfDay: 'morning',
    createdAt: '2027-01-01T00:00:00.000Z',
    archived: false,
    paused: false,
    vacationStart: null,
    vacationEnd: null,
    order: 0,
    freezeDaysUsed: [],
    graceDaysPerWeek: 0,
    ...overrides,
  }
}

function makeLog(date: string, habitId = 'h1'): HabitLog {
  return {
    id: `l_${habitId}_${date}`,
    habitId,
    date,
    value: 1,
    completed: true,
    createdAt: `${date}T08:00:00.000Z`,
    updatedAt: `${date}T08:00:00.000Z`,
  }
}

describe('buildOverallHeatmap', () => {
  it('returns requested number of days', () => {
    const cells = buildOverallHeatmap([], [], 10, '2027-01-10')
    expect(cells).toHaveLength(10)
    expect(cells[0].date).toBe('2027-01-01')
    expect(cells[9].date).toBe('2027-01-10')
  })

  it('marks completed days with higher level', () => {
    const h = makeHabit()
    const logs = [makeLog('2027-01-09'), makeLog('2027-01-10')]
    const cells = buildOverallHeatmap([h], logs, 3, '2027-01-10')
    expect(cells[0].level).toBe(0) // 2027-01-08 no log
    expect(cells[1].level).toBe(4) // completed
    expect(cells[2].level).toBe(4)
  })

  it('gives calendar days different shades as the completed-habit ratio rises', () => {
    const habits = [makeHabit({ id: 'h1' }), makeHabit({ id: 'h2' })]
    const logs = [
      makeLog('2027-01-01', 'h1'),
      makeLog('2027-01-02', 'h1'),
      makeLog('2027-01-02', 'h2'),
    ]
    const cells = buildOverallHeatmap(habits, logs, 3, '2027-01-03')
    expect(cells.map((cell) => cell.level)).toEqual([3, 4, 0])
    expect(cells.map((cell) => cell.count)).toEqual([1, 2, 0])
  })
})

describe('buildWeeklyCompletionSeries', () => {
  it('returns requested number of weeks', () => {
    const points = buildWeeklyCompletionSeries([], [], 4, '2027-01-10', 1)
    expect(points).toHaveLength(4)
  })

  it('computes rate for a week', () => {
    const h = makeHabit()
    // week containing 2027-01-05 (Mon) to 2027-01-11
    const logs = [makeLog('2027-01-05'), makeLog('2027-01-06'), makeLog('2027-01-07')]
    const points = buildWeeklyCompletionSeries([h], logs, 1, '2027-01-07', 1)
    expect(points).toHaveLength(1)
    expect(points[0].completed).toBe(3)
    expect(points[0].total).toBe(7) // 7 due days (Mon-Sun) in that week
    expect(points[0].rate).toBe(43)
  })
})

describe('buildCategoryBreakdown', () => {
  it('groups by category', () => {
    const habits = [
      makeHabit({ id: 'h1', category: 'health' }),
      makeHabit({ id: 'h2', category: 'fitness' }),
    ]
    const logs = [makeLog('2027-01-10', 'h1')]
    const cats = buildCategoryBreakdown(habits, logs, 1, '2027-01-10')
    const health = cats.find((c) => c.category === 'health')
    const fitness = cats.find((c) => c.category === 'fitness')
    expect(health?.completed).toBe(1)
    expect(fitness?.completed).toBe(0)
  })
})
