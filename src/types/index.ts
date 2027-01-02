export type HabitCategory = 'health' | 'study' | 'mindfulness' | 'fitness' | 'personal' | 'work'
export type HabitFrequency =
  | { type: 'daily' }
  | { type: 'weekdays'; days: number[] } // 0=Sun ... 6=Sat
  | { type: 'times_per_week'; count: number }
export type HabitTargetType = 'boolean' | 'count' | 'duration'
export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'anytime'

// Atomic Habits Phase 3 types
export type CompletionMode = 'full' | 'two_minute' | 'frozen' | 'skipped'
export type AuditRating = 'positive' | 'neutral' | 'negative'

export interface Habit {
  id: string
  name: string
  description?: string
  icon: string // lucide icon name key
  color: string // hex accent
  category: HabitCategory
  frequency: HabitFrequency
  targetType: HabitTargetType
  targetValue: number // 1 for boolean, count, or minutes for duration
  unit?: string // e.g. "glasses", "pages", "mins"
  timeOfDay: TimeOfDay
  createdAt: string // ISO
  archived: boolean
  paused: boolean
  vacationStart?: string | null // YYYY-MM-DD
  vacationEnd?: string | null
  order: number
  freezeDaysUsed: string[] // YYYY-MM-DD dates where freeze was applied
  graceDaysPerWeek: number // 0-2, default 1
  // Atomic Habits Phase 3 fields (all optional for backwards compatibility)
  identityStatement?: string // e.g. "I am someone who ships daily"
  cueLocation?: string // e.g. "At my desk after morning chai"
  afterHabitId?: string // habit-stacking anchor
  prepNote?: string // 5-second environment setup cue
  twoMinuteVersion?: string // low-energy gateway target
  rewardCue?: string // temptation-bundling note
  auditRating?: AuditRating // habit scorecard tag (+ / = / -)
}

export interface HabitLog {
  id: string
  habitId: string
  date: string // YYYY-MM-DD (local)
  value: number // 1 for boolean, count, or minutes
  completed: boolean
  note?: string
  createdAt: string
  updatedAt: string
  // Atomic Habits Phase 3 fields
  completionMode?: CompletionMode // how the habit was completed
  microWin?: string // optional 1-line note that can promote into Today's Highlight
}

// Per-date Highlight of the Day and per-month Quote of the Month
export interface HighlightEntry {
  date: string // YYYY-MM-DD
  text: string
  sourceMicroWin?: string // log id the highlight was pinned from
  updatedAt: string
}

export interface MonthlyQuote {
  month: string // YYYY-MM
  text: string
  sourceHighlightDate?: string // date the quote was pinned from
  updatedAt: string
}

export type TaskPriority = 'low' | 'medium' | 'high'

export interface Subtask {
  id: string
  title: string
  done: boolean
}

export interface Task {
  id: string
  title: string
  description?: string
  date: string // YYYY-MM-DD
  dueTime?: string // HH:mm
  priority: TaskPriority
  subtasks: Subtask[]
  completed: boolean
  pinned: boolean
  deferredFrom?: string | null
  createdAt: string
  updatedAt: string
}

export interface FocusSession {
  id: string
  habitId?: string | null
  startedAt: string
  endedAt: string
  plannedMinutes: number
  actualMinutes: number
  kind: 'pomodoro' | 'custom' | 'stopwatch'
  completed: boolean
  label?: string
}

export type Mood = 'great' | 'good' | 'okay' | 'low' | 'rough'
export type Energy = 'high' | 'medium' | 'low'

export type JournalScope = 'daily' | 'monthly'
export type JournalPaperStyle = 'blank' | 'dots' | 'ruled'
export type JournalFontFamily = 'sans' | 'serif' | 'mono'

export interface JournalImageReference {
  storage: 'indexeddb' | 'firebase'
  id?: string
  path?: string
}

interface JournalCanvasElementBase {
  id: string
  x: number
  y: number
  width: number
  height: number
  rotation: number
  zIndex: number
  stickyTint?: 'none' | 'yellow' | 'blue' | 'rose'
  sourceHighlightDate?: string
}

export interface JournalTextElement extends JournalCanvasElementBase {
  type: 'text'
  text: string
  fontFamily: JournalFontFamily
  fontSize: number
  color: string
}

export interface JournalImageElement extends JournalCanvasElementBase {
  type: 'image'
  image: JournalImageReference
  alt: string
  caption?: string
}

export type JournalCanvasElement = JournalTextElement | JournalImageElement

export interface JournalCanvasDocument {
  version: 1
  paper: JournalPaperStyle
  elements: JournalCanvasElement[]
}

export interface JournalEntry {
  id: string
  date: string // YYYY-MM-DD
  scope?: JournalScope
  periodKey?: string // YYYY-MM-DD for daily, YYYY-MM for monthly
  canvas?: JournalCanvasDocument
  mood?: Mood
  energy?: Energy
  morningIntent?: string
  eveningReflection?: string
  gratitude?: string
  freeform?: string
  createdAt: string
  updatedAt: string
}

export type ThemeMode = 'dark' | 'light' | 'system'
export type CircadianPhase = 'dawn' | 'daylight' | 'golden' | 'night'
export type CardDensity = 'comfortable' | 'compact'
export type ThemeContrast = 'deep' | 'charcoal'
export type HabitQuickFilter = 'all' | 'morning' | 'evening' | 'done' | 'pending'

export interface UserSettings {
  theme: ThemeMode
  themeContrast: ThemeContrast
  accentColor: string
  circadianMode: 'auto' | 'locked'
  circadianPhase: CircadianPhase
  notificationsEnabled: boolean
  reminderTime: string // HH:mm default daily reminder
  quietHoursStart: string // HH:mm
  quietHoursEnd: string // HH:mm
  dayStartHour: number
  weekStartsOn: 0 | 1 // 0=Sun, 1=Mon
  showCompletedHabits: boolean
  compactHabitRows: boolean
  cardDensity: CardDensity
  showHighlight: boolean
  showTodayMeasure: boolean
  groupByTimeOfDay: boolean
  defaultHabitFilter: HabitQuickFilter
  reduceMotion: boolean
  audioFeedback: boolean
  userName: string
  onboardingComplete: boolean
  installBannerDismissed: boolean
}

export interface UserProfile {
  uid: string
  isAnonymous: boolean
  displayName?: string
  email?: string
  photoURL?: string
  createdAt: string
  provider: 'anonymous' | 'google'
}

export interface AppDataSnapshot {
  version: number
  exportedAt: string
  habits: Habit[]
  logs: HabitLog[]
  tasks: Task[]
  focusSessions: FocusSession[]
  journal: JournalEntry[]
  settings: UserSettings
  highlights?: HighlightEntry[]
  monthlyQuotes?: MonthlyQuote[]
}

export const CURRENT_SCHEMA_VERSION = 4

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'dark',
  themeContrast: 'deep',
  accentColor: '#D4A359',
  circadianMode: 'auto',
  circadianPhase: 'golden',
  notificationsEnabled: false,
  reminderTime: '08:00',
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
  dayStartHour: 0,
  weekStartsOn: 1,
  showCompletedHabits: true,
  compactHabitRows: false,
  cardDensity: 'comfortable',
  showHighlight: true,
  showTodayMeasure: true,
  groupByTimeOfDay: true,
  defaultHabitFilter: 'all',
  reduceMotion: false,
  audioFeedback: false,
  userName: '',
  onboardingComplete: false,
  installBannerDismissed: false,
}
