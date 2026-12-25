import { createContext, useContext } from 'react'
import type {
  DailyReflection,
  Habit,
  HabitCompletion,
  HabitRecordStatus,
  MonthlyReflection,
  PersonalMilestone,
  Task,
  UserProfile,
  WeeklyReflection,
} from '../domain/habits/types'
import type {
  CompanionEvent,
  CompanionEventDraft,
  CompanionInteraction,
  CompanionMemory,
  CompanionProfile,
  CompanionTutorialRecord,
} from '../domain/companion/types'
import type {
  CelebrationRecord,
  LevelHistoryEntry,
  ProgressionProfile,
  RewardTransaction,
  UserAchievement,
  UserQuest,
  UserUnlock,
  WorldLayout,
} from '../domain/progression/types'

export interface HabitDraft extends Omit<Habit, 'id' | 'createdAt' | 'updatedAt' | 'order'> {}
export interface TaskDraft extends Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'completedAt' | 'order'> {}
export interface ReflectionDraft extends Pick<DailyReflection, 'biggestWin' | 'improvement' | 'gratitude' | 'learning' | 'notes'> {}
export type WeeklyReflectionDraft = Omit<WeeklyReflection, 'id' | 'createdAt' | 'updatedAt'>
export type MonthlyReflectionDraft = Omit<MonthlyReflection, 'id' | 'createdAt' | 'updatedAt'>

export interface PreviewDataValue {
  ready: boolean
  error: string | null
  habits: Habit[]
  tasks: Task[]
  todayTasks: Task[]
  completions: HabitCompletion[]
  reflections: DailyReflection[]
  weeklyReflections: WeeklyReflection[]
  monthlyReflections: MonthlyReflection[]
  milestones: PersonalMilestone[]
  companionProfile: CompanionProfile
  companionMemories: CompanionMemory[]
  companionInteractions: CompanionInteraction[]
  companionEvents: CompanionEvent[]
  companionTutorials: CompanionTutorialRecord[]
  progressionProfile: ProgressionProfile
  rewardTransactions: RewardTransaction[]
  levelHistory: LevelHistoryEntry[]
  userUnlocks: UserUnlock[]
  userQuests: UserQuest[]
  worldLayout: WorldLayout
  userAchievements: UserAchievement[]
  celebrationHistory: CelebrationRecord[]
  profile: UserProfile | null
  todayKey: string
  completedHabits: number
  totalHabits: number
  completedTasks: number
  totalTasks: number
  toggleHabit: (id: string) => Promise<void>
  recordHabit: (id: string, status: HabitRecordStatus, actualValue?: number, notes?: string) => Promise<void>
  undoHabit: (id: string) => Promise<void>
  saveHabit: (draft: HabitDraft, id?: string) => Promise<string>
  archiveHabit: (id: string) => Promise<void>
  reorderHabit: (id: string, direction: -1 | 1) => Promise<void>
  saveTask: (draft: TaskDraft, id?: string) => Promise<string>
  toggleTask: (id: string) => Promise<void>
  deleteTask: (id: string) => Promise<void>
  reorderTask: (id: string, direction: -1 | 1) => Promise<void>
  saveProfile: (profile: Omit<UserProfile, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>
  saveReflection: (draft: ReflectionDraft, date: string) => Promise<void>
  saveWeeklyReflection: (draft: WeeklyReflectionDraft) => Promise<void>
  saveMonthlyReflection: (draft: MonthlyReflectionDraft) => Promise<void>
  deleteReflection: (type: 'daily' | 'weekly' | 'monthly', id: string) => Promise<void>
  updateCompanionProfile: (draft: Omit<CompanionProfile, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>
  resetCompanion: () => Promise<void>
  emitCompanionEvent: (draft: CompanionEventDraft) => Promise<void>
  dismissCompanionInteraction: (id: string) => Promise<void>
  deleteCompanionMemory: (id: string) => Promise<void>
  clearCompanionMemory: () => Promise<void>
  clearCompanionHistory: () => Promise<void>
  saveCompanionTutorial: (tutorialId: string, status: CompanionTutorialRecord['status']) => Promise<void>
  deleteCompanionTutorial: (tutorialId: string) => Promise<void>
  resetCompanionTutorials: () => Promise<void>
  setProgressionQuestsEnabled: (enabled: boolean) => Promise<void>
  activateProgressionQuest: (questId: string) => Promise<void>
  dismissProgressionQuest: (questId: string) => Promise<void>
  saveWorldLayout: (backgroundId: string, objects: WorldLayout['objects']) => Promise<void>
  setRewardEquipped: (rewardId: string, equipped: boolean) => Promise<void>
  dismissCelebration: (id: string) => Promise<void>
  refresh: () => Promise<void>
  setError: (message: string | null) => void
}

export const PreviewDataContext = createContext<PreviewDataValue | null>(null)

export function usePreviewData(): PreviewDataValue {
  const context = useContext(PreviewDataContext)
  if (!context) throw new Error('usePreviewData must be used inside a PreviewDataProvider')
  return context
}
