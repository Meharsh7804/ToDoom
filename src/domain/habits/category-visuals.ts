import {
  BookOpen,
  Briefcase,
  Dumbbell,
  Flower2,
  Palette,
  Sparkles,
  Target,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { HabitCategory } from './types'

/**
 * Icon and soft tone for each habit category.
 * Shared by habit cards and the habit library so both surfaces stay in sync.
 */
export const HABIT_CATEGORY_ICONS: Record<HabitCategory, LucideIcon> = {
  Health: Dumbbell,
  Wellbeing: Flower2,
  Learning: BookOpen,
  Career: Briefcase,
  Discipline: Sparkles,
  Relationships: Users,
  Finance: Wallet,
  Creativity: Palette,
  'Personal Development': Target,
}

export type HabitCategoryTone = 'primary' | 'accent' | 'success' | 'info'

export const HABIT_CATEGORY_TONES: Record<HabitCategory, HabitCategoryTone> = {
  Health: 'success',
  Wellbeing: 'accent',
  Learning: 'info',
  Career: 'primary',
  Discipline: 'primary',
  Relationships: 'accent',
  Finance: 'success',
  Creativity: 'info',
  'Personal Development': 'primary',
}
