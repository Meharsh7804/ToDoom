import type {
  CompanionEvent,
  CompanionInteraction,
  CompanionMemory,
  CompanionProfile,
  CompanionTutorialRecord,
} from '../companion/types'
import type {
  CelebrationRecord,
  LevelHistoryEntry,
  ProgressionEventReceipt,
  ProgressionProfile,
  RewardTransaction,
  UserAchievement,
  UserQuest,
  UserUnlock,
  WorldLayout,
} from '../progression/types'

export const HABIT_CATEGORIES = [
  'Health',
  'Wellbeing',
  'Learning',
  'Career',
  'Discipline',
  'Relationships',
  'Finance',
  'Creativity',
  'Personal Development',
] as const

export type HabitCategory = (typeof HABIT_CATEGORIES)[number]
export type HabitStatus = 'active' | 'paused' | 'archived'
export type TrackingType = 'binary' | 'numeric' | 'duration'
export type HabitRecordStatus = 'completed' | 'partial' | 'skipped'
export type HabitTiming = 'Morning' | 'Afternoon' | 'Evening' | 'Night' | 'Custom'

export interface HabitSchedule {
  frequency: 'daily' | 'weekdays' | 'custom'
  weekdays: number[]
  weeklyTarget: number
  startDate: string
  endDate?: string
}

export interface Habit {
  id: string
  name: string
  description: string
  category: HabitCategory
  identityGoal: string
  trigger: string
  stacking: string
  minimumAction: string
  targetAction: string
  starterAction: string
  expectedDuration: number
  trackingType: TrackingType
  targetValue?: number
  unit?: string
  schedule: HabitSchedule
  preferredTime: HabitTiming
  customTime?: string
  reminder: { enabled: boolean; time?: string }
  status: HabitStatus
  pausedPeriods: { startDate: string; endDate?: string }[]
  archivedOn?: string
  createdAt: string
  updatedAt: string
  order: number
}

export interface HabitCompletion {
  id: string
  habitId: string
  scheduledDate: string
  status: HabitRecordStatus
  actualValue?: number
  unit?: string
  notes: string
  completedAt: string
}

export type TaskPriority = 'low' | 'normal' | 'high' | 'critical'

export interface Task {
  id: string
  title: string
  description: string
  priority: TaskPriority
  category: string
  dueDate: string
  scheduledTime?: string
  estimatedDuration?: number
  notes: string
  status: 'active' | 'completed'
  createdAt: string
  updatedAt: string
  completedAt?: string
  order: number
}

export interface UserProfile {
  id: 'local'
  displayName: string
  avatarInitials?: string
  preferredLanguage?: string
  timezone: string
  lifeAreas: string[]
  goals: string[]
  wakeTime?: string
  sleepTime?: string
  workoutTime?: string
  availableMinutes?: number
  dailyCommitment?: number
  onboardingCompletedAt?: string
  createdAt: string
  updatedAt: string
}

export interface DailyReflection {
  id: string
  date: string
  biggestWin: string
  improvement: string
  gratitude: string
  learning?: string
  notes?: string
  createdAt: string
  updatedAt?: string
}

export interface WeeklyReflection {
  id: string
  periodStart: string
  periodEnd: string
  biggestWin: string
  challenges: string
  lessons: string
  nextWeekFocus: string
  createdAt: string
  updatedAt: string
}

export interface MonthlyReflection {
  id: string
  month: string
  achievements: string
  challenges: string
  lessons: string
  nextMonthFocus: string
  createdAt: string
  updatedAt: string
}

export interface PersonalMilestone {
  id: string
  type: 'first-completion' | 'completion-count' | 'habit-streak'
  title: string
  description: string
  achievedAt: string
  relatedEntityId?: string
  metadata?: Record<string, string | number>
}

export interface LocalDataSnapshot {
  version: 1 | 2 | 3 | 4
  exportedAt: string
  profile: UserProfile | null
  habits: Habit[]
  completions: HabitCompletion[]
  tasks: Task[]
  reflections: DailyReflection[]
  weeklyReflections?: WeeklyReflection[]
  monthlyReflections?: MonthlyReflection[]
  milestones?: PersonalMilestone[]
  companionProfile?: CompanionProfile | null
  companionMemories?: CompanionMemory[]
  companionInteractions?: CompanionInteraction[]
  companionEvents?: CompanionEvent[]
  companionTutorials?: CompanionTutorialRecord[]
  progressionProfile?: ProgressionProfile | null
  rewardTransactions?: RewardTransaction[]
  progressionReceipts?: ProgressionEventReceipt[]
  levelHistory?: LevelHistoryEntry[]
  userUnlocks?: UserUnlock[]
  userQuests?: UserQuest[]
  worldLayout?: WorldLayout | null
  userAchievements?: UserAchievement[]
  celebrationHistory?: CelebrationRecord[]
}
