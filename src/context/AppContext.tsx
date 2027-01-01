import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react'
import type { User } from 'firebase/auth'
import type { Habit, HabitLog, Task, FocusSession, JournalEntry, UserSettings, AppDataSnapshot, CompletionMode } from '../types'
import { DEFAULT_SETTINGS } from '../types'
import { getStorage, loadLocalStore, saveLocalStore, makeSeedHabits, exportSnapshot, downloadJson, downloadCsv, parseImportFile } from '../services/storageService'
import type { LocalStore, StorageApi } from '../services/storageService'
import { sanitizeAfterHabitId } from '../services/migrations'
import { ensureAnonymousAuth, subscribeAuth, isFirebaseConfigured, linkGoogleAccount } from '../lib/firebase'
import { uid, todayKey } from '../utils/date'

interface AppContextValue {
  ready: boolean
  user: User | null
  isAnonymous: boolean
  firebaseConfigured: boolean
  storageMode: 'firebase' | 'local'
  habits: Habit[]
  logs: HabitLog[]
  tasks: Task[]
  focusSessions: FocusSession[]
  journal: JournalEntry[]
  settings: UserSettings
  // habit ops
  saveHabit: (habit: Habit) => Promise<void>
  deleteHabit: (id: string) => Promise<void>
  toggleHabitCompletion: (habit: Habit, date: string) => Promise<void>
  completeHabitWithMode: (habit: Habit, date: string, mode: 'full' | 'two_minute', microWin?: string) => Promise<void>
  freezeHabitDay: (habit: Habit, date: string) => Promise<void>
  undoHabitCheckIn: (habit: Habit, date: string) => Promise<void>
  setHabitValue: (habit: Habit, date: string, value: number) => Promise<void>
  // task ops
  saveTask: (task: Task) => Promise<void>
  deleteTask: (id: string) => Promise<void>
  toggleTask: (task: Task) => Promise<void>
  // focus
  saveFocusSession: (session: FocusSession) => Promise<void>
  // journal
  saveJournal: (entry: JournalEntry) => Promise<void>
  getJournalForDate: (date: string) => JournalEntry | undefined
  // settings
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>
  // data
  exportJson: () => void
  exportCsv: () => void
  importBackup: (file: File) => Promise<{ ok: boolean; error?: string }>
  resetDemoData: () => Promise<void>
  seedIfEmpty: () => Promise<void>
  linkGoogle: () => Promise<{ ok: boolean; error?: string }>
  // ui
  activeDate: string
  setActiveDate: (d: string) => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [habits, setHabits] = useState<Habit[]>([])
  const [logs, setLogs] = useState<HabitLog[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([])
  const [journal, setJournal] = useState<JournalEntry[]>([])
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS)
  const [activeDate, setActiveDate] = useState<string>(todayKey())
  const storageRef = useRef<StorageApi>(getStorage(null))
  const firebaseConfigured = isFirebaseConfigured()

  // Init auth + load data
  useEffect(() => {
    let mounted = true
    async function init() {
      if (firebaseConfigured) {
        const u = await ensureAnonymousAuth()
        if (!mounted) return
        setUser(u)
        storageRef.current = getStorage(u?.uid ?? null)
        // subscribe to future auth changes (e.g. link to google)
        subscribeAuth((next) => {
          if (!mounted) return
          setUser(next)
          storageRef.current = getStorage(next?.uid ?? null)
        })
      } else {
        storageRef.current = getStorage(null)
      }

      try {
        const data = await storageRef.current.loadAll()
        if (!mounted) return
        setHabits(data.habits)
        setLogs(data.logs)
        setTasks(data.tasks)
        setFocusSessions(data.focusSessions)
        setJournal(data.journal)
        setSettings({ ...DEFAULT_SETTINGS, ...data.settings })
      } catch (err) {
        console.error('[app] failed to load data, falling back to local', err)
        const local = loadLocalStore()
        if (!mounted) return
        storageRef.current = getStorage(null)
        setHabits(local.habits)
        setLogs(local.logs)
        setTasks(local.tasks)
        setFocusSessions(local.focusSessions)
        setJournal(local.journal)
        setSettings({ ...DEFAULT_SETTINGS, ...local.settings })
      } finally {
        if (mounted) setReady(true)
      }
    }
    init()
    return () => { mounted = false }
  }, [firebaseConfigured])

  // Apply theme
  useEffect(() => {
    const root = document.documentElement
    const apply = (mode: 'dark' | 'light') => {
      root.classList.toggle('dark', mode === 'dark')
      root.classList.toggle('light', mode === 'light')
      root.style.colorScheme = mode
      const meta = document.querySelector('meta[name="theme-color"]')
      if (meta) meta.setAttribute('content', mode === 'dark' ? '#0f1412' : '#f7f8f6')
    }
    if (settings.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)')
      apply(mq.matches ? 'dark' : 'light')
      const handler = (e: MediaQueryListEvent) => apply(e.matches ? 'dark' : 'light')
      mq.addEventListener('change', handler)
      return () => mq.removeEventListener('change', handler)
    }
    apply(settings.theme)
  }, [settings.theme])

  // Keep local cache in sync for local mode / quick reload
  useEffect(() => {
    if (!ready) return
    if (storageRef.current.mode === 'local') {
      const store: LocalStore = {
        habits, logs, tasks, focusSessions, journal, settings,
        meta: { createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      }
      saveLocalStore(store)
    }
  }, [habits, logs, tasks, focusSessions, journal, settings, ready])

  const persist = useCallback(async (fn: (api: StorageApi) => Promise<void>) => {
    await fn(storageRef.current)
  }, [])

  const saveHabit = useCallback(async (habit: Habit) => {
    const safeHabit = {
      ...habit,
      afterHabitId: sanitizeAfterHabitId(habit.id, habit.afterHabitId, habits),
    }
    setHabits((prev) => {
      const i = prev.findIndex((h) => h.id === safeHabit.id)
      if (i >= 0) { const next = [...prev]; next[i] = safeHabit; return next }
      return [...prev, safeHabit]
    })
    await persist((api) => api.saveHabit(safeHabit))
  }, [habits, persist])

  const deleteHabit = useCallback(async (id: string) => {
    setHabits((prev) => prev.filter((h) => h.id !== id))
    setLogs((prev) => prev.filter((l) => l.habitId !== id))
    await persist((api) => api.deleteHabit(id))
  }, [persist])

  const completeHabitWithMode = useCallback(async (
    habit: Habit,
    date: string,
    mode: 'full' | 'two_minute',
    microWin?: string,
  ) => {
    const now = new Date().toISOString()
    const existing = logs.find((log) => log.habitId === habit.id && log.date === date)
    const updated: HabitLog = {
      ...(existing ?? {
        id: uid('log'),
        habitId: habit.id,
        date,
        createdAt: now,
      }),
      value: mode === 'full' ? habit.targetValue : 1,
      completed: true,
      completionMode: mode,
      microWin: microWin?.trim() || existing?.microWin,
      updatedAt: now,
    }
    setLogs((prev) => existing
      ? prev.map((log) => log.id === existing.id ? updated : log)
      : [...prev, updated])
    await persist((api) => api.saveLog(updated))
  }, [logs, persist])

  const freezeHabitDay = useCallback(async (habit: Habit, date: string) => {
    const now = new Date().toISOString()
    const updatedHabit = {
      ...habit,
      freezeDaysUsed: habit.freezeDaysUsed.includes(date)
        ? habit.freezeDaysUsed
        : [...habit.freezeDaysUsed, date],
    }
    setHabits((prev) => prev.map((item) => item.id === habit.id ? updatedHabit : item))
    const existing = logs.find((log) => log.habitId === habit.id && log.date === date)
    const frozenLog: HabitLog = {
      ...(existing ?? {
        id: uid('log'),
        habitId: habit.id,
        date,
        createdAt: now,
      }),
      value: 0,
      completed: false,
      completionMode: 'frozen',
      updatedAt: now,
    }
    setLogs((prev) => existing
      ? prev.map((log) => log.id === existing.id ? frozenLog : log)
      : [...prev, frozenLog])
    await Promise.all([
      persist((api) => api.saveHabit(updatedHabit)),
      persist((api) => api.saveLog(frozenLog)),
    ])
  }, [habits, logs, persist])

  const undoHabitCheckIn = useCallback(async (habit: Habit, date: string) => {
    const existing = logs.find((log) => log.habitId === habit.id && log.date === date)
    if (existing) {
      setLogs((prev) => prev.filter((log) => log.id !== existing.id))
      await persist((api) => api.deleteLog(existing.id))
    }
    if (habit.freezeDaysUsed.includes(date)) {
      const updatedHabit = {
        ...habit,
        freezeDaysUsed: habit.freezeDaysUsed.filter((freezeDate) => freezeDate !== date),
      }
      setHabits((prev) => prev.map((item) => item.id === habit.id ? updatedHabit : item))
      await persist((api) => api.saveHabit(updatedHabit))
    }
  }, [habits, logs, persist])

  const toggleHabitCompletion = useCallback(async (habit: Habit, date: string) => {
    const existing = logs.find((log) => log.habitId === habit.id && log.date === date)
    if (existing && existing.completed) {
      await undoHabitCheckIn(habit, date)
      return
    }
    await completeHabitWithMode(habit, date, 'full')
  }, [completeHabitWithMode, logs, undoHabitCheckIn])

  const setHabitValue = useCallback(async (habit: Habit, date: string, value: number) => {
    const now = new Date().toISOString()
    const clamped = Math.max(0, value)
    const completed = habit.targetType === 'boolean' ? clamped >= 1 : clamped >= habit.targetValue
    setLogs((prev) => {
      const existing = prev.find((l) => l.habitId === habit.id && l.date === date)
      const next: HabitLog = existing
        ? { ...existing, value: clamped, completed, completionMode: completed ? 'full' : undefined, updatedAt: now }
        : { id: uid('log'), habitId: habit.id, date, value: clamped, completed, completionMode: completed ? 'full' : undefined, createdAt: now, updatedAt: now }
      void persist((api) => api.saveLog(next))
      return existing ? prev.map((l) => (l.id === existing.id ? next : l)) : [...prev, next]
    })
  }, [persist])

  const saveTask = useCallback(async (task: Task) => {
    setTasks((prev) => {
      const i = prev.findIndex((t) => t.id === task.id)
      if (i >= 0) { const next = [...prev]; next[i] = task; return next }
      return [...prev, task]
    })
    await persist((api) => api.saveTask(task))
  }, [persist])

  const deleteTask = useCallback(async (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id))
    await persist((api) => api.deleteTask(id))
  }, [persist])

  const toggleTask = useCallback(async (task: Task) => {
    const updated: Task = { ...task, completed: !task.completed, updatedAt: new Date().toISOString() }
    await saveTask(updated)
  }, [saveTask])

  const saveFocusSession = useCallback(async (session: FocusSession) => {
    setFocusSessions((prev) => {
      const i = prev.findIndex((s) => s.id === session.id)
      if (i >= 0) { const next = [...prev]; next[i] = session; return next }
      return [...prev, session]
    })
    await persist((api) => api.saveFocusSession(session))
  }, [persist])

  const saveJournal = useCallback(async (entry: JournalEntry) => {
    setJournal((prev) => {
      const i = prev.findIndex((j) => j.id === entry.id)
      if (i >= 0) { const next = [...prev]; next[i] = entry; return next }
      return [...prev, entry]
    })
    await persist((api) => api.saveJournal(entry))
  }, [persist])

  const getJournalForDate = useCallback(
    (date: string) => journal.find((entry) => entry.date === date && entry.scope !== 'monthly'),
    [journal],
  )

  const updateSettings = useCallback(async (patch: Partial<UserSettings>) => {
    const next = { ...settings, ...patch }
    setSettings(next)
    await persist((api) => api.saveSettings(next))
  }, [settings, persist])

  const exportJson = useCallback(() => {
    const snapshot = exportSnapshot({ habits, logs, tasks, focusSessions, journal, settings, meta: { createdAt: '', updatedAt: '' } })
    downloadJson(snapshot)
  }, [habits, logs, tasks, focusSessions, journal, settings])

  const exportCsvFn = useCallback(() => {
    downloadCsv({ habits, logs, tasks, focusSessions, journal, settings, meta: { createdAt: '', updatedAt: '' } })
  }, [habits, logs, tasks, focusSessions, journal, settings])

  const importBackup = useCallback(async (file: File): Promise<{ ok: boolean; error?: string }> => {
    try {
      const text = await file.text()
      const snapshot = parseImportFile(text)
      await persist((api) => api.replaceAll(snapshot))
      setHabits(snapshot.habits)
      setLogs(snapshot.logs)
      setTasks(snapshot.tasks)
      setFocusSessions(snapshot.focusSessions)
      setJournal(snapshot.journal)
      setSettings({ ...DEFAULT_SETTINGS, ...snapshot.settings })
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Import failed' }
    }
  }, [persist])

  const resetDemoData = useCallback(async () => {
    const snapshot: AppDataSnapshot = {
      version: 1,
      exportedAt: new Date().toISOString(),
      habits: makeSeedHabits(),
      logs: [],
      tasks: [],
      focusSessions: [],
      journal: [],
      settings: { ...DEFAULT_SETTINGS, ...settings, onboardingComplete: true },
    }
    await persist((api) => api.replaceAll(snapshot))
    setHabits(snapshot.habits)
    setLogs(snapshot.logs)
    setTasks(snapshot.tasks)
    setFocusSessions(snapshot.focusSessions)
    setJournal(snapshot.journal)
    setSettings(snapshot.settings)
  }, [persist, settings])

  const seedIfEmpty = useCallback(async () => {
    if (habits.length > 0) {
      await updateSettings({ onboardingComplete: true })
      return
    }
    await resetDemoData()
  }, [habits.length, resetDemoData, updateSettings])

  const linkGoogle = useCallback(async () => {
    const res = await linkGoogleAccount()
    if (res.ok && res.user) setUser(res.user)
    return { ok: res.ok, error: res.error }
  }, [])

  const value = useMemo<AppContextValue>(() => ({
    ready,
    user,
    isAnonymous: user?.isAnonymous ?? true,
    firebaseConfigured,
    storageMode: storageRef.current.mode,
    habits,
    logs,
    tasks,
    focusSessions,
    journal,
    settings,
    saveHabit,
    deleteHabit,
    toggleHabitCompletion,
    completeHabitWithMode,
    freezeHabitDay,
    undoHabitCheckIn,
    setHabitValue,
    saveTask,
    deleteTask,
    toggleTask,
    saveFocusSession,
    saveJournal,
    getJournalForDate,
    updateSettings,
    exportJson,
    exportCsv: exportCsvFn,
    importBackup,
    resetDemoData,
    seedIfEmpty,
    linkGoogle,
    activeDate,
    setActiveDate,
  }), [ready, user, firebaseConfigured, habits, logs, tasks, focusSessions, journal, settings, saveHabit, deleteHabit, toggleHabitCompletion, completeHabitWithMode, freezeHabitDay, undoHabitCheckIn, setHabitValue, saveTask, deleteTask, toggleTask, saveFocusSession, saveJournal, getJournalForDate, updateSettings, exportJson, exportCsvFn, importBackup, resetDemoData, seedIfEmpty, linkGoogle, activeDate])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
