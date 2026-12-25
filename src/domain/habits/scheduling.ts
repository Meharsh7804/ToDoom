import type { Habit, HabitCompletion } from './types'

export type HabitDayState =
  | 'scheduled'
  | 'completed'
  | 'partially-completed'
  | 'missed'
  | 'skipped'
  | 'paused'
  | 'not-scheduled'

export function localDateKey(date: Date, timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function addCalendarDays(dateKey: string, offset: number): string {
  const [year, month, day] = dateKey.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day + offset, 12))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

function weekdayForDateKey(dateKey: string): number {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay()
}

function weekdaysForTarget(target: number): number[] {
  return Array.from({ length: Math.max(1, Math.min(7, target)) }, (_, index) =>
    Math.floor((index * 7) / Math.max(1, Math.min(7, target))),
  )
}

export function isHabitScheduledOn(
  habit: Habit,
  dateKey: string,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): boolean {
  const { schedule } = habit
  if (
    dateKey < schedule.startDate ||
    dateKey < localDateKey(new Date(habit.createdAt), timeZone) ||
    (schedule.endDate && dateKey > schedule.endDate) ||
    (habit.archivedOn && dateKey >= habit.archivedOn)
  ) {
    return false
  }
  if (isHabitPausedOn(habit, dateKey)) return false
  const weekday = weekdayForDateKey(dateKey)
  if (schedule.frequency === 'daily') return true
  if (schedule.frequency === 'weekdays') return weekday >= 1 && weekday <= 5
  const weekdays = schedule.weekdays.length ? schedule.weekdays : weekdaysForTarget(schedule.weeklyTarget)
  return weekdays.includes(weekday)
}

export function isHabitPausedOn(habit: Habit, dateKey: string): boolean {
  const matchingPeriod = habit.pausedPeriods.find(
    (period) => dateKey >= period.startDate && (!period.endDate || dateKey <= period.endDate),
  )
  if (matchingPeriod) return true
  return habit.status === 'paused' && habit.pausedPeriods.length === 0
}

export function getHabitDayState(
  habit: Habit,
  dateKey: string,
  todayKey: string,
  completion?: HabitCompletion,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): HabitDayState {
  if (completion?.status === 'skipped') return 'skipped'
  const completionDate = completion ? localDateKey(new Date(completion.completedAt), timeZone) : undefined
  const timely = completionDate !== undefined && completionDate <= dateKey
  if (completion?.status === 'completed' && timely) return 'completed'
  if (completion?.status === 'partial' && timely) return 'partially-completed'
  if (isHabitPausedOn(habit, dateKey)) return 'paused'
  if (!isHabitScheduledOn(habit, dateKey, timeZone)) return 'not-scheduled'
  return dateKey < todayKey ? 'missed' : 'scheduled'
}

export function calculateStreak(
  habit: Habit,
  completions: readonly HabitCompletion[],
  todayKey: string,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): number {
  const byDate = new Map(completions
    .filter((item) => item.habitId === habit.id &&
      (item.status === 'skipped' || localDateKey(new Date(item.completedAt), timeZone) <= item.scheduledDate))
    .map((item) => [item.scheduledDate, item]))
  let streak = 0
  let dateKey = todayKey
  const createdDate = localDateKey(new Date(habit.createdAt), timeZone)

  for (let days = 0; days < 3660 && dateKey >= habit.schedule.startDate && dateKey >= createdDate; days += 1) {
    if (habit.schedule.endDate && dateKey > habit.schedule.endDate) {
      dateKey = addCalendarDays(dateKey, -1)
      continue
    }
    const completion = byDate.get(dateKey)
    if (isHabitPausedOn(habit, dateKey) && !completion) {
      dateKey = addCalendarDays(dateKey, -1)
      continue
    }
    if (completion?.status === 'completed' || completion?.status === 'partial') {
      streak += 1
      dateKey = addCalendarDays(dateKey, -1)
      continue
    }
    if (isHabitScheduledOn(habit, dateKey, timeZone)) {
      const state = getHabitDayState(habit, dateKey, todayKey, completion, timeZone)
      if (state === 'completed' || state === 'partially-completed') streak += 1
      else if (dateKey !== todayKey || state === 'missed' || state === 'skipped') break
    }
    dateKey = addCalendarDays(dateKey, -1)
  }

  // Resolve the timezone to validate it early rather than silently relying on
  // the machine timezone when callers provide an invalid profile preference.
  new Intl.DateTimeFormat('en', { timeZone }).format(new Date(`${todayKey}T12:00:00Z`))
  return streak
}
