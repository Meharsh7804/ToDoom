import type { Habit, HabitLog } from '../types'
import { addDays, dayOfWeek, diffDays, getWeekDates, parseDateKey, todayKey } from '../utils/date'

export interface DayStatus {
  date: string
  due: boolean
  completed: boolean
  value: number
  frozen: boolean // counted as forgiven miss
  missed: boolean // due but not completed and not frozen
}

export interface StreakStats {
  currentStreak: number
  bestStreak: number
  completionRate: number // 0-100 over last 30 due days/window
  totalCompletions: number
  identityVotes: number
  totalDueDays: number
  lastCompletedDate: string | null
}

function isVacationDay(habit: Habit, date: string): boolean {
  if (!habit.vacationStart || !habit.vacationEnd) return false
  return date >= habit.vacationStart && date <= habit.vacationEnd
}

export function isHabitDueOnDate(habit: Habit, date: string): boolean {
  if (habit.archived) return false
  // Don't schedule before creation
  const created = habit.createdAt.slice(0, 10)
  if (date < created) return false
  if (isVacationDay(habit, date)) return false

  const freq = habit.frequency
  if (freq.type === 'daily') return true
  if (freq.type === 'weekdays') {
    return freq.days.includes(dayOfWeek(date))
  }
  // times_per_week: not "due" on a specific day in the same way; we treat any day as eligible.
  // But for calendar/streak purposes we mark days as due=false and handle weekly logic separately.
  return false
}

export function isWeeklyHabit(habit: Habit): boolean {
  return habit.frequency.type === 'times_per_week'
}

export function getLogForDate(logs: HabitLog[], habitId: string, date: string): HabitLog | undefined {
  return logs.find((l) => l.habitId === habitId && l.date === date)
}

export function isLogComplete(habit: Habit, log: HabitLog | undefined): boolean {
  if (!log) return false
  // Explicit Atomic Habits completion modes take precedence.
  if (log.completionMode === 'skipped' || log.completionMode === 'frozen') return false
  if (log.completionMode === 'two_minute' || log.completionMode === 'full') return true
  if (habit.targetType === 'boolean') return log.completed || log.value >= 1
  return log.value >= habit.targetValue
}

/**
 * An Identity Vote is any real completion: a full completion OR a 2-minute
 * gateway completion. Frozen/skipped records are not votes. Legacy logs
 * without a completionMode fall back to `completed`.
 */
export function isIdentityVote(log: HabitLog | undefined): boolean {
  if (!log) return false
  if (log.completionMode === 'full' || log.completionMode === 'two_minute') return true
  if (log.completionMode === 'frozen' || log.completionMode === 'skipped') return false
  return log.completed === true
}

/** Count identity votes for a single habit (optionally within a date range). */
export function getIdentityVoteCount(
  logs: HabitLog[],
  habitId: string,
  range?: { start?: string; end?: string },
): number {
  return logs.filter((l) => {
    if (l.habitId !== habitId || !isIdentityVote(l)) return false
    if (range?.start && l.date < range.start) return false
    if (range?.end && l.date > range.end) return false
    return true
  }).length
}

export interface IdentityVoteGroup {
  identityStatement: string
  habitIds: string[]
  votes: number
}

/** Group all identity votes by their habit's identity statement. */
export function getIdentityVotes(habits: Habit[], logs: HabitLog[]): IdentityVoteGroup[] {
  const habitById = new Map(habits.map((h) => [h.id, h]))
  const groups = new Map<string, IdentityVoteGroup>()
  for (const log of logs) {
    if (!isIdentityVote(log)) continue
    const habit = habitById.get(log.habitId)
    if (!habit) continue
    const statement = (habit.identityStatement || '').trim() || 'Undeclared identity'
    const group = groups.get(statement) ?? { identityStatement: statement, habitIds: [], votes: 0 }
    group.votes += 1
    if (!group.habitIds.includes(habit.id)) group.habitIds.push(habit.id)
    groups.set(statement, group)
  }
  return Array.from(groups.values()).sort((a, b) => b.votes - a.votes)
}

/**
 * Never Miss Twice detector.
 * Returns true when a daily/weekday habit was due and missed yesterday
 * (not completed, not frozen) and has not yet been completed today.
 * This is a *recovery slot* — an invitation to protect the streak, not a
 * hard failure.
 */
export function isRecoverySlot(
  habit: Habit,
  logs: HabitLog[],
  today: string = todayKey(),
): boolean {
  if (isWeeklyHabit(habit)) return false
  const yesterday = addDays(today, -1)
  if (!isHabitDueOnDate(habit, yesterday)) return false

  const yLog = getLogForDate(logs, habit.id, yesterday)
  const yFrozen = (habit.freezeDaysUsed || []).includes(yesterday)
  const yesterdayDone = isLogComplete(habit, yLog) || yFrozen
  if (yesterdayDone) return false

  // If today is not a due day there is no immediate recovery action.
  if (!isHabitDueOnDate(habit, today)) return false
  const tLog = getLogForDate(logs, habit.id, today)
  if (isLogComplete(habit, tLog)) return false
  return true
}

export function getRecoverySlots(
  habits: Habit[],
  logs: HabitLog[],
  today: string = todayKey(),
): Record<string, boolean> {
  const out: Record<string, boolean> = {}
  for (const h of habits) {
    if (h.archived || h.paused) continue
    if (isRecoverySlot(h, logs, today)) out[h.id] = true
  }
  return out
}

/**
 * The 1-based vote number for a habit on a given date: how many identity
 * votes (full + two-minute) have been cast for that habit up to and including
 * the date. Returns 0 when the date has no vote.
 */
export function getVoteNumber(
  logs: HabitLog[],
  habitId: string,
  date: string,
): number {
  const voteDates = logs
    .filter((l) => l.habitId === habitId && isIdentityVote(l) && l.date <= date)
    .map((l) => l.date)
    .sort()
  // Count distinct dates with a vote (one vote per day per habit).
  return new Set(voteDates).size
}

export function getValueForDate(logs: HabitLog[], habitId: string, date: string): number {
  const log = getLogForDate(logs, habitId, date)
  return log?.value ?? 0
}

function dateRange(start: string, end: string): string[] {
  const out: string[] = []
  let cur = start
  // guard
  let guard = 0
  while (cur <= end && guard < 5000) {
    out.push(cur)
    cur = addDays(cur, 1)
    guard++
  }
  return out
}

export function getScheduledDates(habit: Habit, start: string, end: string): string[] {
  if (isWeeklyHabit(habit)) return []
  return dateRange(start, end).filter((d) => isHabitDueOnDate(habit, d))
}

/**
 * For daily/weekdays habits: compute streak with grace (freeze) days per week.
 * Grace allows up to N missed due-days per ISO-ish week window (based on weekStartsOn=1 by default for calc)
 * to not break the streak. Frozen days count as "kept" but not as completions.
 */
export function computeDailyStreak(
  habit: Habit,
  logs: HabitLog[],
  today: string = todayKey(),
  weekStartsOn: 0 | 1 = 1,
): StreakStats {
  const created = habit.createdAt.slice(0, 10)
  const start = created <= today ? created : today
  const allDueDates = getScheduledDates(habit, start, today)

  const statusByDate = new Map<string, DayStatus>()
  for (const date of allDueDates) {
    const log = getLogForDate(logs, habit.id, date)
    const completed = isLogComplete(habit, log)
    statusByDate.set(date, {
      date,
      due: true,
      completed,
      value: log?.value ?? 0,
      frozen: false,
      missed: false,
    })
  }

  // Apply freezes: explicit freezeDaysUsed first, then auto-grace per week.
  const grace = Math.max(0, habit.graceDaysPerWeek ?? 0)
  const explicitFreezes = new Set((habit.freezeDaysUsed || []).filter((d) => statusByDate.has(d)))

  // Group due dates by week
  const weekMap = new Map<string, string[]>()
  for (const date of allDueDates) {
    const wk = getWeekDates(date, weekStartsOn)[0] // week start key
    const arr = weekMap.get(wk) ?? []
    arr.push(date)
    weekMap.set(wk, arr)
  }

  for (const [, dates] of weekMap) {
    let freezesUsed = 0
    // First pass: honor explicit freezes
    for (const date of dates) {
      const st = statusByDate.get(date)
      if (!st || st.completed) continue
      if (explicitFreezes.has(date) && freezesUsed < grace) {
        st.frozen = true
        freezesUsed++
      }
    }
    // Second pass: auto-apply remaining grace to missed days (most recent first within week)
    // but only for weeks that are not the future - we want to forgive past misses, not pre-forgive.
    for (let i = dates.length - 1; i >= 0; i--) {
      const date = dates[i]
      const st = statusByDate.get(date)
      if (!st || st.completed || st.frozen) continue
      // Don't auto-freeze today if it's not over? We allow it (grace is generous) but only if it's in the past.
      if (date >= today) continue
      if (freezesUsed < grace) {
        st.frozen = true
        freezesUsed++
      }
    }
  }

  // Mark misses
  for (const st of statusByDate.values()) {
    st.missed = st.due && !st.completed && !st.frozen
  }

  // Current streak: walk backwards from today (or yesterday if today not due/completed yet)
  let currentStreak = 0
  // Determine starting point: if today is due but not completed and not frozen, streak may still be alive from yesterday.
  const todayStatus = statusByDate.get(today)
  let cursor = today
  if (todayStatus && todayStatus.missed) {
    // today missed breaks streak (no grace left) -> 0
    cursor = today
  } else if (todayStatus && !todayStatus.completed && !todayStatus.frozen) {
    // today is pending (not done yet) - don't break streak, count from yesterday
    cursor = addDays(today, -1)
  } else if (isHabitDueOnDate(habit, today) && !todayStatus) {
    // today due but no status entry (shouldn't happen) - treat as not done
    // try from yesterday
    cursor = addDays(today, -1)
  } else if (!isHabitDueOnDate(habit, today)) {
    // today not due; start from most recent due day
    cursor = addDays(today, -1)
  }

  // Walk back counting consecutive completed/frozen due days
  let guard = 0
  let started = false
  let c = cursor
  // Find the most recent due day <= cursor
  while (guard < 5000) {
    guard++
    if (c < created) break
    const st = statusByDate.get(c)
    if (!st) {
      // not a due day; skip
      c = addDays(c, -1)
      continue
    }
    if (st.completed) {
      currentStreak++
      started = true
      c = addDays(c, -1)
      continue
    }
    if (st.frozen) {
      // frozen keeps streak alive but does not increment? Habit trackers vary.
      // We'll count it as keeping the streak alive but not adding to the number.
      started = true
      c = addDays(c, -1)
      continue
    }
    // missed
    if (!started && c === today) {
      // today is missed (and was due) -> streak 0
      currentStreak = 0
      break
    }
    break
  }

  // Best streak: scan forward
  let bestStreak = 0
  let run = 0
  for (const date of allDueDates) {
    const st = statusByDate.get(date)
    if (!st) continue
    if (st.completed) {
      run++
      if (run > bestStreak) bestStreak = run
    } else if (st.frozen) {
      // keeps run alive, no increment
    } else {
      // missed
      run = 0
    }
  }
  if (currentStreak > bestStreak) bestStreak = currentStreak

  const totalCompletions = allDueDates.filter((d) => statusByDate.get(d)?.completed).length
  const totalDueDays = allDueDates.length
  // Completion rate over last 30 due days
  const last30 = allDueDates.slice(-30)
  const last30Done = last30.filter((d) => statusByDate.get(d)?.completed).length
  const completionRate = last30.length === 0 ? 0 : Math.round((last30Done / last30.length) * 100)

  // last completed
  let lastCompletedDate: string | null = null
  for (let i = allDueDates.length - 1; i >= 0; i--) {
    if (statusByDate.get(allDueDates[i])?.completed) {
      lastCompletedDate = allDueDates[i]
      break
    }
  }

  return {
    currentStreak,
    bestStreak,
    completionRate,
    totalCompletions,
    identityVotes: getIdentityVoteCount(logs, habit.id),
    totalDueDays,
    lastCompletedDate,
  }
}

/**
 * For times_per_week habits: streak counts consecutive weeks (ending this week or last)
 * where the weekly target was met.
 */
export function computeWeeklyStreak(
  habit: Habit,
  logs: HabitLog[],
  today: string = todayKey(),
  weekStartsOn: 0 | 1 = 1,
): StreakStats {
  const freq = habit.frequency
  const target = freq.type === 'times_per_week' ? freq.count : 1
  const created = habit.createdAt.slice(0, 10)

  // Build week list from creation week to current week
  const firstWeekStart = getWeekDates(created, weekStartsOn)[0]
  const currentWeekStart = getWeekDates(today, weekStartsOn)[0]
  const weeks: string[][] = []
  let wk = firstWeekStart
  let guard = 0
  while (wk <= currentWeekStart && guard < 520) {
    weeks.push(getWeekDates(wk, weekStartsOn))
    wk = addDays(wk, 7)
    guard++
  }

  function weekSuccess(weekDates: string[]): { done: number; success: boolean } {
    // count completions within this week (only on/after creation and not vacation)
    let done = 0
    for (const d of weekDates) {
      if (d < created) continue
      if (isVacationDay(habit, d)) continue
      const log = getLogForDate(logs, habit.id, d)
      if (isLogComplete(habit, log)) done++
    }
    return { done, success: done >= target }
  }

  const weekResults = weeks.map((w) => ({ weekStart: w[0], ...weekSuccess(w) }))

  // Current streak: count back from current week. If current week not yet successful,
  // allow it to be "in progress" (don't break) but don't count it unless successful.
  let currentStreak = 0
  for (let i = weekResults.length - 1; i >= 0; i--) {
    const wr = weekResults[i]
    const isCurrentWeek = wr.weekStart === currentWeekStart
    if (wr.success) {
      currentStreak++
    } else if (isCurrentWeek) {
      // current week in progress, skip it
      continue
    } else {
      break
    }
  }

  // Best streak
  let bestStreak = 0
  let run = 0
  for (const wr of weekResults) {
    if (wr.success) {
      run++
      if (run > bestStreak) bestStreak = run
    } else {
      // don't break on current incomplete week when scanning? actually break on any non-success past week
      if (wr.weekStart === currentWeekStart && !wr.success) {
        // ignore current incomplete week
      } else {
        run = 0
      }
    }
  }
  if (currentStreak > bestStreak) bestStreak = currentStreak

  const totalCompletions = logs.filter((l) => l.habitId === habit.id && isLogComplete(habit, l)).length
  const totalDueWeeks = weekResults.filter((w) => w.weekStart < currentWeekStart || w.success).length
  const successfulWeeks = weekResults.filter((w) => w.success).length
  const completionRate = totalDueWeeks === 0 ? 0 : Math.round((successfulWeeks / totalDueWeeks) * 100)

  // last completed date
  const habitLogs = logs
    .filter((l) => l.habitId === habit.id && isLogComplete(habit, l))
    .sort((a, b) => b.date.localeCompare(a.date))

  return {
    currentStreak,
    bestStreak,
    completionRate,
    totalCompletions,
    identityVotes: getIdentityVoteCount(logs, habit.id),
    totalDueDays: totalDueWeeks, // semantic: weeks for weekly habits
    lastCompletedDate: habitLogs[0]?.date ?? null,
  }
}

export function computeStreak(
  habit: Habit,
  logs: HabitLog[],
  today: string = todayKey(),
  weekStartsOn: 0 | 1 = 1,
): StreakStats {
  if (isWeeklyHabit(habit)) return computeWeeklyStreak(habit, logs, today, weekStartsOn)
  return computeDailyStreak(habit, logs, today, weekStartsOn)
}

export function getDayStatus(
  habit: Habit,
  logs: HabitLog[],
  date: string,
): DayStatus {
  const due = isHabitDueOnDate(habit, date)
  const log = getLogForDate(logs, habit.id, date)
  const completed = isLogComplete(habit, log)
  const frozen = (habit.freezeDaysUsed || []).includes(date) && !completed
  return {
    date,
    due,
    completed,
    value: log?.value ?? 0,
    frozen,
    missed: due && !completed && !frozen && date < todayKey(),
  }
}

export function getTodayProgress(
  habits: Habit[],
  logs: HabitLog[],
  today: string = todayKey(),
): { done: number; total: number; percent: number } {
  const active = habits.filter((h) => !h.archived && !h.paused)
  let total = 0
  let done = 0
  for (const h of active) {
    if (isWeeklyHabit(h)) {
      // count weekly habits as "due today" in a soft way: show if not yet hit weekly target
      total++
      const freq = h.frequency
      const target = freq.type === 'times_per_week' ? freq.count : 1
      const weekDates = getWeekDates(today, 1)
      const doneThisWeek = weekDates.filter((d) => {
        const log = getLogForDate(logs, h.id, d)
        return isLogComplete(h, log)
      }).length
      if (doneThisWeek >= target) done++
    } else if (isHabitDueOnDate(h, today)) {
      total++
      const log = getLogForDate(logs, h.id, today)
      if (isLogComplete(h, log)) done++
    }
  }
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) }
}

export function getWeekCompletion(
  habit: Habit,
  logs: HabitLog[],
  today: string = todayKey(),
  weekStartsOn: 0 | 1 = 1,
): { date: string; completed: boolean; due: boolean; value: number }[] {
  const dates = getWeekDates(today, weekStartsOn)
  return dates.map((date) => {
    const log = getLogForDate(logs, habit.id, date)
    const completed = isLogComplete(habit, log)
    const due = isWeeklyHabit(habit) ? date <= today && date >= habit.createdAt.slice(0, 10) : isHabitDueOnDate(habit, date)
    return { date, completed, due, value: log?.value ?? 0 }
  })
}

export function sortHabitsForToday(habits: Habit[]): Habit[] {
  const blockOrder: Record<string, number> = { morning: 0, afternoon: 1, evening: 2, anytime: 3 }
  return [...habits].sort((a, b) => {
    if (a.paused !== b.paused) return a.paused ? 1 : -1
    const bo = (blockOrder[a.timeOfDay] ?? 9) - (blockOrder[b.timeOfDay] ?? 9)
    if (bo !== 0) return bo
    return a.order - b.order
  })
}

/**
 * Order habits so that a habit-stacking anchor (`afterHabitId`) always appears
 * before the habit that follows it. Cycle-safe and stable for unrelated
 * habits, preserving the input order.
 */
export function sortHabitsByStack(habits: Habit[]): Habit[] {
  const byId = new Map(habits.map((h) => [h.id, h]))
  const out: Habit[] = []
  const state = new Map<string, 'visiting' | 'done'>()

  const visit = (habit: Habit) => {
    if (state.get(habit.id) === 'done' || state.get(habit.id) === 'visiting') return
    state.set(habit.id, 'visiting')
    const anchor = habit.afterHabitId ? byId.get(habit.afterHabitId) : undefined
    if (anchor && anchor.id !== habit.id) visit(anchor)
    state.set(habit.id, 'done')
    out.push(habit)
  }

  for (const h of habits) visit(h)
  return out
}
