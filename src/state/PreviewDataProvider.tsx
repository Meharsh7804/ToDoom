import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { INITIAL_HABITS, INITIAL_TASKS, type FocusTask, type Habit } from '../data/mock'
import { PreviewDataContext, type PreviewDataValue } from './preview-data'

/**
 * Session-only state for Phase 0 demo interactions (ticking habits and micro-tasks).
 * Intentionally not persisted — this is UI state for the preview, not a backend.
 */
export function PreviewDataProvider({ children }: { children: ReactNode }) {
  const [habits, setHabits] = useState<Habit[]>(INITIAL_HABITS)
  const [tasks, setTasks] = useState<FocusTask[]>(INITIAL_TASKS)

  const toggleHabit = useCallback((id: string) => {
    setHabits((previous) =>
      previous.map((habit) => (habit.id === id ? { ...habit, completed: !habit.completed } : habit)),
    )
  }, [])

  const toggleTask = useCallback((id: string) => {
    setTasks((previous) =>
      previous.map((task) => (task.id === id ? { ...task, completed: !task.completed } : task)),
    )
  }, [])

  const value = useMemo<PreviewDataValue>(
    () => ({
      habits,
      tasks,
      completedHabits: habits.filter((habit) => habit.completed).length,
      totalHabits: habits.length,
      completedTasks: tasks.filter((task) => task.completed).length,
      totalTasks: tasks.length,
      toggleHabit,
      toggleTask,
    }),
    [habits, tasks, toggleHabit, toggleTask],
  )

  return <PreviewDataContext.Provider value={value}>{children}</PreviewDataContext.Provider>
}
