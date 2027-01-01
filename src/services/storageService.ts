import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  writeBatch,
  getDoc,
  getDocFromCache,
  getDocsFromCache,
  serverTimestamp,
} from 'firebase/firestore'
import { getFirebase, isFirebaseConfigured } from '../lib/firebase'
import type {
  Habit,
  HabitLog,
  Task,
  FocusSession,
  JournalEntry,
  UserSettings,
  AppDataSnapshot,
} from '../types'
import { DEFAULT_SETTINGS, CURRENT_SCHEMA_VERSION } from '../types'
import { todayKey, uid } from '../utils/date'
import { migrateHabit, migrateHabitLog, migrateSettings, migrateSnapshot } from './migrations'
import { getAllHighlights, getAllMonthlyQuotes } from './reflectionService'

const LOCAL_KEY = 'sutradhar.local.v1'

export interface LocalStore {
  habits: Habit[]
  logs: HabitLog[]
  tasks: Task[]
  focusSessions: FocusSession[]
  journal: JournalEntry[]
  settings: UserSettings
  meta: { createdAt: string; updatedAt: string }
}

function defaultStore(): LocalStore {
  return {
    habits: [],
    logs: [],
    tasks: [],
    focusSessions: [],
    journal: [],
    settings: { ...DEFAULT_SETTINGS },
    meta: { createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  }
}

export function loadLocalStore(key = LOCAL_KEY): LocalStore {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return defaultStore()
    const parsed = JSON.parse(raw) as Partial<LocalStore>
    return {
      ...defaultStore(),
      ...parsed,
      // Non-destructive v1 -> v2 migration of Atomic Habits fields
      habits: Array.isArray(parsed.habits) ? parsed.habits.map(migrateHabit) : [],
      logs: Array.isArray(parsed.logs) ? parsed.logs.map(migrateHabitLog) : [],
      settings: migrateSettings(parsed.settings),
    }
  } catch {
    return defaultStore()
  }
}

export function saveLocalStore(store: LocalStore, key = LOCAL_KEY): void {
  store.meta.updatedAt = new Date().toISOString()
  localStorage.setItem(key, JSON.stringify(store))
}

export function clearLocalStore(key = LOCAL_KEY): void {
  localStorage.removeItem(key)
}

// ---------- Firestore helpers ----------

function userCol(uid: string, name: string) {
  const { db } = getFirebase()
  if (!db) throw new Error('Firestore not available')
  return collection(db, 'users', uid, name)
}

function userDoc(uid: string, name: string, id: string) {
  const { db } = getFirebase()
  if (!db) throw new Error('Firestore not available')
  return doc(db, 'users', uid, name, id)
}

async function getAll<T>(uid: string, name: string): Promise<T[]> {
  const ref = userCol(uid, name)
  const snap = isBrowserOffline()
    ? await getDocsFromCache(ref)
    : await getDocs(ref).catch(async (error: unknown) => {
      if (!isNetworkUnavailable(error)) throw error
      return getDocsFromCache(ref)
    })
  return snap.docs.map((d) => d.data() as T)
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && !navigator.onLine
}

function firebaseErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('code' in error)) return null
  return String(error.code).split('/').pop() ?? null
}

function isNetworkUnavailable(error: unknown): boolean {
  const code = firebaseErrorCode(error)
  return code === 'unavailable' || code === 'deadline-exceeded'
}

function isCacheMiss(error: unknown): boolean {
  const code = firebaseErrorCode(error)
  return code === 'unavailable' || code === 'failed-precondition'
}

async function getSettingsDoc(userId: string): Promise<UserSettings | null> {
  const { db } = getFirebase()
  if (!db) return null
  const ref = doc(db, 'users', userId, 'meta', 'settings')

  if (isBrowserOffline()) {
    try {
      const snap = await getDocFromCache(ref)
      return snap.exists() ? snap.data() as UserSettings : null
    } catch (error: unknown) {
      if (isCacheMiss(error)) return null
      throw error
    }
  }

  try {
    const snap = await getDoc(ref)
    return snap.exists() ? snap.data() as UserSettings : null
  } catch (error: unknown) {
    if (!isNetworkUnavailable(error)) throw error
    try {
      const snap = await getDocFromCache(ref)
      return snap.exists() ? snap.data() as UserSettings : null
    } catch (cacheError: unknown) {
      if (isCacheMiss(cacheError)) return null
      throw cacheError
    }
  }
}

async function setOne<T extends { id: string }>(uid: string, name: string, item: T): Promise<void> {
  await setDoc(userDoc(uid, name, item.id), omitUndefined(item), { merge: true })
}

function omitUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => omitUndefined(item)) as T
  }
  if (value !== null && typeof value === 'object') {
    const prototype = Object.getPrototypeOf(value)
    if (prototype === Object.prototype || prototype === null) {
      const entries = Object.entries(value)
        .filter(([, item]) => item !== undefined)
        .map(([key, item]) => [key, omitUndefined(item)])
      return Object.fromEntries(entries) as T
    }
  }
  return value
}

async function deleteOne(uid: string, name: string, id: string): Promise<void> {
  await deleteDoc(userDoc(uid, name, id))
}

// ---------- Public API ----------

export interface StorageApi {
  mode: 'firebase' | 'local'
  loadAll(): Promise<LocalStore>
  saveHabit(habit: Habit): Promise<void>
  deleteHabit(id: string): Promise<void>
  saveLog(log: HabitLog): Promise<void>
  deleteLog(id: string): Promise<void>
  saveTask(task: Task): Promise<void>
  deleteTask(id: string): Promise<void>
  saveFocusSession(session: FocusSession): Promise<void>
  deleteFocusSession(id: string): Promise<void>
  saveJournal(entry: JournalEntry): Promise<void>
  deleteJournal(id: string): Promise<void>
  saveSettings(settings: UserSettings): Promise<void>
  replaceAll(data: AppDataSnapshot): Promise<void>
}

function makeLocalApi(): StorageApi {
  return {
    mode: 'local',
    async loadAll() {
      return loadLocalStore()
    },
    async saveHabit(habit) {
      const s = loadLocalStore()
      const i = s.habits.findIndex((h) => h.id === habit.id)
      if (i >= 0) s.habits[i] = habit
      else s.habits.push(habit)
      saveLocalStore(s)
    },
    async deleteHabit(id) {
      const s = loadLocalStore()
      s.habits = s.habits.filter((h) => h.id !== id)
      s.logs = s.logs.filter((l) => l.habitId !== id)
      saveLocalStore(s)
    },
    async saveLog(log) {
      const s = loadLocalStore()
      const i = s.logs.findIndex((l) => l.id === log.id)
      if (i >= 0) s.logs[i] = log
      else s.logs.push(log)
      saveLocalStore(s)
    },
    async deleteLog(id) {
      const s = loadLocalStore()
      s.logs = s.logs.filter((l) => l.id !== id)
      saveLocalStore(s)
    },
    async saveTask(task) {
      const s = loadLocalStore()
      const i = s.tasks.findIndex((t) => t.id === task.id)
      if (i >= 0) s.tasks[i] = task
      else s.tasks.push(task)
      saveLocalStore(s)
    },
    async deleteTask(id) {
      const s = loadLocalStore()
      s.tasks = s.tasks.filter((t) => t.id !== id)
      saveLocalStore(s)
    },
    async saveFocusSession(session) {
      const s = loadLocalStore()
      const i = s.focusSessions.findIndex((x) => x.id === session.id)
      if (i >= 0) s.focusSessions[i] = session
      else s.focusSessions.push(session)
      saveLocalStore(s)
    },
    async deleteFocusSession(id) {
      const s = loadLocalStore()
      s.focusSessions = s.focusSessions.filter((x) => x.id !== id)
      saveLocalStore(s)
    },
    async saveJournal(entry) {
      const s = loadLocalStore()
      const i = s.journal.findIndex((j) => j.id === entry.id)
      if (i >= 0) s.journal[i] = entry
      else s.journal.push(entry)
      saveLocalStore(s)
    },
    async deleteJournal(id) {
      const s = loadLocalStore()
      s.journal = s.journal.filter((j) => j.id !== id)
      saveLocalStore(s)
    },
    async saveSettings(settings) {
      const s = loadLocalStore()
      s.settings = settings
      saveLocalStore(s)
    },
    async replaceAll(data) {
      const s = loadLocalStore()
      s.habits = data.habits || []
      s.logs = data.logs || []
      s.tasks = data.tasks || []
      s.focusSessions = data.focusSessions || []
      s.journal = data.journal || []
      s.settings = migrateSettings(data.settings)
      saveLocalStore(s)
    },
  }
}

function makeFirebaseApi(userId: string): StorageApi {
  return {
    mode: 'firebase',
    async loadAll() {
      const [habits, logs, tasks, focusSessions, journal, settingsDoc] = await Promise.all([
        getAll<Habit>(userId, 'habits'),
        getAll<HabitLog>(userId, 'logs'),
        getAll<Task>(userId, 'tasks'),
        getAll<FocusSession>(userId, 'focusSessions'),
        getAll<JournalEntry>(userId, 'journal'),
        getSettingsDoc(userId),
      ])
      return {
        habits: habits.map(migrateHabit),
        logs: logs.map(migrateHabitLog),
        tasks,
        focusSessions,
        journal,
        settings: migrateSettings(settingsDoc),
        meta: { createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      }
    },
    async saveHabit(habit) { await setOne(userId, 'habits', habit) },
    async deleteHabit(id) {
      await deleteOne(userId, 'habits', id)
      // also delete logs for habit
      const logs = await getAll<HabitLog>(userId, 'logs')
      const toDelete = logs.filter((l) => l.habitId === id)
      await Promise.all(toDelete.map((l) => deleteOne(userId, 'logs', l.id)))
    },
    async saveLog(log) { await setOne(userId, 'logs', log) },
    async deleteLog(id) { await deleteOne(userId, 'logs', id) },
    async saveTask(task) { await setOne(userId, 'tasks', task) },
    async deleteTask(id) { await deleteOne(userId, 'tasks', id) },
    async saveFocusSession(session) { await setOne(userId, 'focusSessions', session) },
    async deleteFocusSession(id) { await deleteOne(userId, 'focusSessions', id) },
    async saveJournal(entry) { await setOne(userId, 'journal', entry) },
    async deleteJournal(id) { await deleteOne(userId, 'journal', id) },
    async saveSettings(settings) {
      const { db } = getFirebase()
      if (!db) return
      await setDoc(doc(db, 'users', userId, 'meta', 'settings'), omitUndefined(settings), { merge: true })
    },
    async replaceAll(data) {
      const { db } = getFirebase()
      if (!db) return
      // delete existing then write new in batches
      const [habits, logs, tasks, focusSessions, journal] = await Promise.all([
        getAll<Habit>(userId, 'habits'),
        getAll<HabitLog>(userId, 'logs'),
        getAll<Task>(userId, 'tasks'),
        getAll<FocusSession>(userId, 'focusSessions'),
        getAll<JournalEntry>(userId, 'journal'),
      ])

      const deleteOps: { col: string; id: string }[] = [
        ...habits.map((x) => ({ col: 'habits', id: x.id })),
        ...logs.map((x) => ({ col: 'logs', id: x.id })),
        ...tasks.map((x) => ({ col: 'tasks', id: x.id })),
        ...focusSessions.map((x) => ({ col: 'focusSessions', id: x.id })),
        ...journal.map((x) => ({ col: 'journal', id: x.id })),
      ]

      // batch deletes (max 500 per batch)
      for (let i = 0; i < deleteOps.length; i += 450) {
        const batch = writeBatch(db)
        for (const op of deleteOps.slice(i, i + 450)) {
          batch.delete(doc(db, 'users', userId, op.col, op.id))
        }
        await batch.commit()
      }

      const addItems: { col: string; item: { id: string } }[] = [
        ...(data.habits || []).map((x) => ({ col: 'habits', item: x })),
        ...(data.logs || []).map((x) => ({ col: 'logs', item: x })),
        ...(data.tasks || []).map((x) => ({ col: 'tasks', item: x })),
        ...(data.focusSessions || []).map((x) => ({ col: 'focusSessions', item: x })),
        ...(data.journal || []).map((x) => ({ col: 'journal', item: x })),
      ]
      for (let i = 0; i < addItems.length; i += 450) {
        const batch = writeBatch(db)
        for (const op of addItems.slice(i, i + 450)) {
          batch.set(doc(db, 'users', userId, op.col, op.item.id), omitUndefined(op.item))
        }
        await batch.commit()
      }
      await setDoc(doc(db, 'users', userId, 'meta', 'settings'), { ...DEFAULT_SETTINGS, ...(data.settings || {}) }, { merge: true })
    },
  }
}

export function getStorage(userId: string | null): StorageApi {
  if (userId && isFirebaseConfigured()) return makeFirebaseApi(userId)
  return makeLocalApi()
}

// ---------- Backup / restore ----------

export function exportSnapshot(store: LocalStore): AppDataSnapshot {
  return {
    version: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    habits: store.habits,
    logs: store.logs,
    tasks: store.tasks,
    focusSessions: store.focusSessions,
    journal: store.journal,
    settings: store.settings,
    highlights: getAllHighlights(),
    monthlyQuotes: getAllMonthlyQuotes(),
  }
}

export function downloadJson(snapshot: AppDataSnapshot, filename?: string): void {
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename || `todoom-backup-${todayKey()}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function csvEscape(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value)
  if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"'
  return s
}

export function downloadCsv(store: LocalStore, filename?: string): void {
  // Flatten habits + logs into a single CSV for portability
  const rows: string[] = []
  rows.push(['type', 'id', 'habitName', 'date', 'value', 'completed', 'category', 'note'].join(','))
  const habitName = new Map(store.habits.map((h) => [h.id, h.name]))
  const habitCat = new Map(store.habits.map((h) => [h.id, h.category]))
  for (const l of store.logs) {
    rows.push([
      csvEscape('habit_log'),
      csvEscape(l.id),
      csvEscape(habitName.get(l.habitId) ?? l.habitId),
      csvEscape(l.date),
      csvEscape(l.value),
      csvEscape(l.completed),
      csvEscape(habitCat.get(l.habitId) ?? ''),
      csvEscape(l.note ?? ''),
    ].join(','))
  }
  for (const t of store.tasks) {
    rows.push([
      csvEscape('task'),
      csvEscape(t.id),
      csvEscape(t.title),
      csvEscape(t.date),
      csvEscape(''),
      csvEscape(t.completed),
      csvEscape(t.priority),
      csvEscape(t.description ?? ''),
    ].join(','))
  }
  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename || `todoom-export-${todayKey()}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function parseImportFile(text: string): AppDataSnapshot {
  const parsed = JSON.parse(text) as Partial<AppDataSnapshot>
  if (!parsed || typeof parsed !== 'object') throw new Error('Invalid backup file')
  if (!Array.isArray(parsed.habits) || !Array.isArray(parsed.logs)) {
    throw new Error('Backup file is missing habits or logs')
  }
  const optionalCollections: Array<keyof Pick<AppDataSnapshot, 'tasks' | 'focusSessions' | 'journal' | 'highlights' | 'monthlyQuotes'>> = [
    'tasks',
    'focusSessions',
    'journal',
    'highlights',
    'monthlyQuotes',
  ]
  for (const key of optionalCollections) {
    if (parsed[key] !== undefined && !Array.isArray(parsed[key])) {
      throw new Error(`Backup file has an invalid ${key} collection`)
    }
  }
  const records = [...parsed.habits, ...parsed.logs]
  if (records.some((record) => !record || typeof record !== 'object' || Array.isArray(record))) {
    throw new Error('Backup file contains an invalid habit or check-in record')
  }
  const reflectionRecords = [...(parsed.highlights ?? []), ...(parsed.monthlyQuotes ?? [])]
  if (reflectionRecords.some((record) => !record || typeof record !== 'object' || Array.isArray(record))) {
    throw new Error('Backup file contains an invalid highlight or quote')
  }
  if (parsed.settings !== undefined && (!parsed.settings || typeof parsed.settings !== 'object' || Array.isArray(parsed.settings))) {
    throw new Error('Backup file has invalid settings')
  }
  return migrateSnapshot(parsed)
}

export function makeSeedHabits(): Habit[] {
  const now = new Date().toISOString()
  const base = todayKey()
  const mk = (p: Partial<Habit> & Pick<Habit, 'name' | 'icon' | 'color' | 'category' | 'timeOfDay' | 'targetType' | 'targetValue'>): Habit => ({
    id: uid('habit'),
    description: '',
    frequency: { type: 'daily' },
    unit: undefined,
    createdAt: now,
    archived: false,
    paused: false,
    vacationStart: null,
    vacationEnd: null,
    order: 0,
    freezeDaysUsed: [],
    graceDaysPerWeek: 1,
    auditRating: 'neutral',
    ...p,
  })
  const hydrated = mk({ name: 'Hydrate', description: 'Drink 8 glasses of water', icon: 'Droplets', color: '#60a5fa', category: 'health', timeOfDay: 'morning', targetType: 'count', targetValue: 8, unit: 'glasses', frequency: { type: 'daily' }, order: 0, identityStatement: 'I am someone who cares for my body', cueLocation: 'At my desk after morning chai', prepNote: 'Fill the bottle and place it within reach', twoMinuteVersion: 'Drink 1 glass of water', rewardCue: 'Enjoy a quiet moment by the window', auditRating: 'positive' })
  const moved = mk({ name: 'Move your body', description: '30 minutes of exercise', icon: 'Dumbbell', color: '#f59e8b', category: 'fitness', timeOfDay: 'morning', targetType: 'duration', targetValue: 30, unit: 'mins', frequency: { type: 'weekdays', days: [1, 2, 3, 4, 5] }, order: 1, afterHabitId: hydrated.id, identityStatement: 'I am someone who cares for my body', cueLocation: 'Right after Hydrate, by the door', prepNote: 'Lay out shoes and water bottle', twoMinuteVersion: '10 bodyweight squats', auditRating: 'positive' })
  const deepWork = mk({ name: 'Deep work', description: 'Focused work session', icon: 'Brain', color: '#a78bfa', category: 'work', timeOfDay: 'morning', targetType: 'duration', targetValue: 60, unit: 'mins', frequency: { type: 'daily' }, order: 2, afterHabitId: moved.id, identityStatement: 'I am someone who ships daily', cueLocation: 'At my desk, phone in another room', prepNote: 'Close tabs and open the project doc', twoMinuteVersion: 'Write the first sentence', rewardCue: 'A short walk with a podcast', auditRating: 'positive' })
  const read = mk({ name: 'Read 20 mins', description: 'Read something nourishing', icon: 'BookOpen', color: '#7dd9a8', category: 'study', timeOfDay: 'evening', targetType: 'duration', targetValue: 20, unit: 'mins', frequency: { type: 'daily' }, order: 3, identityStatement: 'I am a reader', cueLocation: 'In bed after dinner', prepNote: 'Leave the book on the pillow', twoMinuteVersion: 'Read one page', auditRating: 'neutral' })
  const sleep = mk({ name: 'Sleep on time', description: 'Wind down before 11pm', icon: 'Moon', color: '#fbbf6a', category: 'health', timeOfDay: 'evening', targetType: 'boolean', targetValue: 1, frequency: { type: 'daily' }, order: 4, afterHabitId: read.id, identityStatement: 'I am someone who cares for my body', cueLocation: 'When the evening alarm chimes', prepNote: 'Dim lights and plug in phone', twoMinuteVersion: 'Put on pajamas', auditRating: 'neutral' })
  return [hydrated, moved, deepWork, read, sleep].map((h) => ({ ...h, createdAt: base + 'T00:00:00.000Z' }))
}

// Mark unused import as used in type positions
export type { AppDataSnapshot }
export { serverTimestamp }
