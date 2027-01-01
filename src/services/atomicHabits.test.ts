import { describe, it, expect } from 'vitest'
import type { Habit, HabitLog } from '../types'
import {
  isIdentityVote,
  isLogComplete,
  getIdentityVoteCount,
  getIdentityVotes,
  getVoteNumber,
  isRecoverySlot,
  getRecoverySlots,
  sortHabitsByStack,
  computeStreak,
} from './streakEngine'
import { buildPlateauSeries, buildIdentityRoster, buildHabitScorecard, filterScorecard } from './analyticsEngine'
import { migrateHabit, migrateHabitLog, migrateSnapshot, sanitizeAfterHabitId, inferCompletionMode } from './migrations'
import { pinMicroWinToHighlight, pinHighlightToQuote, getHighlight, getMonthlyQuote } from './reflectionService'

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return migrateHabit({
    id: 'h1',
    name: 'Test habit',
    createdAt: '2027-01-01T00:00:00.000Z',
    graceDaysPerWeek: 0,
    ...overrides,
  })
}

function makeLog(date: string, overrides: Partial<HabitLog> = {}): HabitLog {
  return migrateHabitLog({
    id: `log_${overrides.habitId ?? 'h1'}_${date}`,
    habitId: 'h1',
    date,
    value: 1,
    completed: true,
    createdAt: `${date}T08:00:00.000Z`,
    ...overrides,
  })
}

describe('Atomic Habits schema migrations', () => {
  it('fills backwards-compatible defaults on legacy v1 habits', () => {
    const legacy = {
      id: 'old',
      name: 'Legacy',
      createdAt: '2026-01-01T00:00:00.000Z',
    } as Partial<Habit>
    const h = migrateHabit(legacy)
    expect(h.freezeDaysUsed).toEqual([])
    expect(h.graceDaysPerWeek).toBe(1)
    expect(h.targetValue).toBe(1)
    expect(h.archived).toBe(false)
    expect(h.paused).toBe(false)
    expect(h.identityStatement).toBeUndefined()
    expect(h.afterHabitId).toBeUndefined()
  })

  it('infers completionMode full for legacy completed logs', () => {
    expect(inferCompletionMode({ completed: true })).toBe('full')
    expect(inferCompletionMode({ completed: false, value: 3 })).toBeUndefined()
    expect(inferCompletionMode({ completionMode: 'two_minute' })).toBe('two_minute')
  })

  it('migrates a full v1 snapshot without losing data', () => {
    const snap = migrateSnapshot({
      version: 1,
      exportedAt: '2027-01-01T00:00:00Z',
      habits: [{ id: 'h1', name: 'Read', createdAt: '2027-01-01T00:00:00Z' } as Habit],
      logs: [makeLog('2027-01-02')],
      tasks: [],
      focusSessions: [],
      journal: [],
      settings: {} as never,
    })
    expect(snap.schemaVersion).toBe(4)
    expect(snap.version).toBe(4)
    expect(snap.habits).toHaveLength(1)
    expect(snap.logs[0].completionMode).toBe('full')
    expect(snap.settings).toEqual(expect.objectContaining({
      circadianMode: 'auto',
      dayStartHour: 0,
      audioFeedback: false,
    }))
  })

  it('prevents cycles in afterHabitId stacking', () => {
    const habits = [
      makeHabit({ id: 'a', order: 0 }),
      makeHabit({ id: 'b', afterHabitId: 'a', order: 1 }),
      makeHabit({ id: 'c', afterHabitId: 'b', order: 2 }),
    ]
    expect(sanitizeAfterHabitId('a', 'c', habits)).toBeUndefined() // would create a->c->b->a cycle
    expect(sanitizeAfterHabitId('c', 'a', habits)).toBe('a')
    expect(sanitizeAfterHabitId('c', 'missing', habits)).toBeUndefined()
    expect(sanitizeAfterHabitId('c', 'c', habits)).toBeUndefined()
  })
})

describe('Two-minute gateway votes', () => {
  it('counts a two_minute log as a valid identity vote and streak day', () => {
    const h = makeHabit({ targetType: 'duration', targetValue: 30, twoMinuteVersion: 'Read 1 page' })
    const logs = [
      makeLog('2027-01-01', { value: 30, completionMode: 'full' }),
      makeLog('2027-01-02', { value: 2, completed: true, completionMode: 'two_minute' }),
      makeLog('2027-01-03', { value: 30, completionMode: 'full' }),
    ]
    expect(isLogComplete(h, logs[1])).toBe(true)
    expect(isIdentityVote(logs[1])).toBe(true)
    const stats = computeStreak(h, logs, '2027-01-03')
    expect(stats.currentStreak).toBe(3)
    expect(stats.identityVotes).toBe(3)
    expect(getIdentityVoteCount(logs, h.id)).toBe(3)
    expect(getVoteNumber(logs, h.id, '2027-01-03')).toBe(3)
  })

  it('does not count frozen or skipped logs as votes', () => {
    const frozen = makeLog('2027-01-02', { completed: false, value: 0, completionMode: 'frozen' })
    const skipped = makeLog('2027-01-03', { completed: false, value: 0, completionMode: 'skipped' })
    expect(isIdentityVote(frozen)).toBe(false)
    expect(isIdentityVote(skipped)).toBe(false)
    expect(isLogComplete(makeHabit(), frozen)).toBe(false)
  })

  it('groups identity votes by identityStatement', () => {
    const habits = [
      makeHabit({ id: 'h1', identityStatement: 'I am a reader' }),
      makeHabit({ id: 'h2', identityStatement: 'I am a reader' }),
      makeHabit({ id: 'h3', identityStatement: 'I move daily' }),
    ]
    const logs = [
      makeLog('2027-01-01', { habitId: 'h1', completionMode: 'full' }),
      makeLog('2027-01-02', { habitId: 'h2', completionMode: 'two_minute' }),
      makeLog('2027-01-02', { habitId: 'h3', completionMode: 'full' }),
    ]
    const groups = getIdentityVotes(habits, logs)
    const reader = groups.find((g) => g.identityStatement === 'I am a reader')
    expect(reader?.votes).toBe(2)
    expect(reader?.habitIds).toEqual(['h1', 'h2'])
    expect(groups.find((g) => g.identityStatement === 'I move daily')?.votes).toBe(1)
  })
})

describe('Habit stacking (afterHabitId) ordering', () => {
  it('places anchors before dependents', () => {
    const habits = [
      makeHabit({ id: 'read', afterHabitId: 'tea', order: 3 }),
      makeHabit({ id: 'tea', afterHabitId: 'wake', order: 2 }),
      makeHabit({ id: 'wake', order: 1 }),
    ]
    const ordered = sortHabitsByStack(habits).map((h) => h.id)
    expect(ordered.indexOf('wake')).toBeLessThan(ordered.indexOf('tea'))
    expect(ordered.indexOf('tea')).toBeLessThan(ordered.indexOf('read'))
  })

  it('does not hang on cycles', () => {
    const habits = [
      makeHabit({ id: 'a', afterHabitId: 'b' }),
      makeHabit({ id: 'b', afterHabitId: 'a' }),
    ]
    expect(sortHabitsByStack(habits)).toHaveLength(2)
  })
})

describe('Never Miss Twice / Recovery Slot', () => {
  it('flags a habit missed yesterday and not yet done today', () => {
    const h = makeHabit({ createdAt: '2026-12-01T00:00:00.000Z' })
    const logs = [makeLog('2027-01-01', { completionMode: 'full' })]
    expect(isRecoverySlot(h, logs, '2027-01-03')).toBe(true)
    expect(getRecoverySlots([h], logs, '2027-01-03')[h.id]).toBe(true)
  })

  it('does not flag when yesterday was frozen or completed', () => {
    const h = makeHabit({
      createdAt: '2026-12-01T00:00:00.000Z',
      freezeDaysUsed: ['2027-01-02'],
    })
    expect(isRecoverySlot(h, [], '2027-01-03')).toBe(false)

    const logs = [makeLog('2027-01-02', { completionMode: 'two_minute' })]
    expect(isRecoverySlot(h, logs, '2027-01-03')).toBe(false)
  })

  it('does not flag once today is completed', () => {
    const h = makeHabit({ createdAt: '2026-12-01T00:00:00.000Z' })
    const logs = [makeLog('2027-01-03', { completionMode: 'full' })]
    expect(isRecoverySlot(h, logs, '2027-01-03')).toBe(false)
  })
})

describe('Plateau of Latent Potential & Identity Roster', () => {
  it('builds a monotonic cumulative vote series with a threshold marker', () => {
    const logs = [
      makeLog('2027-01-01', { completionMode: 'full' }),
      makeLog('2027-01-02', { completionMode: 'two_minute' }),
      makeLog('2027-01-10', { completionMode: 'full' }),
      makeLog('2027-01-11', { completionMode: 'full' }),
      makeLog('2027-01-12', { completionMode: 'full' }),
    ]
    const series = buildPlateauSeries(logs, 14, '2027-01-14')
    expect(series.points).toHaveLength(14)
    expect(series.points[13].cumulative).toBe(5)
    for (let i = 1; i < series.points.length; i++) {
      expect(series.points[i].cumulative).toBeGreaterThanOrEqual(series.points[i - 1].cumulative)
    }
    expect(series.thresholdIndex).toBeGreaterThanOrEqual(0)
    expect(series.thresholdDate).toBeTruthy()
  })

  it('aggregates identity roster consistency', () => {
    const habits = [makeHabit({ id: 'h1', identityStatement: 'I am a writer' })]
    const logs = [makeLog('2027-01-01'), makeLog('2027-01-02', { completionMode: 'two_minute' })]
    const roster = buildIdentityRoster(habits, logs, 2, '2027-01-02')
    expect(roster[0].identityStatement).toBe('I am a writer')
    expect(roster[0].totalVotes).toBe(2)
    expect(roster[0].consistency).toBe(100)
  })

  it('builds and filters the habit scorecard', () => {
    const habits = [
      makeHabit({ id: 'a', auditRating: 'positive' }),
      makeHabit({ id: 'b', auditRating: 'negative' }),
    ]
    const logs = [makeLog('2027-01-01', { habitId: 'a', completionMode: 'full' })]
    const card = buildHabitScorecard(habits, logs, '2027-01-02')
    expect(filterScorecard(card, 'positive')).toHaveLength(1)
    expect(filterScorecard(card, 'negative')).toHaveLength(1)
    expect(filterScorecard(card, 'all')).toHaveLength(2)
  })
})

describe('Highlight / Quote promotion', () => {
  it('promotes a microWin into Today highlight and then into the monthly quote', () => {
    pinMicroWinToHighlight('2027-01-05', 'Finished the outline', 'log_1')
    const h = getHighlight('2027-01-05')
    expect(h?.text).toBe('Finished the outline')
    expect(h?.sourceMicroWin).toBe('log_1')
    expect(pinHighlightToQuote('2027-01-05')).toBe(true)
    expect(getMonthlyQuote('2027-01')?.text).toBe('Finished the outline')
    expect(getMonthlyQuote('2027-01')?.sourceHighlightDate).toBe('2027-01-05')
  })
})
