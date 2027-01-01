import type { Habit, HabitLog, FocusSession, Task, AuditRating } from '../types'
import { addDays, todayKey, parseDateKey, getWeekDates } from '../utils/date'
import {
  getLogForDate,
  isLogComplete,
  isHabitDueOnDate,
  isWeeklyHabit,
  isIdentityVote,
  computeStreak,
  isRecoverySlot,
} from './streakEngine'

export interface HeatmapCell {
  date: string
  value: number // 0-1 completion ratio for that day (across habits) or per habit
  level: 0 | 1 | 2 | 3 | 4
  count: number
  total: number
}

export interface CompletionPoint {
  label: string
  date: string
  rate: number // 0-100
  completed: number
  total: number
}

export interface CategoryStat {
  category: string
  completed: number
  total: number
  rate: number
}

function levelFromRatio(ratio: number): 0 | 1 | 2 | 3 | 4 {
  if (ratio <= 0) return 0
  if (ratio < 0.25) return 1
  if (ratio < 0.5) return 2
  if (ratio < 0.85) return 3
  return 4
}

/**
 * Overall heatmap across all active habits for the last N days ending at end.
 */
export function buildOverallHeatmap(
  habits: Habit[],
  logs: HabitLog[],
  days: number,
  end: string = todayKey(),
): HeatmapCell[] {
  const active = habits.filter((h) => !h.archived)
  const start = addDays(end, -(days - 1))
  const cells: HeatmapCell[] = []
  let cursor = start
  let guard = 0
  while (cursor <= end && guard < 5000) {
    let total = 0
    let done = 0
    for (const h of active) {
      if (isWeeklyHabit(h)) continue // weekly habits don't map to single-day "due" in heatmap the same way
      if (!isHabitDueOnDate(h, cursor)) continue
      total++
      const log = getLogForDate(logs, h.id, cursor)
      if (isLogComplete(h, log)) done++
    }
    // Also count weekly habit contributions: if any weekly habit was completed that day, count it
    for (const h of active) {
      if (!isWeeklyHabit(h)) continue
      if (cursor < h.createdAt.slice(0, 10)) continue
      const log = getLogForDate(logs, h.id, cursor)
      if (log && isLogComplete(h, log)) {
        total++
        done++
      }
    }

    const ratio = total === 0 ? 0 : done / total
    cells.push({
      date: cursor,
      value: ratio,
      level: total === 0 ? 0 : levelFromRatio(ratio),
      count: done,
      total,
    })
    cursor = addDays(cursor, 1)
    guard++
  }
  return cells
}

/**
 * Per-habit heatmap for the last N days.
 */
export function buildHabitHeatmap(
  habit: Habit,
  logs: HabitLog[],
  days: number,
  end: string = todayKey(),
): HeatmapCell[] {
  const start = addDays(end, -(days - 1))
  const cells: HeatmapCell[] = []
  let cursor = start
  let guard = 0
  while (cursor <= end && guard < 5000) {
    const due = isWeeklyHabit(habit)
      ? cursor >= habit.createdAt.slice(0, 10)
      : isHabitDueOnDate(habit, cursor)
    const log = getLogForDate(logs, habit.id, cursor)
    const completed = isLogComplete(habit, log)
    let ratio = 0
    if (completed) {
      if (habit.targetType === 'boolean') ratio = 1
      else ratio = Math.min(1, (log?.value ?? 0) / Math.max(1, habit.targetValue))
    }
    cells.push({
      date: cursor,
      value: ratio,
      level: !due && !completed ? 0 : levelFromRatio(ratio),
      count: completed ? 1 : 0,
      total: due ? 1 : 0,
    })
    cursor = addDays(cursor, 1)
    guard++
  }
  return cells
}

export function buildWeeklyCompletionSeries(
  habits: Habit[],
  logs: HabitLog[],
  weeksBack: number,
  end: string = todayKey(),
  weekStartsOn: 0 | 1 = 1,
): CompletionPoint[] {
  const points: CompletionPoint[] = []
  // Find current week start
  const currentWeekStart = getWeekDates(end, weekStartsOn)[0]
  for (let i = weeksBack - 1; i >= 0; i--) {
    const weekStart = addDays(currentWeekStart, -i * 7)
    const weekDates = Array.from({ length: 7 }, (_, k) => addDays(weekStart, k))
    let total = 0
    let completed = 0
    for (const h of habits.filter((x) => !x.archived)) {
      if (isWeeklyHabit(h)) {
        const freq = h.frequency
        const target = freq.type === 'times_per_week' ? freq.count : 1
        // count this week as 1 unit
        if (weekStart < h.createdAt.slice(0, 10) && addDays(weekStart, 6) < h.createdAt.slice(0, 10)) continue
        total++
        const done = weekDates.filter((d) => {
          const log = getLogForDate(logs, h.id, d)
          return isLogComplete(h, log)
        }).length
        if (done >= target) completed++
      } else {
        for (const d of weekDates) {
          if (!isHabitDueOnDate(h, d)) continue
          total++
          const log = getLogForDate(logs, h.id, d)
          if (isLogComplete(h, log)) completed++
        }
      }
    }
    const rate = total === 0 ? 0 : Math.round((completed / total) * 100)
    const label = parseDateKey(weekStart).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    points.push({ label, date: weekStart, rate, completed, total })
  }
  return points
}

export function buildMonthlyCompletionSeries(
  habits: Habit[],
  logs: HabitLog[],
  monthsBack: number,
  end: string = todayKey(),
): CompletionPoint[] {
  const points: CompletionPoint[] = []
  const endDate = parseDateKey(end)
  for (let i = monthsBack - 1; i >= 0; i--) {
    const d = new Date(endDate.getFullYear(), endDate.getMonth() - i, 1)
    const year = d.getFullYear()
    const month = d.getMonth()
    const monthStart = todayKey(new Date(year, month, 1))
    const lastDay = new Date(year, month + 1, 0).getDate()
    const monthEnd = todayKey(new Date(year, month, lastDay))

    let total = 0
    let completed = 0
    for (const h of habits.filter((x) => !x.archived)) {
      if (isWeeklyHabit(h)) {
        // count weeks in month roughly
        let wk = getWeekDates(monthStart, 1)[0]
        let guard = 0
        while (wk <= monthEnd && guard < 6) {
          const weekDates = getWeekDates(wk, 1).filter((dd) => dd >= monthStart && dd <= monthEnd)
          if (weekDates.length > 0) {
            total++
            const freq = h.frequency
            const target = freq.type === 'times_per_week' ? freq.count : 1
            const done = weekDates.filter((dd) => isLogComplete(h, getLogForDate(logs, h.id, dd))).length
            if (done >= target) completed++
          }
          wk = addDays(wk, 7)
          guard++
        }
      } else {
        let cursor = monthStart
        let guard = 0
        while (cursor <= monthEnd && guard < 40) {
          if (isHabitDueOnDate(h, cursor)) {
            total++
            if (isLogComplete(h, getLogForDate(logs, h.id, cursor))) completed++
          }
          cursor = addDays(cursor, 1)
          guard++
        }
      }
    }
    const rate = total === 0 ? 0 : Math.round((completed / total) * 100)
    const label = d.toLocaleDateString(undefined, { month: 'short' })
    points.push({ label, date: monthStart, rate, completed, total })
  }
  return points
}

export function buildCategoryBreakdown(
  habits: Habit[],
  logs: HabitLog[],
  windowDays: number = 30,
  end: string = todayKey(),
): CategoryStat[] {
  const start = addDays(end, -(windowDays - 1))
  const byCat = new Map<string, { completed: number; total: number }>()
  for (const h of habits.filter((x) => !x.archived)) {
    const entry = byCat.get(h.category) ?? { completed: 0, total: 0 }
    if (isWeeklyHabit(h)) {
      // approximate by counting completions in window
      let cursor = start
      let guard = 0
      while (cursor <= end && guard < 500) {
        if (cursor >= h.createdAt.slice(0, 10)) {
          const log = getLogForDate(logs, h.id, cursor)
          // count each logged day as a unit against a proportional target
          if (isLogComplete(h, log)) entry.completed++
        }
        cursor = addDays(cursor, 1)
        guard++
      }
      // total for weekly: target * number of weeks in window
      const freq = h.frequency
      const target = freq.type === 'times_per_week' ? freq.count : 1
      entry.total += Math.max(1, Math.round((windowDays / 7) * target))
    } else {
      let cursor = start
      let guard = 0
      while (cursor <= end && guard < 500) {
        if (isHabitDueOnDate(h, cursor)) {
          entry.total++
          if (isLogComplete(h, getLogForDate(logs, h.id, cursor))) entry.completed++
        }
        cursor = addDays(cursor, 1)
        guard++
      }
    }
    byCat.set(h.category, entry)
  }
  return Array.from(byCat.entries()).map(([category, v]) => ({
    category,
    completed: v.completed,
    total: v.total,
    rate: v.total === 0 ? 0 : Math.round((v.completed / v.total) * 100),
  }))
}

export function computeFocusMinutes(sessions: FocusSession[], days: number, end: string = todayKey()): number {
  const start = addDays(end, -(days - 1))
  return sessions
    .filter((s) => s.startedAt.slice(0, 10) >= start && s.startedAt.slice(0, 10) <= end)
    .reduce((sum, s) => sum + (s.actualMinutes || 0), 0)
}

export function computeTaskCompletion(tasks: Task[], days: number, end: string = todayKey()): { done: number; total: number; rate: number } {
  const start = addDays(end, -(days - 1))
  const inWindow = tasks.filter((t) => t.date >= start && t.date <= end)
  const done = inWindow.filter((t) => t.completed).length
  const total = inWindow.length
  return { done, total, rate: total === 0 ? 0 : Math.round((done / total) * 100) }
}

// ============================================================================
// Phase 3: Atomic Habits analytics
// ============================================================================

export interface PlateauPoint {
  date: string
  label: string
  dailyVotes: number
  cumulative: number
  twoMinuteVotes: number
}

export interface PlateauSeries {
  points: PlateauPoint[]
  /** Index into `points` of the calculated inflection / breakthrough threshold, or -1. */
  thresholdIndex: number
  thresholdDate: string | null
  /** Cumulative votes at the threshold (the "plateau" you had to push through). */
  thresholdVotes: number
}

/**
 * Plateau of Latent Potential: cumulative identity votes over time, plus a
 * calculated inflection point where the 3-day vote rate first rises above
 * the overall average (the moment compounding starts to show).
 */
export function buildPlateauSeries(
  logs: HabitLog[],
  days: number = 90,
  end: string = todayKey(),
): PlateauSeries {
  const start = addDays(end, -(days - 1))
  const voteByDate = new Map<string, { total: number; twoMinute: number }>()
  for (const l of logs) {
    if (!isIdentityVote(l)) continue
    if (l.date < start || l.date > end) continue
    const entry = voteByDate.get(l.date) ?? { total: 0, twoMinute: 0 }
    entry.total += 1
    if (l.completionMode === 'two_minute') entry.twoMinute += 1
    voteByDate.set(l.date, entry)
  }

  const points: PlateauPoint[] = []
  let cumulative = 0
  let cursor = start
  let guard = 0
  while (cursor <= end && guard < 5000) {
    const v = voteByDate.get(cursor) ?? { total: 0, twoMinute: 0 }
    cumulative += v.total
    points.push({
      date: cursor,
      label: parseDateKey(cursor).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      dailyVotes: v.total,
      cumulative,
      twoMinuteVotes: v.twoMinute,
    })
    cursor = addDays(cursor, 1)
    guard++
  }

  const totalVotes = cumulative
  const mean = points.length === 0 ? 0 : totalVotes / points.length
  let thresholdIndex = -1
  if (points.length >= 7 && totalVotes > 0) {
    for (let i = 3; i < points.length; i++) {
      const recent = (points[i].dailyVotes + points[i - 1].dailyVotes + points[i - 2].dailyVotes) / 3
      if (recent > mean && points[i - 3].cumulative < points[i].cumulative) {
        thresholdIndex = i
        break
      }
    }
    if (thresholdIndex === -1) {
      // Fallback: last day (still show cumulative progress)
      thresholdIndex = points.length - 1
    }
  }

  const marker = thresholdIndex >= 0 ? points[thresholdIndex] : undefined
  return {
    points,
    thresholdIndex,
    thresholdDate: marker?.date ?? null,
    thresholdVotes: marker?.cumulative ?? 0,
  }
}

export interface IdentityRosterEntry {
  identityStatement: string
  habitIds: string[]
  totalVotes: number
  windowVotes: number
  windowOpportunities: number
  consistency: number // 0-100
}

/** Aggregate vote counts and consistency % per identity statement. */
export function buildIdentityRoster(
  habits: Habit[],
  logs: HabitLog[],
  windowDays: number = 30,
  end: string = todayKey(),
): IdentityRosterEntry[] {
  const start = addDays(end, -(windowDays - 1))
  const habitById = new Map(habits.map((h) => [h.id, h]))
  const groups = new Map<string, { habitIds: string[]; totalVotes: number; windowVotes: number; windowOpportunities: number }>()

  const getGroup = (statement: string) => {
    let g = groups.get(statement)
    if (!g) {
      g = { habitIds: [], totalVotes: 0, windowVotes: 0, windowOpportunities: 0 }
      groups.set(statement, g)
    }
    return g
  }

  // Register every active habit under its identity (or "Undeclared identity")
  for (const h of habits.filter((x) => !x.archived)) {
    const statement = (h.identityStatement || '').trim() || 'Undeclared identity'
    getGroup(statement).habitIds.push(h.id)
  }

  // Tally votes
  for (const l of logs) {
    if (!isIdentityVote(l)) continue
    const habit = habitById.get(l.habitId)
    if (!habit) continue
    const statement = (habit.identityStatement || '').trim() || 'Undeclared identity'
    const g = getGroup(statement)
    g.totalVotes += 1
    if (l.date >= start && l.date <= end) g.windowVotes += 1
  }

  // Tally due opportunities in the window (for consistency %)
  for (const h of habits.filter((x) => !x.archived)) {
    const statement = (h.identityStatement || '').trim() || 'Undeclared identity'
    const g = getGroup(statement)
    let cursor = start
    let guard = 0
    while (cursor <= end && guard < 500) {
      const due = isWeeklyHabit(h)
        ? cursor >= h.createdAt.slice(0, 10)
        : isHabitDueOnDate(h, cursor)
      if (due) g.windowOpportunities += 1
      cursor = addDays(cursor, 1)
      guard++
    }
  }

  return Array.from(groups.entries())
    .map(([identityStatement, g]) => ({
      identityStatement,
      habitIds: g.habitIds,
      totalVotes: g.totalVotes,
      windowVotes: g.windowVotes,
      windowOpportunities: g.windowOpportunities,
      consistency: g.windowOpportunities === 0
        ? 0
        : Math.min(100, Math.round((g.windowVotes / g.windowOpportunities) * 100)),
    }))
    .sort((a, b) => b.totalVotes - a.totalVotes)
}

export interface HabitScorecardEntry {
  habit: Habit
  rating: AuditRating
  votes: number
  currentStreak: number
  isRecoverySlot: boolean
}

/** Lightweight habit scorecard (+ / = / -) for the Audit view. */
export function buildHabitScorecard(
  habits: Habit[],
  logs: HabitLog[],
  today: string = todayKey(),
): HabitScorecardEntry[] {
  return habits
    .filter((h) => !h.archived)
    .map((habit) => ({
      habit,
      rating: habit.auditRating ?? 'neutral',
      votes: logs.filter((l) => l.habitId === habit.id && isIdentityVote(l)).length,
      currentStreak: computeStreak(habit, logs, today).currentStreak,
      isRecoverySlot: isRecoverySlot(habit, logs, today),
    }))
    .sort((a, b) => b.votes - a.votes)
}

export function filterScorecard(
  entries: HabitScorecardEntry[],
  rating: AuditRating | 'all',
): HabitScorecardEntry[] {
  return rating === 'all' ? entries : entries.filter((e) => e.rating === rating)
}
