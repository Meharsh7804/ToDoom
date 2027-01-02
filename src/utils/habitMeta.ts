import {
  BookOpen,
  Brain,
  Briefcase,
  Clock3,
  Dumbbell,
  Heart,
  Leaf,
  Sun,
  Sunrise,
  Sunset,
  type LucideIcon,
} from 'lucide-react'
import type { Habit, HabitCategory, HabitQuickFilter, TimeOfDay } from '../types'

export interface CategoryMeta {
  id: HabitCategory
  label: string
  Icon: LucideIcon
  /** Tint used for card surfaces, badges, and category icons. */
  color: string
  /** Lucide icon key assigned to a habit by default for this category. */
  defaultIcon: string
}

export const HABIT_CATEGORIES: CategoryMeta[] = [
  { id: 'health', label: 'Health', Icon: Heart, color: '#D77A7A', defaultIcon: 'Heart' },
  { id: 'fitness', label: 'Fitness', Icon: Dumbbell, color: '#D99A5B', defaultIcon: 'Dumbbell' },
  { id: 'mindfulness', label: 'Mindfulness', Icon: Brain, color: '#A38BC9', defaultIcon: 'Brain' },
  { id: 'study', label: 'Study', Icon: BookOpen, color: '#6F9BC4', defaultIcon: 'BookOpen' },
  { id: 'work', label: 'Work', Icon: Briefcase, color: '#6FA89A', defaultIcon: 'Briefcase' },
  { id: 'personal', label: 'Personal', Icon: Leaf, color: '#8FAE7E', defaultIcon: 'Leaf' },
]

export const CATEGORY_META: Record<HabitCategory, CategoryMeta> = HABIT_CATEGORIES.reduce(
  (acc, meta) => {
    acc[meta.id] = meta
    return acc
  },
  {} as Record<HabitCategory, CategoryMeta>,
)

export interface TimeOfDayMeta {
  id: TimeOfDay
  label: string
  Icon: LucideIcon
}

export const TIME_OF_DAY_META: Record<TimeOfDay, TimeOfDayMeta> = {
  morning: { id: 'morning', label: 'Morning', Icon: Sunrise },
  afternoon: { id: 'afternoon', label: 'Afternoon', Icon: Sun },
  evening: { id: 'evening', label: 'Evening', Icon: Sunset },
  anytime: { id: 'anytime', label: 'Anytime', Icon: Clock3 },
}

export const TIME_OF_DAY_ORDER: TimeOfDay[] = ['morning', 'afternoon', 'evening', 'anytime']

export const QUICK_FILTERS: Array<{ id: HabitQuickFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'morning', label: 'Morning' },
  { id: 'evening', label: 'Evening' },
  { id: 'done', label: 'Done' },
  { id: 'pending', label: 'Pending' },
]

export function scheduleLabel(habit: Habit): string {
  const freq = habit.frequency
  if (freq.type === 'weekdays') {
    return freq.days.length === 5 && [1, 2, 3, 4, 5].every((day) => freq.days.includes(day))
      ? 'Weekdays'
      : `${freq.days.length} days / week`
  }
  if (freq.type === 'times_per_week') return `${freq.count}× / week`
  return 'Daily'
}
