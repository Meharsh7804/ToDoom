import {
  BookOpen,
  Droplet,
  Flame,
  Flower2,
  Footprints,
  MoonStar,
  PenLine,
  PersonStanding,
  Sunrise,
  Timer,
  Trophy,
  type LucideIcon,
} from 'lucide-react'

/* --------------------------------------------------------------------------
   Phase 0 sample data. Everything here is illustrative and lives only in
   memory for the current browser session (no backend, no persistence).
   -------------------------------------------------------------------------- */

export const USER = {
  name: 'Maya Anderson',
  firstName: 'Maya',
  tagline: 'Building a calmer, steadier life — one small step at a time.',
  level: 'Level 3',
  levelName: 'Growing roots',
  daysIn: 26,
} as const

export const HABIT_CATEGORIES = ['All', 'Health', 'Mind', 'Craft', 'Home'] as const
export type HabitCategoryFilter = (typeof HABIT_CATEGORIES)[number]
export type HabitCategory = Exclude<HabitCategoryFilter, 'All'>

export type TileTone = 'primary' | 'accent' | 'success' | 'info'

export interface Habit {
  id: string
  title: string
  description: string
  category: HabitCategory
  timeOfDay: 'Morning' | 'Midday' | 'Evening'
  duration: string
  streak: number
  completed: boolean
  icon: LucideIcon
  tone: TileTone
}

export const INITIAL_HABITS: Habit[] = [
  {
    id: 'morning-stretch',
    title: 'Morning stretch',
    description: 'Two slow minutes before the phone.',
    category: 'Health',
    timeOfDay: 'Morning',
    duration: '2 min',
    streak: 18,
    completed: true,
    icon: PersonStanding,
    tone: 'primary',
  },
  {
    id: 'drink-water',
    title: 'Glass of water',
    description: 'One full glass before coffee.',
    category: 'Health',
    timeOfDay: 'Morning',
    duration: '1 min',
    streak: 12,
    completed: true,
    icon: Droplet,
    tone: 'info',
  },
  {
    id: 'walk-after-lunch',
    title: 'Walk after lunch',
    description: 'A short loop around the block.',
    category: 'Health',
    timeOfDay: 'Midday',
    duration: '10 min',
    streak: 5,
    completed: true,
    icon: Footprints,
    tone: 'success',
  },
  {
    id: 'read-ten-pages',
    title: 'Read ten pages',
    description: 'A book, not a screen, before bed.',
    category: 'Mind',
    timeOfDay: 'Evening',
    duration: '15 min',
    streak: 9,
    completed: false,
    icon: BookOpen,
    tone: 'accent',
  },
  {
    id: 'one-line-journal',
    title: 'One-line journal',
    description: 'One honest sentence about today.',
    category: 'Mind',
    timeOfDay: 'Evening',
    duration: '3 min',
    streak: 6,
    completed: false,
    icon: PenLine,
    tone: 'accent',
  },
  {
    id: 'deep-work-block',
    title: 'Deep work block',
    description: 'One focused block with notifications off.',
    category: 'Craft',
    timeOfDay: 'Morning',
    duration: '45 min',
    streak: 4,
    completed: false,
    icon: Timer,
    tone: 'primary',
  },
]

export interface FocusTask {
  id: string
  title: string
  estimate: string
  tag: string
  completed: boolean
}

export const INITIAL_TASKS: FocusTask[] = [
  {
    id: 'plan-top-three',
    title: 'Plan tomorrow’s top three',
    estimate: '5 min',
    tag: 'Planning',
    completed: true,
  },
  {
    id: 'send-invoice',
    title: 'Send the invoice to Priya',
    estimate: '10 min',
    tag: 'Admin',
    completed: false,
  },
  {
    id: 'book-dentist',
    title: 'Book the dentist check-up',
    estimate: '5 min',
    tag: 'Life',
    completed: false,
  },
]

/* --------------------------------------------------------------------------
   Growth (sample analytics)
   -------------------------------------------------------------------------- */

export const GROWTH_STATS = {
  consistency: 86,
  previousConsistency: 77,
  streak: 12,
  habitsKept: 74,
  habitsPlanned: 86,
  periodLabel: 'last 30 days',
} as const

/** Consistency per day, ordered oldest → today. Values are percentages. */
export const CONSISTENCY_SERIES = {
  recent: [83, 67, 100, 83, 100, 67, 100],
  previous: [71, 86, 71, 100, 57, 86, 71],
} as const

export type ConsistencyRange = 'recent' | 'previous'

export function average(values: readonly number[]): number {
  if (values.length === 0) return 0
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
}

export interface GrowthInsight {
  id: string
  label: string
  value: string
  detail: string
  icon: LucideIcon
  tone: TileTone
}

export const GROWTH_INSIGHTS: GrowthInsight[] = [
  {
    id: 'best-window',
    label: 'Best window',
    value: 'Mornings',
    detail: '82% of morning habits kept this month — your strongest window.',
    icon: Sunrise,
    tone: 'primary',
  },
  {
    id: 'tender-spot',
    label: 'Tender spot',
    value: 'Evenings',
    detail: '58% kept. Try shrinking your reading habit to five pages.',
    icon: MoonStar,
    tone: 'accent',
  },
  {
    id: 'anchor-habit',
    label: 'Anchor habit',
    value: 'Morning stretch',
    detail: '18 days unbroken. This is the habit holding the others together.',
    icon: Flame,
    tone: 'success',
  },
]

export const NEXT_MILESTONE = {
  title: '21-day rhythm',
  current: 12,
  target: 21,
  daysToGo: 9,
  reward: 'Golden Hour',
  description:
    'Nine more days of showing up and you’ll unlock Golden Hour — a small ritual to mark the turning point.',
} as const

/* --------------------------------------------------------------------------
   Rewards (sample collection)
   -------------------------------------------------------------------------- */

export interface Reward {
  id: string
  title: string
  description: string
  requirement: string
  unlocked: boolean
  unlockedOn?: string
  progress?: { current: number; target: number }
  remainingLabel?: string
  icon: LucideIcon
  tone: TileTone
}

export const REWARDS: Reward[] = [
  {
    id: 'first-light',
    title: 'First Light',
    description: 'Five gentle mornings, all yours.',
    requirement: 'Complete your first 5 morning habits.',
    unlocked: true,
    unlockedOn: '12 Dec',
    icon: Sunrise,
    tone: 'primary',
  },
  {
    id: 'slow-sunday',
    title: 'Slow Sunday',
    description: 'A whole evening with nowhere to be.',
    requirement: 'Take 4 restorative evenings in a month.',
    unlocked: true,
    unlockedOn: '8 Dec',
    icon: Flower2,
    tone: 'accent',
  },
  {
    id: 'hydration-week',
    title: 'Hydration Week',
    description: 'Eight glasses, seven days running.',
    requirement: 'Drink 8 glasses of water for 7 days.',
    unlocked: true,
    unlockedOn: '1 Dec',
    icon: Droplet,
    tone: 'info',
  },
  {
    id: 'two-week-rhythm',
    title: 'Two-Week Rhythm',
    description: 'A fortnight of showing up for yourself.',
    requirement: 'Reach a 14-day habit streak.',
    unlocked: false,
    progress: { current: 12, target: 14 },
    remainingLabel: '2 days to go',
    icon: Flame,
    tone: 'accent',
  },
  {
    id: 'deep-work-hour',
    title: 'Deep Work Hour',
    description: 'A full hour of undistracted making.',
    requirement: 'Finish 10 focus blocks.',
    unlocked: false,
    progress: { current: 7, target: 10 },
    remainingLabel: '3 focus blocks to go',
    icon: Timer,
    tone: 'primary',
  },
  {
    id: 'golden-hour',
    title: 'Golden Hour',
    description: 'The 21-day rhythm — a true turning point.',
    requirement: 'Reach a 21-day habit streak.',
    unlocked: false,
    progress: { current: 12, target: 21 },
    remainingLabel: '9 days to go',
    icon: Trophy,
    tone: 'accent',
  },
]
