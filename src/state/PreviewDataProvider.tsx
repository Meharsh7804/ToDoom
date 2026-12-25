import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  deleteRecord,
  loadLocalData,
  saveRecord,
  saveRecords,
} from '../persistence/database'
import { isHabitScheduledOn, localDateKey } from '../domain/habits/scheduling'
import { detectMilestones } from '../domain/analytics/analytics'
import type {
  DailyReflection,
  Habit,
  HabitCompletion,
  MonthlyReflection,
  PersonalMilestone,
  Task,
  UserProfile,
  WeeklyReflection,
} from '../domain/habits/types'
import type {
  MonthlyReflectionDraft,
  PreviewDataValue,
  ReflectionDraft,
  WeeklyReflectionDraft,
} from './preview-data'
import { PreviewDataContext } from './preview-data'

const nowIso = () => new Date().toISOString()

export function PreviewDataProvider({ children }: { children: ReactNode }) {
  const [habits, setHabits] = useState<Habit[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [completions, setCompletions] = useState<HabitCompletion[]>([])
  const [reflections, setReflections] = useState<DailyReflection[]>([])
  const [weeklyReflections, setWeeklyReflections] = useState<WeeklyReflection[]>([])
  const [monthlyReflections, setMonthlyReflections] = useState<MonthlyReflection[]>([])
  const [milestones, setMilestones] = useState<PersonalMilestone[]>([])
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setErrorState] = useState<string | null>(null)
  const [clock, setClock] = useState(() => new Date())

  useEffect(() => {
    const updateClock = () => setClock(new Date())
    const interval = window.setInterval(updateClock, 60_000)
    window.addEventListener('focus', updateClock)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', updateClock)
    }
  }, [])

  const synchronizeMilestones = useCallback(async (
    currentHabits: Habit[],
    currentCompletions: HabitCompletion[],
    currentMilestones: PersonalMilestone[],
    timeZone?: string,
  ) => {
    const candidates = detectMilestones(
      currentHabits,
      currentCompletions,
      localDateKey(new Date(), timeZone),
      timeZone,
    )
    const knownIds = new Set(currentMilestones.map((item) => item.id))
    const candidateIds = new Set(candidates.map((item) => item.id))
    const additions = candidates.filter((item) => !knownIds.has(item.id))
    const stale = currentMilestones.filter((item) => !candidateIds.has(item.id))
    if (additions.length) await saveRecords('milestones', additions)
    await Promise.all(stale.map((item) => deleteRecord('milestones', item.id)))
    const staleIds = new Set(stale.map((item) => item.id))
    const merged = [...currentMilestones.filter((item) => !staleIds.has(item.id)), ...additions]
    return merged
  }, [])

  const applySnapshot = useCallback(async (data: Awaited<ReturnType<typeof loadLocalData>>) => {
    const storedMilestones = await synchronizeMilestones(
      data.habits,
      data.completions,
      data.milestones ?? [],
      data.profile?.timezone,
    )
    setHabits(data.habits)
    setTasks(data.tasks)
    setCompletions(data.completions)
    setReflections(data.reflections)
    setWeeklyReflections(data.weeklyReflections ?? [])
    setMonthlyReflections(data.monthlyReflections ?? [])
    setMilestones(storedMilestones)
    setProfile(data.profile)
  }, [synchronizeMilestones])

  const refresh = useCallback(async () => {
    await applySnapshot(await loadLocalData())
  }, [applySnapshot])

  useEffect(() => {
    let active = true
    loadLocalData()
      .then(async (data) => {
        const storedMilestones = await synchronizeMilestones(
          data.habits,
          data.completions,
          data.milestones ?? [],
          data.profile?.timezone,
        )
        if (!active) return
        setHabits(data.habits)
        setTasks(data.tasks)
        setCompletions(data.completions)
        setReflections(data.reflections)
        setWeeklyReflections(data.weeklyReflections ?? [])
        setMonthlyReflections(data.monthlyReflections ?? [])
        setMilestones(storedMilestones)
        setProfile(data.profile)
      })
      .catch((cause: unknown) => {
        if (active) setErrorState(cause instanceof Error ? cause.message : 'Could not load your local data.')
      })
      .finally(() => {
        if (active) setReady(true)
      })
    return () => {
      active = false
    }
  }, [synchronizeMilestones])

  const todayKey = localDateKey(clock, profile?.timezone)
  const saveProfile = useCallback<PreviewDataValue['saveProfile']>(async (values) => {
    const current = await loadLocalData()
    const timestamp = nowIso()
    const next: UserProfile = {
      ...values,
      id: 'local',
      createdAt: current.profile?.createdAt ?? timestamp,
      updatedAt: timestamp,
    }
    await saveRecord('profile', next)
    setProfile(next)
    setErrorState(null)
  }, [])

  const saveReflection = useCallback<PreviewDataValue['saveReflection']>(async (draft: ReflectionDraft, date) => {
    const existing = reflections.find((item) => item.date === date)
    const next: DailyReflection = {
      ...draft,
      id: existing?.id ?? date,
      date,
      createdAt: existing?.createdAt ?? nowIso(),
      updatedAt: nowIso(),
    }
    await saveRecord('reflections', next)
    setReflections((previous) => existing ? previous.map((item) => item.id === existing.id ? next : item) : [...previous, next])
    setErrorState(null)
  }, [reflections])

  const saveWeeklyReflection = useCallback<PreviewDataValue['saveWeeklyReflection']>(async (draft: WeeklyReflectionDraft) => {
    const existing = weeklyReflections.find((item) => item.periodStart === draft.periodStart && item.periodEnd === draft.periodEnd)
    const timestamp = nowIso()
    const next: WeeklyReflection = {
      ...draft,
      id: existing?.id ?? draft.periodStart,
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
    }
    await saveRecord('weeklyReflections', next)
    setWeeklyReflections((previous) => existing
      ? previous.map((item) => item.id === existing.id ? next : item)
      : [...previous, next])
    setErrorState(null)
  }, [weeklyReflections])

  const saveMonthlyReflection = useCallback<PreviewDataValue['saveMonthlyReflection']>(async (draft: MonthlyReflectionDraft) => {
    const existing = monthlyReflections.find((item) => item.month === draft.month)
    const timestamp = nowIso()
    const next: MonthlyReflection = {
      ...draft,
      id: existing?.id ?? draft.month,
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
    }
    await saveRecord('monthlyReflections', next)
    setMonthlyReflections((previous) => existing
      ? previous.map((item) => item.id === existing.id ? next : item)
      : [...previous, next])
    setErrorState(null)
  }, [monthlyReflections])

  const deleteReflection = useCallback<PreviewDataValue['deleteReflection']>(async (type, id) => {
    const store = type === 'daily' ? 'reflections' : type === 'weekly' ? 'weeklyReflections' : 'monthlyReflections'
    await deleteRecord(store, id)
    if (type === 'daily') setReflections((previous) => previous.filter((item) => item.id !== id))
    if (type === 'weekly') setWeeklyReflections((previous) => previous.filter((item) => item.id !== id))
    if (type === 'monthly') setMonthlyReflections((previous) => previous.filter((item) => item.id !== id))
    setErrorState(null)
  }, [])

  const saveHabit = useCallback<PreviewDataValue['saveHabit']>(async (draft, id) => {
    const existing = habits.find((habit) => habit.id === id)
    const timestamp = nowIso()
    const next: Habit = {
      ...draft,
      id: existing?.id ?? crypto.randomUUID(),
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
      order: existing?.order ?? habits.length,
    }
    await saveRecord('habits', next)
    setHabits((previous) => existing ? previous.map((habit) => habit.id === next.id ? next : habit) : [...previous, next])
    const updatedHabits = existing
      ? habits.map((habit) => habit.id === next.id ? next : habit)
      : [...habits, next]
    const updatedMilestones = await synchronizeMilestones(updatedHabits, completions, milestones, profile?.timezone)
    setMilestones(updatedMilestones)
    setErrorState(null)
    return next.id
  }, [habits, completions, milestones, profile?.timezone, synchronizeMilestones])

  const archiveHabit = useCallback<PreviewDataValue['archiveHabit']>(async (id) => {
    const habit = habits.find((item) => item.id === id)
    if (!habit) return
    const archived = { ...habit, status: 'archived' as const, archivedOn: todayKey, updatedAt: nowIso() }
    await saveRecord('habits', archived)
    setHabits((previous) => previous.map((item) => item.id === id ? archived : item))
    setErrorState(null)
  }, [habits, todayKey])

  const recordHabit = useCallback<PreviewDataValue['recordHabit']>(async (id, status, actualValue, notes = '') => {
    const existing = completions.find((item) => item.habitId === id && item.scheduledDate === todayKey)
    const next: HabitCompletion = {
      id: existing?.id ?? `${id}:${todayKey}`,
      habitId: id,
      scheduledDate: todayKey,
      status,
      actualValue,
      unit: habits.find((habit) => habit.id === id)?.unit,
      notes,
      completedAt: nowIso(),
    }
    await saveRecord('completions', next)
    const updatedCompletions = existing
      ? completions.map((item) => item.id === existing.id ? next : item)
      : [...completions, next]
    setCompletions(updatedCompletions)
    const updatedMilestones = await synchronizeMilestones(habits, updatedCompletions, milestones, profile?.timezone)
    setMilestones(updatedMilestones)
    setErrorState(null)
  }, [completions, habits, milestones, profile?.timezone, synchronizeMilestones, todayKey])

  const undoHabit = useCallback<PreviewDataValue['undoHabit']>(async (id) => {
    const record = completions.find((item) => item.habitId === id && item.scheduledDate === todayKey)
    if (!record) return
    await deleteRecord('completions', record.id)
    const updatedCompletions = completions.filter((item) => item.id !== record.id)
    setCompletions(updatedCompletions)
    const updatedMilestones = await synchronizeMilestones(habits, updatedCompletions, milestones, profile?.timezone)
    setMilestones(updatedMilestones)
    setErrorState(null)
  }, [completions, habits, milestones, profile?.timezone, synchronizeMilestones, todayKey])

  const toggleHabit = useCallback<PreviewDataValue['toggleHabit']>(async (id) => {
    const record = completions.find((item) => item.habitId === id && item.scheduledDate === todayKey)
    if (record?.status === 'completed' || record?.status === 'partial') await undoHabit(id)
    else await recordHabit(id, 'completed')
  }, [completions, recordHabit, todayKey, undoHabit])

  const reorderHabit = useCallback<PreviewDataValue['reorderHabit']>(async (id, direction) => {
    const index = habits.findIndex((habit) => habit.id === id)
    const nextIndex = index + direction
    if (index < 0 || nextIndex < 0 || nextIndex >= habits.length) return
    const reordered = [...habits]
    ;[reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]]
    const updated = reordered.map((habit, order) => ({ ...habit, order, updatedAt: nowIso() }))
    await saveRecords('habits', updated)
    setHabits(updated)
    setErrorState(null)
  }, [habits])

  const saveTask = useCallback<PreviewDataValue['saveTask']>(async (draft, id) => {
    const existing = tasks.find((task) => task.id === id)
    const timestamp = nowIso()
    const next: Task = {
      ...draft,
      id: existing?.id ?? crypto.randomUUID(),
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
      completedAt: draft.status === 'completed' ? existing?.completedAt ?? timestamp : undefined,
      order: existing?.order ?? tasks.length,
    }
    await saveRecord('tasks', next)
    setTasks((previous) => existing ? previous.map((task) => task.id === next.id ? next : task) : [...previous, next])
    setErrorState(null)
    return next.id
  }, [tasks])

  const toggleTask = useCallback<PreviewDataValue['toggleTask']>(async (id) => {
    const task = tasks.find((item) => item.id === id)
    if (!task) return
    const completed = task.status !== 'completed'
    const updated = { ...task, status: completed ? 'completed' as const : 'active' as const, completedAt: completed ? nowIso() : undefined, updatedAt: nowIso() }
    await saveRecord('tasks', updated)
    setTasks((previous) => previous.map((item) => item.id === id ? updated : item))
    setErrorState(null)
  }, [tasks])

  const deleteTask = useCallback<PreviewDataValue['deleteTask']>(async (id) => {
    await deleteRecord('tasks', id)
    setTasks((previous) => previous.filter((task) => task.id !== id))
    setErrorState(null)
  }, [])

  const reorderTask = useCallback<PreviewDataValue['reorderTask']>(async (id, direction) => {
    const index = tasks.findIndex((task) => task.id === id)
    const nextIndex = index + direction
    if (index < 0 || nextIndex < 0 || nextIndex >= tasks.length) return
    const reordered = [...tasks]
    ;[reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]]
    const updated = reordered.map((task, order) => ({ ...task, order, updatedAt: nowIso() }))
    await saveRecords('tasks', updated)
    setTasks(updated)
    setErrorState(null)
  }, [tasks])

  const scheduledHabits = habits.filter((habit) => isHabitScheduledOn(habit, todayKey, profile?.timezone))
  const todaysTasks = tasks.filter((task) => task.dueDate === todayKey)
  const value = useMemo<PreviewDataValue>(
    () => ({
      ready,
      error,
      habits,
      tasks,
      todayTasks: todaysTasks,
      completions,
      reflections,
      weeklyReflections,
      monthlyReflections,
      milestones,
      profile,
      todayKey,
      completedHabits: scheduledHabits.filter((habit) =>
        completions.some((item) => item.habitId === habit.id && item.scheduledDate === todayKey && item.status === 'completed'),
      ).length,
      totalHabits: scheduledHabits.length,
      completedTasks: todaysTasks.filter((task) => task.status === 'completed').length,
      totalTasks: todaysTasks.length,
      toggleHabit,
      recordHabit,
      undoHabit,
      saveHabit,
      archiveHabit,
      reorderHabit,
      saveTask,
      toggleTask,
      deleteTask,
      reorderTask,
      saveProfile,
      saveReflection,
      saveWeeklyReflection,
      saveMonthlyReflection,
      deleteReflection,
      refresh,
      setError: setErrorState,
    }),
    [
      ready, error, habits, tasks, todaysTasks, completions, reflections, weeklyReflections, monthlyReflections,
      milestones, profile, todayKey, scheduledHabits,
      toggleHabit, recordHabit, undoHabit, saveHabit, archiveHabit, reorderHabit,
      saveTask, toggleTask, deleteTask, reorderTask, saveProfile, saveReflection, saveWeeklyReflection,
      saveMonthlyReflection, deleteReflection, refresh,
    ],
  )

  return <PreviewDataContext.Provider value={value}>{children}</PreviewDataContext.Provider>
}
