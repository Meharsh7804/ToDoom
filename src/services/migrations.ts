import type { Habit, HabitLog, AppDataSnapshot, CompletionMode, UserSettings } from '../types'
import { CURRENT_SCHEMA_VERSION, DEFAULT_SETTINGS } from '../types'

/**
 * Schema migrations for ToDoom's local + Firestore data.
 *
 * Schema v3 added optional Atomic Habits fields; schema v4 adds persisted
 * appearance, circadian, and experience preferences. Older records retain
 * their data while receiving safe defaults for newly introduced fields.
 * Dashboard layout, card density, contrast, and default filter preferences
 * are additive and backfilled by `migrateSettings` without a version bump.
 */

function isThemeMode(value: unknown): value is UserSettings['theme'] {
  return value === 'light' || value === 'dark' || value === 'system'
}

function isCircadianPhase(value: unknown): value is UserSettings['circadianPhase'] {
  return value === 'dawn' || value === 'daylight' || value === 'golden' || value === 'night'
}

function isHabitQuickFilter(value: unknown): value is UserSettings['defaultHabitFilter'] {
  return value === 'all' || value === 'morning' || value === 'evening' || value === 'done' || value === 'pending'
}

export function migrateSettings(raw: Partial<UserSettings> | null | undefined): UserSettings {
  const settings = raw ?? {}
  const legacyCompact = typeof settings.compactHabitRows === 'boolean' ? settings.compactHabitRows : undefined
  const cardDensity = settings.cardDensity === 'compact' || settings.cardDensity === 'comfortable'
    ? settings.cardDensity
    : legacyCompact
      ? 'compact'
      : DEFAULT_SETTINGS.cardDensity
  return {
    ...DEFAULT_SETTINGS,
    ...settings,
    theme: isThemeMode(settings.theme) ? settings.theme : DEFAULT_SETTINGS.theme,
    themeContrast: settings.themeContrast === 'charcoal' || settings.themeContrast === 'deep'
      ? settings.themeContrast
      : DEFAULT_SETTINGS.themeContrast,
    accentColor: typeof settings.accentColor === 'string' ? settings.accentColor : DEFAULT_SETTINGS.accentColor,
    circadianMode: settings.circadianMode === 'locked' ? 'locked' : 'auto',
    circadianPhase: isCircadianPhase(settings.circadianPhase) ? settings.circadianPhase : DEFAULT_SETTINGS.circadianPhase,
    notificationsEnabled: typeof settings.notificationsEnabled === 'boolean'
      ? settings.notificationsEnabled
      : DEFAULT_SETTINGS.notificationsEnabled,
    dayStartHour: Number.isInteger(settings.dayStartHour) && settings.dayStartHour !== undefined
      && settings.dayStartHour >= 0 && settings.dayStartHour <= 23
      ? settings.dayStartHour
      : DEFAULT_SETTINGS.dayStartHour,
    weekStartsOn: settings.weekStartsOn === 0 ? 0 : 1,
    compactHabitRows: legacyCompact ?? cardDensity === 'compact',
    cardDensity,
    showHighlight: typeof settings.showHighlight === 'boolean'
      ? settings.showHighlight
      : DEFAULT_SETTINGS.showHighlight,
    showTodayMeasure: typeof settings.showTodayMeasure === 'boolean'
      ? settings.showTodayMeasure
      : DEFAULT_SETTINGS.showTodayMeasure,
    groupByTimeOfDay: typeof settings.groupByTimeOfDay === 'boolean'
      ? settings.groupByTimeOfDay
      : DEFAULT_SETTINGS.groupByTimeOfDay,
    defaultHabitFilter: isHabitQuickFilter(settings.defaultHabitFilter)
      ? settings.defaultHabitFilter
      : DEFAULT_SETTINGS.defaultHabitFilter,
    reduceMotion: typeof settings.reduceMotion === 'boolean' ? settings.reduceMotion : DEFAULT_SETTINGS.reduceMotion,
    audioFeedback: typeof settings.audioFeedback === 'boolean' ? settings.audioFeedback : DEFAULT_SETTINGS.audioFeedback,
    userName: typeof settings.userName === 'string' ? settings.userName : DEFAULT_SETTINGS.userName,
    onboardingComplete: typeof settings.onboardingComplete === 'boolean'
      ? settings.onboardingComplete
      : DEFAULT_SETTINGS.onboardingComplete,
    installBannerDismissed: typeof settings.installBannerDismissed === 'boolean'
      ? settings.installBannerDismissed
      : DEFAULT_SETTINGS.installBannerDismissed,
  }
}

export function migrateHabit(raw: Partial<Habit> | null | undefined): Habit {
  const h = (raw ?? {}) as Partial<Habit>
  return {
    id: h.id ?? `habit_${Math.random().toString(36).slice(2, 10)}`,
    name: h.name ?? 'Untitled habit',
    description: h.description ?? '',
    icon: h.icon ?? 'Star',
    color: h.color ?? '#7dd9a8',
    category: h.category ?? 'personal',
    frequency: h.frequency ?? { type: 'daily' },
    targetType: h.targetType ?? 'boolean',
    targetValue: typeof h.targetValue === 'number' && h.targetValue > 0 ? h.targetValue : 1,
    unit: h.unit,
    timeOfDay: h.timeOfDay ?? 'anytime',
    createdAt: h.createdAt ?? new Date(0).toISOString(),
    archived: h.archived ?? false,
    paused: h.paused ?? false,
    vacationStart: h.vacationStart ?? null,
    vacationEnd: h.vacationEnd ?? null,
    order: typeof h.order === 'number' ? h.order : 0,
    freezeDaysUsed: Array.isArray(h.freezeDaysUsed) ? h.freezeDaysUsed : [],
    graceDaysPerWeek: typeof h.graceDaysPerWeek === 'number' ? h.graceDaysPerWeek : 1,
    // Atomic Habits fields (purely additive)
    identityStatement: h.identityStatement,
    cueLocation: h.cueLocation,
    afterHabitId: h.afterHabitId,
    prepNote: h.prepNote,
    twoMinuteVersion: h.twoMinuteVersion,
    rewardCue: h.rewardCue,
    auditRating: h.auditRating === 'positive' || h.auditRating === 'neutral' || h.auditRating === 'negative'
      ? h.auditRating
      : undefined,
  }
}

/** Infer a completion mode for logs created before Phase 3. */
export function inferCompletionMode(log: Partial<HabitLog>): CompletionMode | undefined {
  if (
    log.completionMode === 'full' ||
    log.completionMode === 'two_minute' ||
    log.completionMode === 'frozen' ||
    log.completionMode === 'skipped'
  ) return log.completionMode
  if (log.completed === true) return 'full'
  // A partial numeric entry (e.g. 3/8 glasses) is not a completion vote.
  return undefined
}

export function migrateHabitLog(raw: Partial<HabitLog> | null | undefined): HabitLog {
  const l = (raw ?? {}) as Partial<HabitLog>
  const completionMode = inferCompletionMode(l)
  return {
    id: l.id ?? `log_${Math.random().toString(36).slice(2, 10)}`,
    habitId: l.habitId ?? '',
    date: l.date ?? '1970-01-01',
    value: typeof l.value === 'number' ? l.value : l.completed ? 1 : 0,
    completed: l.completed ?? false,
    note: l.note,
    createdAt: l.createdAt ?? new Date(0).toISOString(),
    updatedAt: l.updatedAt ?? l.createdAt ?? new Date(0).toISOString(),
    completionMode,
    microWin: l.microWin,
  }
}

export interface MigratedSnapshot extends AppDataSnapshot {
  schemaVersion: number
}

/** Migrate every collection in a snapshot/backup. Safe to run repeatedly. */
export function migrateSnapshot(input: Partial<AppDataSnapshot> | null | undefined): MigratedSnapshot {
  const s = (input ?? {}) as Partial<AppDataSnapshot>
  return {
    version: CURRENT_SCHEMA_VERSION,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: s.exportedAt ?? new Date().toISOString(),
    habits: Array.isArray(s.habits) ? s.habits.map(migrateHabit) : [],
    logs: Array.isArray(s.logs) ? s.logs.map(migrateHabitLog) : [],
    tasks: Array.isArray(s.tasks) ? s.tasks : [],
    focusSessions: Array.isArray(s.focusSessions) ? s.focusSessions : [],
    journal: Array.isArray(s.journal) ? s.journal : [],
    settings: migrateSettings(s.settings),
    highlights: Array.isArray(s.highlights) ? s.highlights : [],
    monthlyQuotes: Array.isArray(s.monthlyQuotes) ? s.monthlyQuotes : [],
  }
}

/**
 * Validate habit-stacking anchors: an `afterHabitId` must reference another
 * habit and must not create a cycle. Returns a cleaned id (or undefined).
 */
export function sanitizeAfterHabitId(
  habitId: string,
  afterHabitId: string | undefined,
  habits: Habit[],
): string | undefined {
  if (!afterHabitId || afterHabitId === habitId) return undefined
  const byId = new Map(habits.map((h) => [h.id, h]))
  if (!byId.has(afterHabitId)) return undefined

  // Walk the anchor chain; if we revisit the current habit, it's a cycle.
  let cursor: string | undefined = afterHabitId
  const seen = new Set<string>()
  while (cursor) {
    if (cursor === habitId) return undefined // cycle would point back to us
    if (seen.has(cursor)) return undefined // pre-existing cycle, refuse
    seen.add(cursor)
    cursor = byId.get(cursor)?.afterHabitId
  }
  return afterHabitId
}
