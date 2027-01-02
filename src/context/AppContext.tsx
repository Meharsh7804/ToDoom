import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react'
import type { User } from 'firebase/auth'
import type { Habit, HabitLog, Task, FocusSession, JournalEntry, UserSettings, AppDataSnapshot, CompletionMode } from '../types'
import { DEFAULT_SETTINGS } from '../types'
import { getStorage, loadLocalStore, saveLocalStore, clearLocalStore, makeSeedHabits, exportSnapshot, downloadJson, downloadCsv, parseImportFile } from '../services/storageService'
import type { LocalStore, StorageApi } from '../services/storageService'
import { migrateSettings, sanitizeAfterHabitId } from '../services/migrations'
import { ensureAnonymousAuth, subscribeAuth, isFirebaseConfigured, linkGoogleAccount, signOutGoogleAccount } from '../lib/firebase'
import { clearAllReflections, replaceAllReflections } from '../services/reflectionService'
import { markReminderFired, shouldFireReminder, showLocalNotification } from '../services/notificationService'
import { clearLocalJournalImages } from '../services/journalCanvasService'
import { setDayStartHour, uid, todayKey } from '../utils/date'

const LOCAL_GUEST_MODE_KEY = 'todoom.localGuestMode'
const LOCAL_ANONYMOUS_USER_ID_KEY = 'todoom.localAnonymousUserId'
const LOCAL_USER_CACHE_KEY_PREFIX = 'todoom.local.user.'

function localUserCacheKey(userId: string): string {
  return `${LOCAL_USER_CACHE_KEY_PREFIX}${userId}`
}

function mergeById<T extends { id: string }>(local: T[], remote: T[]): T[] {
  const merged = new Map(remote.map((item) => [item.id, item]))
  for (const item of local) {
    if (!merged.has(item.id)) merged.set(item.id, item)
  }
  return [...merged.values()]
}

function hasLocalRecords(store: LocalStore): boolean {
  return store.habits.length > 0 ||
    store.logs.length > 0 ||
    store.tasks.length > 0 ||
    store.focusSessions.length > 0 ||
    store.journal.length > 0
}

function playCompletionFeedback(): void {
  if (typeof window === 'undefined') return
  if (typeof navigator.vibrate === 'function') navigator.vibrate(12)
  if (typeof window.AudioContext !== 'function') return
  try {
    const context = new window.AudioContext()
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.value = 660
    gain.gain.setValueAtTime(0.0001, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.045, context.currentTime + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.12)
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start()
    oscillator.stop(context.currentTime + 0.13)
    window.setTimeout(() => { void context.close() }, 180)
  } catch (error) {
    console.warn('[feedback] completion sound is unavailable', error)
  }
}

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
  resetAllData: () => Promise<void>
  seedIfEmpty: (settingsPatch?: Partial<UserSettings>) => Promise<void>
  linkGoogle: (allowSwitch?: boolean) => Promise<{ ok: boolean; error?: string }>
  signOutGoogle: () => Promise<void>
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
  const authUserIdRef = useRef<string | null>(null)
  const loadedUserIdRef = useRef<string | null>(null)
  const firebaseConfigured = isFirebaseConfigured()

  // Init auth + load data
  useEffect(() => {
    let mounted = true
    let unsubscribeAuth: (() => void) | undefined
    async function init() {
      const localGuestMode = localStorage.getItem(LOCAL_GUEST_MODE_KEY) === 'true'
      let activeUser: User | null = null
      if (firebaseConfigured && !localGuestMode) {
        const u = await ensureAnonymousAuth()
        if (!mounted) return
        activeUser = u
        setUser(u)
        authUserIdRef.current = u?.uid ?? null
        storageRef.current = getStorage(u?.uid ?? null)
        // subscribe to future auth changes (e.g. link to google)
        unsubscribeAuth = subscribeAuth((next) => {
          if (!mounted) return
          const previousUserId = authUserIdRef.current
          authUserIdRef.current = next?.uid ?? null
          setUser(next)
          storageRef.current = getStorage(next?.uid ?? null)
          if (!next) loadedUserIdRef.current = null
          if (next && previousUserId !== next.uid) {
            const nextStorage = getStorage(next.uid)
            void nextStorage.loadAll().then((data) => {
              if (!mounted || authUserIdRef.current !== next.uid) return
              loadedUserIdRef.current = next.uid
              setHabits(data.habits)
              setLogs(data.logs)
              setTasks(data.tasks)
              setFocusSessions(data.focusSessions)
              setJournal(data.journal)
              setSettings(migrateSettings(data.settings))
            }).catch((error: unknown) => {
              console.error('[auth] failed to load the switched account; using its local cache', error)
              if (!mounted || authUserIdRef.current !== next.uid) return
              let local = loadLocalStore(localUserCacheKey(next.uid))
              if (next.isAnonymous && !hasLocalRecords(local)) local = loadLocalStore()
              loadedUserIdRef.current = next.uid
              setHabits(local.habits)
              setLogs(local.logs)
              setTasks(local.tasks)
              setFocusSessions(local.focusSessions)
              setJournal(local.journal)
              setSettings(migrateSettings(local.settings))
            })
          }
        })
      } else {
        storageRef.current = getStorage(null)
        setUser(null)
      }

      try {
        let data = await storageRef.current.loadAll()
        if (activeUser?.isAnonymous) {
          const previousAnonymousUserId = localStorage.getItem(LOCAL_ANONYMOUS_USER_ID_KEY)
          if (previousAnonymousUserId !== activeUser.uid) {
            const accountLocal = loadLocalStore(localUserCacheKey(activeUser.uid))
            const deviceLocal = loadLocalStore()
            const local: LocalStore = {
              ...accountLocal,
              habits: mergeById(deviceLocal.habits, accountLocal.habits),
              logs: mergeById(deviceLocal.logs, accountLocal.logs),
              tasks: mergeById(deviceLocal.tasks, accountLocal.tasks),
              focusSessions: mergeById(deviceLocal.focusSessions, accountLocal.focusSessions),
              journal: mergeById(deviceLocal.journal, accountLocal.journal),
              settings: { ...deviceLocal.settings, ...accountLocal.settings },
            }
            const recovered = {
              version: 1 as const,
              exportedAt: new Date().toISOString(),
              habits: mergeById(local.habits, data.habits),
              logs: mergeById(local.logs, data.logs),
              tasks: mergeById(local.tasks, data.tasks),
              focusSessions: mergeById(local.focusSessions, data.focusSessions),
              journal: mergeById(local.journal, data.journal),
              settings: { ...data.settings, ...local.settings },
            }
            if (hasLocalRecords(local)) {
              await storageRef.current.replaceAll(recovered)
              data = { ...data, ...recovered }
            }
          }
        }
        if (!mounted) return
        setHabits(data.habits)
        setLogs(data.logs)
        setTasks(data.tasks)
        setFocusSessions(data.focusSessions)
        setJournal(data.journal)
        setSettings(migrateSettings(data.settings))
        loadedUserIdRef.current = activeUser?.uid ?? null
        if (activeUser?.isAnonymous) {
          localStorage.setItem(LOCAL_ANONYMOUS_USER_ID_KEY, activeUser.uid)
        }
      } catch (err) {
        console.error('[app] failed to load remote data, using the local cache', err)
        let local = activeUser
          ? loadLocalStore(localUserCacheKey(activeUser.uid))
          : loadLocalStore()
        if (activeUser?.isAnonymous && !hasLocalRecords(local)) {
          local = loadLocalStore()
        }
        if (!mounted) return
        if (!activeUser) storageRef.current = getStorage(null)
        setHabits(local.habits)
        setLogs(local.logs)
        setTasks(local.tasks)
        setFocusSessions(local.focusSessions)
        setJournal(local.journal)
        setSettings(migrateSettings(local.settings))
        loadedUserIdRef.current = activeUser?.uid ?? null
      } finally {
        if (mounted) setReady(true)
      }
    }
    init()
    return () => {
      mounted = false
      unsubscribeAuth?.()
    }
  }, [firebaseConfigured])

  useEffect(() => {
    setDayStartHour(settings.dayStartHour)
    setActiveDate(todayKey())
  }, [settings.dayStartHour])

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('reduce-motion', settings.reduceMotion)
    const compactCards = settings.cardDensity === 'compact' || settings.compactHabitRows
    root.dataset.compactHabitRows = String(compactCards)
    root.dataset.cardDensity = settings.cardDensity === 'compact' ? 'compact' : 'comfortable'
    root.dataset.themeContrast = settings.themeContrast === 'charcoal' ? 'charcoal' : 'deep'
  }, [settings.cardDensity, settings.compactHabitRows, settings.reduceMotion, settings.themeContrast])

  useEffect(() => {
    if (!ready || !settings.notificationsEnabled) return
    const checkReminder = () => {
      const now = new Date()
      const schedule = {
        enabled: settings.notificationsEnabled,
        time: settings.reminderTime,
        quietStart: settings.quietHoursStart,
        quietEnd: settings.quietHoursEnd,
      }
      if (shouldFireReminder(now, schedule)) {
        const shown = showLocalNotification('A gentle ToDoom reminder', {
          body: 'Take a moment to show up for one small habit.',
        })
        if (shown) markReminderFired(now)
      }
    }
    checkReminder()
    const timer = window.setInterval(checkReminder, 60_000)
    return () => window.clearInterval(timer)
  }, [ready, settings.notificationsEnabled, settings.reminderTime, settings.quietHoursStart, settings.quietHoursEnd])

  // Apply theme
  useEffect(() => {
    const root = document.documentElement
    const darkChrome = settings.themeContrast === 'charcoal' ? '#1a1a1d' : '#0f1412'
    const apply = (mode: 'dark' | 'light') => {
      root.classList.toggle('dark', mode === 'dark')
      root.classList.toggle('light', mode === 'light')
      root.style.colorScheme = mode
      const meta = document.querySelector('meta[name="theme-color"]')
      if (meta) meta.setAttribute('content', mode === 'dark' ? darkChrome : '#f7f8f6')
    }
    if (settings.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)')
      apply(mq.matches ? 'dark' : 'light')
      const handler = (e: MediaQueryListEvent) => apply(e.matches ? 'dark' : 'light')
      mq.addEventListener('change', handler)
      return () => mq.removeEventListener('change', handler)
    }
    apply(settings.theme)
  }, [settings.theme, settings.themeContrast])

  // Keep a device cache per account and a shared copy for local/anonymous sessions.
  useEffect(() => {
    if (!ready || (user && loadedUserIdRef.current !== user.uid)) return
    const store: LocalStore = {
      habits, logs, tasks, focusSessions, journal, settings,
      meta: { createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
    }
    if (user) {
      saveLocalStore(store, localUserCacheKey(user.uid))
      if (user.isAnonymous) saveLocalStore(store)
    } else {
      saveLocalStore(store)
    }
  }, [habits, logs, tasks, focusSessions, journal, settings, ready, user])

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

  const resetAllData = useCallback(async () => {
    const snapshot: AppDataSnapshot = {
      version: 1,
      exportedAt: new Date().toISOString(),
      habits: [],
      logs: [],
      tasks: [],
      focusSessions: [],
      journal: [],
      settings: { ...DEFAULT_SETTINGS, onboardingComplete: true },
    }
    await persist((api) => api.replaceAll(snapshot))
    setHabits([])
    setLogs([])
    setTasks([])
    setFocusSessions([])
    setJournal([])
    setSettings(snapshot.settings)
    try {
      clearAllReflections()
      await clearLocalJournalImages()
      clearLocalStore()
      if (user) clearLocalStore(localUserCacheKey(user.uid))
    } catch (error) {
      console.error('[data] records were reset, but local cache cleanup was incomplete', error)
      throw new Error('Records were reset, but some local cached data could not be cleared. Please retry.')
    }
  }, [persist, user])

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
    if (settings.audioFeedback && (!existing?.completed || existing.completionMode !== mode)) playCompletionFeedback()
  }, [logs, persist, settings.audioFeedback])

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
    const existing = logs.find((log) => log.habitId === habit.id && log.date === date)
    const next: HabitLog = existing
      ? { ...existing, value: clamped, completed, completionMode: completed ? 'full' : undefined, updatedAt: now }
      : { id: uid('log'), habitId: habit.id, date, value: clamped, completed, completionMode: completed ? 'full' : undefined, createdAt: now, updatedAt: now }
    setLogs((prev) => existing
      ? prev.map((log) => log.id === existing.id ? next : log)
      : [...prev, next])
    await persist((api) => api.saveLog(next))
    if (completed && !existing?.completed && settings.audioFeedback) playCompletionFeedback()
  }, [logs, persist, settings.audioFeedback])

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
    if (updated.completed && settings.audioFeedback) playCompletionFeedback()
  }, [saveTask, settings.audioFeedback])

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
      replaceAllReflections(snapshot.highlights ?? [], snapshot.monthlyQuotes ?? [])
      setHabits(snapshot.habits)
      setLogs(snapshot.logs)
      setTasks(snapshot.tasks)
      setFocusSessions(snapshot.focusSessions)
      setJournal(snapshot.journal)
      setSettings(migrateSettings(snapshot.settings))
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Import failed' }
    }
  }, [persist])

  const resetDemoData = useCallback(async (settingsPatch: Partial<UserSettings> = {}) => {
    const snapshot: AppDataSnapshot = {
      version: 1,
      exportedAt: new Date().toISOString(),
      habits: makeSeedHabits(),
      logs: [],
      tasks: [],
      focusSessions: [],
      journal: [],
      settings: { ...DEFAULT_SETTINGS, ...settings, ...settingsPatch, onboardingComplete: true },
    }
    await persist((api) => api.replaceAll(snapshot))
    setHabits(snapshot.habits)
    setLogs(snapshot.logs)
    setTasks(snapshot.tasks)
    setFocusSessions(snapshot.focusSessions)
    setJournal(snapshot.journal)
    setSettings(snapshot.settings)
  }, [persist, settings])

  const seedIfEmpty = useCallback(async (settingsPatch: Partial<UserSettings> = {}) => {
    if (habits.length > 0) {
      await updateSettings({ ...settingsPatch, onboardingComplete: true })
      return
    }
    await resetDemoData(settingsPatch)
  }, [habits.length, resetDemoData, updateSettings])

  const linkGoogle = useCallback(async (allowSwitch = false) => {
    const previousUserId = user?.uid
    const res = await linkGoogleAccount(allowSwitch)
    if (!res.ok || !res.user) return { ok: res.ok, error: res.error }
    localStorage.removeItem(LOCAL_GUEST_MODE_KEY)
    setUser(res.user)
    if (previousUserId !== res.user.uid) {
      const targetStorage = getStorage(res.user.uid)
      const remote = await targetStorage.loadAll()
      const merged: AppDataSnapshot = {
        version: 1,
        exportedAt: new Date().toISOString(),
        habits: mergeById(habits, remote.habits),
        logs: mergeById(logs, remote.logs),
        tasks: mergeById(tasks, remote.tasks),
        focusSessions: mergeById(focusSessions, remote.focusSessions),
        journal: mergeById(journal, remote.journal),
        settings: { ...settings, ...remote.settings },
      }
      await targetStorage.replaceAll(merged)
      storageRef.current = targetStorage
      setHabits(merged.habits)
      setLogs(merged.logs)
      setTasks(merged.tasks)
      setFocusSessions(merged.focusSessions)
      setJournal(merged.journal)
      setSettings(migrateSettings(merged.settings))
      loadedUserIdRef.current = res.user.uid
    }
    return { ok: true }
  }, [user, habits, logs, tasks, focusSessions, journal, settings])

  const signOutGoogle = useCallback(async () => {
    const localSnapshot: LocalStore = {
      habits,
      logs,
      tasks,
      focusSessions,
      journal,
      settings,
      meta: { createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
    }
    saveLocalStore(localSnapshot)
    localStorage.setItem(LOCAL_GUEST_MODE_KEY, 'true')
    try {
      await signOutGoogleAccount()
      setUser(null)
      authUserIdRef.current = null
      loadedUserIdRef.current = null
      storageRef.current = getStorage(null)
    } catch (error) {
      localStorage.removeItem(LOCAL_GUEST_MODE_KEY)
      throw error
    }
  }, [habits, logs, tasks, focusSessions, journal, settings])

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
    resetAllData,
    seedIfEmpty,
    linkGoogle,
    signOutGoogle,
    activeDate,
    setActiveDate,
  }), [ready, user, firebaseConfigured, habits, logs, tasks, focusSessions, journal, settings, saveHabit, deleteHabit, toggleHabitCompletion, completeHabitWithMode, freezeHabitDay, undoHabitCheckIn, setHabitValue, saveTask, deleteTask, toggleTask, saveFocusSession, saveJournal, getJournalForDate, updateSettings, exportJson, exportCsvFn, importBackup, resetDemoData, resetAllData, seedIfEmpty, linkGoogle, signOutGoogle, activeDate])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
