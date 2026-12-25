import { createContext, useContext } from 'react'
import type { FocusTask, Habit } from '../data/mock'

export interface PreviewDataValue {
  habits: Habit[]
  tasks: FocusTask[]
  completedHabits: number
  totalHabits: number
  completedTasks: number
  totalTasks: number
  toggleHabit: (id: string) => void
  toggleTask: (id: string) => void
}

export const PreviewDataContext = createContext<PreviewDataValue | null>(null)

export function usePreviewData(): PreviewDataValue {
  const context = useContext(PreviewDataContext)
  if (!context) throw new Error('usePreviewData must be used inside a PreviewDataProvider')
  return context
}
