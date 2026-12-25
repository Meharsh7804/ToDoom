export const THEME_IDS = ['morning', 'afternoon', 'evening', 'night'] as const

export type ThemeId = (typeof THEME_IDS)[number]
export type ThemeMode = 'auto' | ThemeId

export const THEME_MODES: readonly ThemeMode[] = ['auto', ...THEME_IDS]

/** localStorage key shared with the inline boot script in index.html. */
export const THEME_STORAGE_KEY = 'todoom.theme-mode'

/** Local-time hours at which the automatic theme changes (24h clock). */
export const THEME_BOUNDARIES = [5, 12, 17, 20] as const

export interface ThemeMeta {
  label: string
  /** Local-time window, 24h */
  hours: string
  description: string
  /** Representative page background, used for <meta name="theme-color"> and docs */
  background: string
}

export const THEME_META: Record<ThemeId, ThemeMeta> = {
  morning: {
    label: 'Morning',
    hours: '05:00 – 11:59',
    description: 'Warm, optimistic, energetic',
    background: '#FFF9E9',
  },
  afternoon: {
    label: 'Afternoon',
    hours: '12:00 – 16:59',
    description: 'Clean, focused, refreshing',
    background: '#F7F8F5',
  },
  evening: {
    label: 'Evening',
    hours: '17:00 – 19:59',
    description: 'Dreamy, peaceful, reflective',
    background: '#F6F0FC',
  },
  night: {
    label: 'Night',
    hours: '20:00 – 04:59',
    description: 'Calm, intimate, low-distraction',
    background: '#191B2B',
  },
}

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEME_IDS as readonly string[]).includes(value)
}

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'auto' || isThemeId(value)
}

/** Validate an unknown stored value; anything invalid falls back to automatic mode. */
export function parseStoredMode(value: string | null | undefined): ThemeMode {
  return isThemeMode(value) ? value : 'auto'
}

/** Resolve the automatic theme from the local wall-clock hour. */
export function getAutoTheme(date: Date = new Date()): ThemeId {
  const hour = date.getHours()
  if (hour >= 5 && hour < 12) return 'morning'
  if (hour >= 12 && hour < 17) return 'afternoon'
  if (hour >= 17 && hour < 20) return 'evening'
  return 'night'
}

/** Resolve the effective theme for a mode at a given moment (local timezone). */
export function resolveTheme(mode: ThemeMode, date: Date = new Date()): ThemeId {
  return mode === 'auto' ? getAutoTheme(date) : mode
}

/**
 * Milliseconds until the next automatic theme boundary (05:00, 12:00, 17:00, 20:00
 * local time). Used to wake the provider exactly when the theme should change.
 */
export function msUntilNextThemeBoundary(date: Date = new Date()): number {
  const year = date.getFullYear()
  const month = date.getMonth()
  const day = date.getDate()
  for (const hour of THEME_BOUNDARIES) {
    const candidate = new Date(year, month, day, hour, 0, 0, 0)
    if (candidate.getTime() > date.getTime()) return candidate.getTime() - date.getTime()
  }
  const tomorrowMorning = new Date(year, month, day + 1, 5, 0, 0, 0)
  return tomorrowMorning.getTime() - date.getTime()
}

/** Time-aware greeting used on Home. */
export function getGreeting(date: Date = new Date()): string {
  const hour = date.getHours()
  if (hour >= 5 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 17) return 'Good afternoon'
  if (hour >= 17 && hour < 22) return 'Good evening'
  return 'Hello, night owl'
}

export function formatToday(date: Date = new Date()): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date)
}
