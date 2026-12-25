import type {
  DailyReflection,
  Habit,
  HabitCompletion,
  HabitCategory,
  MonthlyReflection,
  PersonalMilestone,
  Task,
  WeeklyReflection,
} from '../habits/types.ts'
import { addCalendarDays, calculateStreak, isHabitScheduledOn, isHabitPausedOn, localDateKey } from '../habits/scheduling.ts'

export type AnalyticsRange = 'today' | 'this-week' | 'last-7' | 'this-month' | 'last-30' | 'last-90' | 'custom'

export interface DateRange {
  start: string
  end: string
}

export interface HabitAdherence {
  habitId: string
  scheduled: number
  completed: number
  partial: number
  skipped: number
  missed: number
  late: number
  adherence: number
}

export interface LifeAreaSummary {
  area: string
  habits: number
  scheduled: number
  completed: number
  partial: number
  skipped: number
  adherence: number
  estimatedMinutes: number
}

export interface GrowthInsight {
  id: string
  kind: 'habit-trend' | 'life-area' | 'habit-pair' | 'habit-support'
  title: string
  description: string
  evidence: string
  period: DateRange
  suggestion?: string
}

export const LIFE_AREAS = [
  'Physical Health',
  'Mental Wellbeing',
  'Learning & Knowledge',
  'Career & Productivity',
  'Discipline & Consistency',
  'Relationships & Social Life',
  'Financial Discipline',
  'Creativity & Hobbies',
  'Personal Development',
] as const

const CATEGORY_AREA: Record<HabitCategory, string> = {
  Health: 'Physical Health',
  Wellbeing: 'Mental Wellbeing',
  Learning: 'Learning & Knowledge',
  Career: 'Career & Productivity',
  Discipline: 'Discipline & Consistency',
  Relationships: 'Relationships & Social Life',
  Finance: 'Financial Discipline',
  Creativity: 'Creativity & Hobbies',
  'Personal Development': 'Personal Development',
}

export function lifeAreaForCategory(category: HabitCategory): string {
  return CATEGORY_AREA[category]
}

function dateParts(dateKey: string) {
  const [year, month, day] = dateKey.split('-').map(Number)
  return { year, month, day }
}

export function compareDateKeys(left: string, right: string): number {
  return left.localeCompare(right)
}

export function startOfWeek(dateKey: string): string {
  const weekday = new Date(`${dateKey}T12:00:00Z`).getUTCDay()
  return addCalendarDays(dateKey, -((weekday + 6) % 7))
}

export function endOfMonth(dateKey: string): string {
  const { year, month } = dateParts(dateKey)
  const date = new Date(Date.UTC(year, month, 0, 12))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

export function getDateRange(
  range: AnalyticsRange,
  todayKey: string,
  custom: DateRange = { start: todayKey, end: todayKey },
): DateRange {
  let start: string
  let end = todayKey
  switch (range) {
    case 'today':
      start = todayKey
      break
    case 'this-week':
      start = startOfWeek(todayKey)
      break
    case 'last-7':
      start = addCalendarDays(todayKey, -6)
      break
    case 'this-month':
      start = `${todayKey.slice(0, 7)}-01`
      break
    case 'last-30':
      start = addCalendarDays(todayKey, -29)
      break
    case 'last-90':
      start = addCalendarDays(todayKey, -89)
      break
    case 'custom':
      start = custom.start
      end = custom.end > todayKey ? todayKey : custom.end
      break
  }
  if (start > end) start = end
  return { start, end }
}

export function enumerateDateKeys(range: DateRange): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(range.start) || !/^\d{4}-\d{2}-\d{2}$/.test(range.end) || range.start > range.end) {
    return []
  }
  const dates: string[] = []
  for (let date = range.start, count = 0; date <= range.end && count < 3660; date = addCalendarDays(date, 1), count += 1) {
    dates.push(date)
  }
  return dates
}

function isOnTime(completion: HabitCompletion | undefined, dateKey: string, timeZone: string): boolean {
  if (!completion || (completion.status !== 'completed' && completion.status !== 'partial')) return false
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(completion.completedAt))
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  const completedDate = `${value('year')}-${value('month')}-${value('day')}`
  return completedDate <= dateKey
}

export function calculateHabitAdherence(
  habits: readonly Habit[],
  completions: readonly HabitCompletion[],
  range: DateRange,
  todayKey: string,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): HabitAdherence[] {
  const dates = enumerateDateKeys({ start: range.start, end: range.end > todayKey ? todayKey : range.end })
  const byHabitAndDate = new Map(completions.map((record) => [`${record.habitId}:${record.scheduledDate}`, record]))
  return habits.map((habit) => {
    const stats: HabitAdherence = {
      habitId: habit.id, scheduled: 0, completed: 0, partial: 0, skipped: 0, missed: 0, late: 0, adherence: 0,
    }
    for (const date of dates) {
      if (!isHabitScheduledOn(habit, date, timeZone)) continue
      stats.scheduled += 1
      const record = byHabitAndDate.get(`${habit.id}:${date}`)
      if (record?.status === 'skipped') stats.skipped += 1
      else if (record?.status === 'partial') {
        if (isOnTime(record, date, timeZone)) stats.partial += 1
        else stats.late += 1
      } else if (record?.status === 'completed') {
        if (isOnTime(record, date, timeZone)) stats.completed += 1
        else stats.late += 1
      } else if (date < todayKey) stats.missed += 1
    }
    stats.adherence = stats.scheduled ? Math.round((stats.completed / stats.scheduled) * 100) : 0
    return stats
  })
}

export function calculateBestStreak(
  habit: Habit,
  completions: readonly HabitCompletion[],
  todayKey: string,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): number {
  const successful = new Set(completions
    .filter((item) => item.habitId === habit.id && isOnTime(item, item.scheduledDate, timeZone))
    .map((item) => item.scheduledDate))
  const end = todayKey
  const createdDate = localDateKey(new Date(habit.createdAt), timeZone)
  const start = habit.schedule.startDate > createdDate ? habit.schedule.startDate : createdDate
  let current = 0
  let best = 0
  for (const date of enumerateDateKeys({ start, end })) {
    if (isHabitPausedOn(habit, date)) continue
    if (!isHabitScheduledOn(habit, date, timeZone)) continue
    if (successful.has(date)) current += 1
    else {
      current = 0
      continue
    }
    best = Math.max(best, current)
  }
  return Math.max(best, calculateStreak(habit, completions, todayKey, timeZone))
}

function dateReachedStreak(
  habit: Habit,
  completions: readonly HabitCompletion[],
  todayKey: string,
  target: number,
  timeZone: string,
): HabitCompletion | undefined {
  const createdDate = localDateKey(new Date(habit.createdAt), timeZone)
  const start = habit.schedule.startDate > createdDate ? habit.schedule.startDate : createdDate
  const byDate = new Map(completions
    .filter((record) => record.habitId === habit.id)
    .map((record) => [record.scheduledDate, record]))
  let streak = 0
  for (const date of enumerateDateKeys({ start, end: todayKey })) {
    if (isHabitPausedOn(habit, date) || !isHabitScheduledOn(habit, date, timeZone)) continue
    const record = byDate.get(date)
    const success = isOnTime(record, date, timeZone)
    if (!success) {
      streak = 0
      continue
    }
    streak += 1
    if (streak === target) return record
  }
  return undefined
}

export function calculateTaskProgress(tasks: readonly Task[], range: DateRange): { planned: number; completed: number; rate: number } {
  const filtered = tasks.filter((task) => task.dueDate >= range.start && task.dueDate <= range.end)
  const completed = filtered.filter((task) => task.status === 'completed').length
  return { planned: filtered.length, completed, rate: filtered.length ? Math.round((completed / filtered.length) * 100) : 0 }
}

export function summarizeLifeAreas(
  habits: readonly Habit[],
  adherence: readonly HabitAdherence[],
): LifeAreaSummary[] {
  const byId = new Map(adherence.map((item) => [item.habitId, item]))
  const byArea = new Map<string, LifeAreaSummary>()
  for (const habit of habits) {
    const area = CATEGORY_AREA[habit.category]
    const existing = byArea.get(area) ?? { area, habits: 0, scheduled: 0, completed: 0, partial: 0, skipped: 0, adherence: 0, estimatedMinutes: 0 }
    const stats = byId.get(habit.id)
    existing.habits += habit.status === 'active' ? 1 : 0
    existing.scheduled += stats?.scheduled ?? 0
    existing.completed += stats?.completed ?? 0
    existing.partial += stats?.partial ?? 0
    existing.skipped += stats?.skipped ?? 0
    existing.estimatedMinutes += (stats?.completed ?? 0) * habit.expectedDuration
    byArea.set(area, existing)
  }
  return [...byArea.values()].map((area) => ({
    ...area,
    adherence: area.scheduled ? Math.round((area.completed / area.scheduled) * 100) : 0,
  }))
}

export function generateGrowthInsights(
  habits: readonly Habit[],
  completions: readonly HabitCompletion[],
  todayKey: string,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
  throughDate = todayKey,
): GrowthInsight[] {
  const currentRange = { start: addCalendarDays(throughDate, -6), end: throughDate }
  const previousRange = { start: addCalendarDays(throughDate, -13), end: addCalendarDays(throughDate, -7) }
  const currentStats = calculateHabitAdherence(habits, completions, currentRange, throughDate, timeZone)
  const previousStats = calculateHabitAdherence(habits, completions, previousRange, throughDate, timeZone)
  const currentById = new Map(currentStats.map((item) => [item.habitId, item]))
  const previousById = new Map(previousStats.map((item) => [item.habitId, item]))
  const insights: GrowthInsight[] = []

  for (const habit of habits.filter((item) => item.status === 'active')) {
    const current = currentById.get(habit.id)
    const previous = previousById.get(habit.id)
    if (!current || !previous || current.scheduled < 3 || previous.scheduled < 3) continue
    const delta = current.adherence - previous.adherence
    if (Math.abs(delta) < 20) continue
    const improving = delta > 0
    insights.push({
      id: `trend:${habit.id}:${throughDate}`,
      kind: 'habit-trend',
      title: `${habit.name} consistency ${improving ? 'improved' : 'eased'}`,
      description: `You kept ${current.completed} of ${current.scheduled} scheduled days this week, compared with ${previous.completed} of ${previous.scheduled} the week before.`,
      evidence: `${previous.adherence}% → ${current.adherence}%`,
      period: currentRange,
      suggestion: improving ? undefined : `Your minimum action is “${habit.minimumAction}”. You could lean on that on busier days.`,
    })
  }

  const thirtyDayRange = { start: addCalendarDays(throughDate, -29), end: throughDate }
  const thirtyDayStats = calculateHabitAdherence(habits, completions, thirtyDayRange, throughDate, timeZone)
  const areas = summarizeLifeAreas(habits, thirtyDayStats)
  const attended = [...areas].filter((area) => area.scheduled > 0).sort((a, b) => b.scheduled - a.scheduled)[0]
  if (attended && attended.scheduled >= 7) {
    insights.push({
      id: `area:${attended.area}:${throughDate}`,
      kind: 'life-area',
      title: `${attended.area} received the most scheduled attention`,
      description: `${attended.scheduled} planned habit occurrences were in this area over the last 30 days.`,
      evidence: `${attended.completed} completed · ${attended.adherence}% adherence`,
      period: thirtyDayRange,
    })
  }

  const habitById = new Map(habits.map((habit) => [habit.id, habit]))
  const dateSets = new Map<string, Set<string>>()
  for (const item of completions) {
    if (item.status !== 'completed' || item.scheduledDate < thirtyDayRange.start || item.scheduledDate > throughDate ||
      !isOnTime(item, item.scheduledDate, timeZone)) continue
    const set = dateSets.get(item.habitId) ?? new Set<string>()
    set.add(item.scheduledDate)
    dateSets.set(item.habitId, set)
  }
  const activeWithHistory = habits.filter((habit) => habit.status === 'active' && (dateSets.get(habit.id)?.size ?? 0) >= 5)
  for (let leftIndex = 0; leftIndex < activeWithHistory.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < activeWithHistory.length; rightIndex += 1) {
      const left = activeWithHistory[leftIndex]
      const right = activeWithHistory[rightIndex]
      const leftDates = dateSets.get(left.id) ?? new Set()
      const rightDates = dateSets.get(right.id) ?? new Set()
      const overlap = [...leftDates].filter((date) => rightDates.has(date)).length
      if (overlap < 4) continue
      insights.push({
        id: `pair:${left.id}:${right.id}:${throughDate}`,
        kind: 'habit-pair',
        title: `${left.name} and ${right.name} often share a day`,
        description: `Both habits were completed on ${overlap} of the same dates in the last 30 days. This is a pattern, not a cause-and-effect claim.`,
        evidence: `${overlap} shared dates`,
        period: thirtyDayRange,
      })
      if (insights.length >= 6) return insights
    }
  }

  const lowAdherence = thirtyDayStats.find((item) => item.scheduled >= 7 && item.adherence < 50)
  const habit = lowAdherence ? habitById.get(lowAdherence.habitId) : undefined
  if (lowAdherence && habit && insights.length < 6) {
    insights.push({
      id: `support:${habit.id}:${throughDate}`,
      kind: 'habit-support',
      title: `Make ${habit.name} easier to return to`,
      description: `${lowAdherence.completed} of ${lowAdherence.scheduled} scheduled occurrences were completed in the last 30 days.`,
      evidence: `${lowAdherence.adherence}% adherence`,
      period: thirtyDayRange,
      suggestion: `Try the smaller step: ${habit.minimumAction}.`,
    })
  }
  return insights.slice(0, 6)
}

export function detectMilestones(
  habits: readonly Habit[],
  completions: readonly HabitCompletion[],
  todayKey: string,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): PersonalMilestone[] {
  const completed = [...completions]
    .filter((record) => record.status === 'completed' && isOnTime(record, record.scheduledDate, timeZone))
    .sort((left, right) => left.scheduledDate.localeCompare(right.scheduledDate))
  const milestones: PersonalMilestone[] = []
  if (completed[0]) {
    milestones.push({
      id: 'first-completion',
      type: 'first-completion',
      title: 'First habit completed',
      description: 'You recorded your first completed habit.',
      achievedAt: completed[0].completedAt,
      relatedEntityId: completed[0].habitId,
    })
  }

  for (const threshold of [7, 30, 100]) {
    if (completed.length < threshold) continue
    const record = completed[threshold - 1]
    milestones.push({
      id: `completion-count:${threshold}`,
      type: 'completion-count',
      title: `${threshold} habits completed`,
      description: `You recorded ${threshold} successful habit completions.`,
      achievedAt: record.completedAt,
      metadata: { count: threshold },
    })
  }

  const best = habits
    .map((habit) => ({ habit, streak: calculateBestStreak(habit, completions, todayKey, timeZone) }))
    .filter((item) => item.streak >= 7)
    .sort((left, right) => right.streak - left.streak)[0]
  if (best) {
    const achievedRecord = dateReachedStreak(best.habit, completions, todayKey, 7, timeZone)
    if (achievedRecord) {
      milestones.push({
        id: `habit-streak:${best.habit.id}:7`,
        type: 'habit-streak',
        title: `A week of ${best.habit.name}`,
        description: `You reached at least seven scheduled habit days in a row.`,
        achievedAt: achievedRecord.completedAt,
        relatedEntityId: best.habit.id,
        metadata: { streak: best.streak },
      })
    }
  }
  return milestones
}

export function formatReviewWeek(todayKey: string): Pick<WeeklyReflection, 'periodStart' | 'periodEnd'> {
  const periodEnd = addCalendarDays(todayKey, -1)
  return { periodStart: addCalendarDays(periodEnd, -6), periodEnd }
}

export function formatReviewMonth(todayKey: string): Pick<MonthlyReflection, 'month'> {
  const previous = addCalendarDays(`${todayKey.slice(0, 7)}-01`, -1)
  return { month: previous.slice(0, 7) }
}

export function monthRange(month: string): DateRange {
  const [year, monthNumber] = month.split('-').map(Number)
  const start = `${year}-${String(monthNumber).padStart(2, '0')}-01`
  return { start, end: endOfMonth(start) }
}

export function dailyReflectionForDate(
  reflections: readonly DailyReflection[],
  date: string,
): DailyReflection | undefined {
  return reflections.find((reflection) => reflection.date === date)
}

export function weeklyReflectionForRange(
  reflections: readonly WeeklyReflection[],
  range: DateRange,
): WeeklyReflection | undefined {
  return reflections.find((reflection) => reflection.periodStart === range.start && reflection.periodEnd === range.end)
}

export function monthlyReflectionForMonth(
  reflections: readonly MonthlyReflection[],
  month: string,
): MonthlyReflection | undefined {
  return reflections.find((reflection) => reflection.month === month)
}
