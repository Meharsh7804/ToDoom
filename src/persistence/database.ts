import type {
  DailyReflection,
  Habit,
  HabitCompletion,
  LocalDataSnapshot,
  MonthlyReflection,
  PersonalMilestone,
  Task,
  UserProfile,
  WeeklyReflection,
} from '../domain/habits/types'
import { HABIT_CATEGORIES } from '../domain/habits/types.ts'
import { localDateKey } from '../domain/habits/scheduling.ts'

const DATABASE_NAME = 'todoom-local'
const DATABASE_VERSION = 2
type StoreName =
  | 'profile'
  | 'habits'
  | 'completions'
  | 'tasks'
  | 'reflections'
  | 'weeklyReflections'
  | 'monthlyReflections'
  | 'milestones'

let databasePromise: Promise<IDBDatabase> | undefined

function openDatabase(): Promise<IDBDatabase> {
  if (!('indexedDB' in window)) return Promise.reject(new Error('This browser does not support IndexedDB.'))
  if (databasePromise) return databasePromise

  databasePromise = new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DATABASE_NAME, DATABASE_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains('profile')) db.createObjectStore('profile', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('habits')) db.createObjectStore('habits', { keyPath: 'id' }).createIndex('by-order', 'order')
      if (!db.objectStoreNames.contains('completions')) {
        const completions = db.createObjectStore('completions', { keyPath: 'id' })
        completions.createIndex('by-habit-date', ['habitId', 'scheduledDate'], { unique: true })
        completions.createIndex('by-date', 'scheduledDate')
      }
      if (!db.objectStoreNames.contains('tasks')) db.createObjectStore('tasks', { keyPath: 'id' }).createIndex('by-date', 'dueDate')
      if (!db.objectStoreNames.contains('reflections')) db.createObjectStore('reflections', { keyPath: 'id' }).createIndex('by-date', 'date', { unique: true })
      if (!db.objectStoreNames.contains('weeklyReflections')) {
        db.createObjectStore('weeklyReflections', { keyPath: 'id' }).createIndex('by-period', ['periodStart', 'periodEnd'], { unique: true })
      }
      if (!db.objectStoreNames.contains('monthlyReflections')) {
        db.createObjectStore('monthlyReflections', { keyPath: 'id' }).createIndex('by-month', 'month', { unique: true })
      }
      if (!db.objectStoreNames.contains('milestones')) db.createObjectStore('milestones', { keyPath: 'id' }).createIndex('by-achieved-at', 'achievedAt')
    }
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close()
      resolve(request.result)
    }
    request.onerror = () => reject(request.error ?? new Error('Could not open local data storage.'))
    request.onblocked = () => reject(new Error('Close other ToDoom tabs to finish the local data upgrade.'))
  })
  return databasePromise
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('A local data request failed.'))
  })
}

async function transact<T>(
  stores: StoreName[],
  mode: IDBTransactionMode,
  action: (transaction: IDBTransaction) => Promise<T>,
): Promise<T> {
  const db = await openDatabase()
  const transaction = db.transaction(stores, mode)
  const result = action(transaction)
  const completion = new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error ?? new Error('Local data transaction was aborted.'))
    transaction.onerror = () => reject(transaction.error ?? new Error('Local data transaction failed.'))
  })
  const [value] = await Promise.all([result, completion])
  return value
}

export async function loadLocalData(): Promise<LocalDataSnapshot> {
  return transact(
    ['profile', 'habits', 'completions', 'tasks', 'reflections', 'weeklyReflections', 'monthlyReflections', 'milestones'],
    'readonly',
    async (tx) => {
    const [profiles, habits, completions, tasks, reflections, weeklyReflections, monthlyReflections, milestones] = await Promise.all([
      requestResult<UserProfile[]>(tx.objectStore('profile').getAll()),
      requestResult<Habit[]>(tx.objectStore('habits').getAll()),
      requestResult<HabitCompletion[]>(tx.objectStore('completions').getAll()),
      requestResult<Task[]>(tx.objectStore('tasks').getAll()),
      requestResult<DailyReflection[]>(tx.objectStore('reflections').getAll()),
      requestResult<WeeklyReflection[]>(tx.objectStore('weeklyReflections').getAll()),
      requestResult<MonthlyReflection[]>(tx.objectStore('monthlyReflections').getAll()),
      requestResult<PersonalMilestone[]>(tx.objectStore('milestones').getAll()),
    ])
    return {
      version: 2,
      exportedAt: new Date().toISOString(),
      profile: profiles[0] ?? null,
      habits: habits.sort((a, b) => a.order - b.order),
      completions,
      tasks: tasks.sort((a, b) => a.order - b.order),
      reflections,
      weeklyReflections,
      monthlyReflections,
      milestones,
    }
  })
}

export async function saveRecord(store: StoreName, value: object): Promise<void> {
  await transact([store], 'readwrite', (tx) => requestResult(tx.objectStore(store).put(value)).then(() => undefined))
}

export async function saveRecords(store: StoreName, values: object[]): Promise<void> {
  await transact([store], 'readwrite', async (tx) => {
    await Promise.all(values.map((value) => requestResult(tx.objectStore(store).put(value))))
  })
}

export async function deleteRecord(store: StoreName, id: string): Promise<void> {
  await transact([store], 'readwrite', (tx) => requestResult(tx.objectStore(store).delete(id)).then(() => undefined))
}

export async function replaceLocalData(snapshot: LocalDataSnapshot): Promise<void> {
  const stores: StoreName[] = ['profile', 'habits', 'completions', 'tasks', 'reflections', 'weeklyReflections', 'monthlyReflections', 'milestones']
  await transact(stores, 'readwrite', async (tx) => {
    for (const storeName of stores) {
      const store = tx.objectStore(storeName)
      await requestResult(store.clear())
      const records: object[] = storeName === 'profile'
        ? snapshot.profile ? [snapshot.profile] : []
        : storeName === 'weeklyReflections' ? snapshot.weeklyReflections ?? []
          : storeName === 'monthlyReflections' ? snapshot.monthlyReflections ?? []
            : storeName === 'milestones' ? snapshot.milestones ?? []
              : snapshot[storeName]
      await Promise.all(records.map((record) => requestResult(store.put(record))))
    }
  })
}

export function validateSnapshot(value: unknown): value is LocalDataSnapshot {
  const isObject = (item: unknown): item is Record<string, unknown> =>
    typeof item === 'object' && item !== null && !Array.isArray(item)
  const isString = (item: unknown) => typeof item === 'string'
  const isOptionalString = (item: unknown) => item === undefined || isString(item)
  const isDateKey = (item: unknown): item is string => {
    if (!isString(item) || !/^\d{4}-\d{2}-\d{2}$/.test(item)) return false
    const [year, month, day] = item.split('-').map(Number)
    const date = new Date(Date.UTC(year, month - 1, day, 12))
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  }
  const isMonthKey = (item: unknown): item is string => {
    if (!isString(item) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(item)) return false
    return true
  }
  const isTimestamp = (item: unknown) => isString(item) && Number.isFinite(Date.parse(item))
  const isUnique = (records: readonly Record<string, unknown>[]) =>
    new Set(records.map((record) => record.id)).size === records.length
  const data = value
  if (
    !isObject(data) ||
    ![1, 2].includes(Number(data.version)) ||
    !isTimestamp(data.exportedAt) ||
    !Array.isArray(data.habits) ||
    !Array.isArray(data.completions) ||
    !Array.isArray(data.tasks) ||
    !Array.isArray(data.reflections) ||
    (data.version === 2 && (!Array.isArray(data.weeklyReflections) || !Array.isArray(data.monthlyReflections) || !Array.isArray(data.milestones))) ||
    (data.version === 1 && (
      (data.weeklyReflections !== undefined && !Array.isArray(data.weeklyReflections)) ||
      (data.monthlyReflections !== undefined && !Array.isArray(data.monthlyReflections)) ||
      (data.milestones !== undefined && !Array.isArray(data.milestones))
    )) ||
    !(data.profile === null || isObject(data.profile))
  ) return false

  const habits = data.habits
  const completions = data.completions
  const tasks = data.tasks
  const reflections = data.reflections
  const weeklyReflections = Array.isArray(data.weeklyReflections) ? data.weeklyReflections : []
  const monthlyReflections = Array.isArray(data.monthlyReflections) ? data.monthlyReflections : []
  const milestones = Array.isArray(data.milestones) ? data.milestones : []
  if (![...habits, ...completions, ...tasks, ...reflections, ...weeklyReflections, ...monthlyReflections, ...milestones].every(isObject)) return false

  if (!habits.every((item) => {
    if (!isObject(item) || !isObject(item.schedule) || !isObject(item.reminder)) return false
    const schedule = item.schedule
    const reminder = item.reminder
    const pausedPeriods = item.pausedPeriods
    return (
      isString(item.id) && item.id.length > 0 &&
      isString(item.name) && isString(item.description) &&
      HABIT_CATEGORIES.includes(item.category as (typeof HABIT_CATEGORIES)[number]) &&
      isString(item.identityGoal) && isString(item.trigger) && isString(item.stacking) &&
      isString(item.minimumAction) && isString(item.targetAction) && isString(item.starterAction) &&
      typeof item.expectedDuration === 'number' && Number.isFinite(item.expectedDuration) && item.expectedDuration > 0 &&
      ['binary', 'numeric', 'duration'].includes(String(item.trackingType)) &&
      (item.targetValue === undefined || (typeof item.targetValue === 'number' && Number.isFinite(item.targetValue) && item.targetValue > 0)) &&
      isOptionalString(item.unit) &&
      ['Morning', 'Afternoon', 'Evening', 'Night', 'Custom'].includes(String(item.preferredTime)) &&
      isOptionalString(item.customTime) &&
      typeof reminder.enabled === 'boolean' && isOptionalString(reminder.time) &&
      ['active', 'paused', 'archived'].includes(String(item.status)) &&
      Number.isInteger(item.order) &&
      isTimestamp(item.createdAt) && isTimestamp(item.updatedAt) &&
      ['daily', 'weekdays', 'custom'].includes(String(schedule.frequency)) &&
      Array.isArray(schedule.weekdays) && schedule.weekdays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) &&
      typeof schedule.weeklyTarget === 'number' && Number.isInteger(schedule.weeklyTarget) && schedule.weeklyTarget >= 1 && schedule.weeklyTarget <= 7 &&
      isDateKey(schedule.startDate) && (schedule.endDate === undefined || isDateKey(schedule.endDate)) &&
      (schedule.endDate === undefined || schedule.endDate >= schedule.startDate) &&
      (Array.isArray(pausedPeriods) && pausedPeriods.every((period) =>
        isObject(period) && isDateKey(period.startDate) && (period.endDate === undefined || isDateKey(period.endDate)),
      )) &&
      (item.archivedOn === undefined || isDateKey(item.archivedOn))
    )
  })) return false

  if (!completions.every((item) => isObject(item) &&
    isString(item.id) && isString(item.habitId) && isDateKey(item.scheduledDate) &&
    ['completed', 'partial', 'skipped'].includes(String(item.status)) &&
    (item.actualValue === undefined || (typeof item.actualValue === 'number' && Number.isFinite(item.actualValue) && item.actualValue >= 0)) &&
    isOptionalString(item.unit) && isString(item.notes) && isTimestamp(item.completedAt),
  )) return false

  if (!tasks.every((item) => isObject(item) &&
    isString(item.id) && isString(item.title) && isString(item.description) &&
    ['low', 'normal', 'high', 'critical'].includes(String(item.priority)) &&
    isString(item.category) && isDateKey(item.dueDate) && isOptionalString(item.scheduledTime) &&
    (item.estimatedDuration === undefined || (typeof item.estimatedDuration === 'number' && Number.isFinite(item.estimatedDuration) && item.estimatedDuration > 0)) &&
    isString(item.notes) && ['active', 'completed'].includes(String(item.status)) &&
    isTimestamp(item.createdAt) && isTimestamp(item.updatedAt) &&
    (item.completedAt === undefined || isTimestamp(item.completedAt)) && Number.isInteger(item.order),
  )) return false

  if (!reflections.every((item) => isObject(item) &&
    isString(item.id) && isDateKey(item.date) && isString(item.biggestWin) &&
    isString(item.improvement) && isString(item.gratitude) &&
    isOptionalString(item.learning) && isOptionalString(item.notes) &&
    isTimestamp(item.createdAt) && (item.updatedAt === undefined || isTimestamp(item.updatedAt)),
  )) return false
  if (!weeklyReflections.every((item) => isObject(item) &&
    isString(item.id) && isDateKey(item.periodStart) && isDateKey(item.periodEnd) &&
    item.periodStart <= item.periodEnd && isString(item.biggestWin) &&
    isString(item.challenges) && isString(item.lessons) && isString(item.nextWeekFocus) &&
    isTimestamp(item.createdAt) && isTimestamp(item.updatedAt),
  )) return false
  if (!monthlyReflections.every((item) => isObject(item) &&
    isString(item.id) && isMonthKey(item.month) &&
    isString(item.achievements) && isString(item.challenges) && isString(item.lessons) &&
    isString(item.nextMonthFocus) && isTimestamp(item.createdAt) && isTimestamp(item.updatedAt),
  )) return false
  if (!milestones.every((item) => isObject(item) &&
    isString(item.id) && ['first-completion', 'completion-count', 'habit-streak'].includes(String(item.type)) &&
    isString(item.title) && isString(item.description) && isTimestamp(item.achievedAt) &&
    isOptionalString(item.relatedEntityId) &&
    (item.metadata === undefined || isObject(item.metadata)),
  )) return false

  if (!isUnique(habits) || !isUnique(completions) || !isUnique(tasks) || !isUnique(reflections) ||
    !isUnique(weeklyReflections) || !isUnique(monthlyReflections) || !isUnique(milestones)) return false
  const habitIds = new Set(habits.map((habit) => (habit as Record<string, unknown>).id))
  if (!milestones.every((item) => {
    const milestone = item as Record<string, unknown>
    return milestone.relatedEntityId === undefined || habitIds.has(milestone.relatedEntityId)
  })) return false
  const habitById = new Map(habits.map((habit) => {
    const item = habit as Record<string, unknown>
    return [item.id, item] as const
  }))
  const completionKeys = completions.map((completion) => {
    const item = completion as Record<string, unknown>
    return `${String(item.habitId)}:${String(item.scheduledDate)}`
  })
  if (new Set(completionKeys).size !== completionKeys.length ||
    !completions.every((item) => {
      const record = item as Record<string, unknown>
      const habit = habitById.get(record.habitId)
      if (!habit || !habitIds.has(record.habitId) || !isObject(habit.schedule)) return false
      let createdDate: string
      try {
        createdDate = localDateKey(new Date(String(habit.createdAt)), isObject(data.profile) && isString(data.profile.timezone)
          ? data.profile.timezone
          : Intl.DateTimeFormat().resolvedOptions().timeZone)
      } catch {
        return false
      }
      return String(record.scheduledDate) >= createdDate && String(record.scheduledDate) >= String(habit.schedule.startDate)
    })) return false
  if (new Set(reflections.map((item) => (item as Record<string, unknown>).date)).size !== reflections.length) return false
  if (new Set(weeklyReflections.map((item) => (item as Record<string, unknown>).periodStart)).size !== weeklyReflections.length) return false
  if (new Set(monthlyReflections.map((item) => (item as Record<string, unknown>).month)).size !== monthlyReflections.length) return false

  if (data.profile !== null) {
    const profile = data.profile
    if (
      profile.id !== 'local' ||
      !isString(profile.displayName) ||
      !isString(profile.timezone) ||
      !Array.isArray(profile.lifeAreas) || !profile.lifeAreas.every(isString) ||
      !Array.isArray(profile.goals) || !profile.goals.every(isString) ||
      !isOptionalString(profile.avatarInitials) ||
      !isOptionalString(profile.preferredLanguage) ||
      !isOptionalString(profile.wakeTime) ||
      !isOptionalString(profile.sleepTime) ||
      !isOptionalString(profile.workoutTime) ||
      (profile.availableMinutes !== undefined && (typeof profile.availableMinutes !== 'number' || !Number.isFinite(profile.availableMinutes))) ||
      (profile.dailyCommitment !== undefined && (typeof profile.dailyCommitment !== 'number' || !Number.isFinite(profile.dailyCommitment))) ||
      (profile.onboardingCompletedAt !== undefined && !isTimestamp(profile.onboardingCompletedAt)) ||
      !isTimestamp(profile.createdAt) || !isTimestamp(profile.updatedAt)
    ) return false
    try {
      new Intl.DateTimeFormat('en', { timeZone: profile.timezone })
    } catch {
      return false
    }
  }
  return true
}
