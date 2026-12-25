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
import type {
  CompanionEvent,
  CompanionInteraction,
  CompanionMemory,
  CompanionProfile,
  CompanionTutorialRecord,
} from '../domain/companion/types'
import { HABIT_CATEGORIES } from '../domain/habits/types.ts'
import { localDateKey } from '../domain/habits/scheduling.ts'

const DATABASE_NAME = 'todoom-local'
const DATABASE_VERSION = 3
type StoreName =
  | 'profile'
  | 'habits'
  | 'completions'
  | 'tasks'
  | 'reflections'
  | 'weeklyReflections'
  | 'monthlyReflections'
  | 'milestones'
  | 'companionProfiles'
  | 'companionMemories'
  | 'companionInteractions'
  | 'companionEvents'
  | 'companionTutorials'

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
      if (!db.objectStoreNames.contains('companionProfiles')) db.createObjectStore('companionProfiles', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('companionMemories')) {
        db.createObjectStore('companionMemories', { keyPath: 'id' }).createIndex('by-created-at', 'createdAt')
      }
      if (!db.objectStoreNames.contains('companionInteractions')) {
        db.createObjectStore('companionInteractions', { keyPath: 'id' }).createIndex('by-created-at', 'createdAt')
      }
      if (!db.objectStoreNames.contains('companionEvents')) {
        db.createObjectStore('companionEvents', { keyPath: 'id' }).createIndex('by-created-at', 'createdAt')
      }
      if (!db.objectStoreNames.contains('companionTutorials')) {
        db.createObjectStore('companionTutorials', { keyPath: 'id' }).createIndex('by-tutorial-id', 'tutorialId', { unique: true })
      }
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
    [
      'profile', 'habits', 'completions', 'tasks', 'reflections', 'weeklyReflections', 'monthlyReflections', 'milestones',
      'companionProfiles', 'companionMemories', 'companionInteractions', 'companionEvents', 'companionTutorials',
    ],
    'readonly',
    async (tx) => {
    const [profiles, habits, completions, tasks, reflections, weeklyReflections, monthlyReflections, milestones,
      companionProfiles, companionMemories, companionInteractions, companionEvents, companionTutorials] = await Promise.all([
      requestResult<UserProfile[]>(tx.objectStore('profile').getAll()),
      requestResult<Habit[]>(tx.objectStore('habits').getAll()),
      requestResult<HabitCompletion[]>(tx.objectStore('completions').getAll()),
      requestResult<Task[]>(tx.objectStore('tasks').getAll()),
      requestResult<DailyReflection[]>(tx.objectStore('reflections').getAll()),
      requestResult<WeeklyReflection[]>(tx.objectStore('weeklyReflections').getAll()),
      requestResult<MonthlyReflection[]>(tx.objectStore('monthlyReflections').getAll()),
      requestResult<PersonalMilestone[]>(tx.objectStore('milestones').getAll()),
      requestResult<CompanionProfile[]>(tx.objectStore('companionProfiles').getAll()),
      requestResult<CompanionMemory[]>(tx.objectStore('companionMemories').getAll()),
      requestResult<CompanionInteraction[]>(tx.objectStore('companionInteractions').getAll()),
      requestResult<CompanionEvent[]>(tx.objectStore('companionEvents').getAll()),
      requestResult<CompanionTutorialRecord[]>(tx.objectStore('companionTutorials').getAll()),
    ])
    return {
      version: 3,
      exportedAt: new Date().toISOString(),
      profile: profiles[0] ?? null,
      habits: habits.sort((a, b) => a.order - b.order),
      completions,
      tasks: tasks.sort((a, b) => a.order - b.order),
      reflections,
      weeklyReflections,
      monthlyReflections,
      milestones,
      companionProfile: companionProfiles[0] ?? null,
      companionMemories,
      companionInteractions: companionInteractions.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      companionEvents: companionEvents.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      companionTutorials,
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

export async function saveCompanionActivity(
  event: CompanionEvent,
  interaction: CompanionInteraction | null,
  memory: CompanionMemory | null,
): Promise<void> {
  const stores: StoreName[] = ['companionEvents']
  if (interaction) stores.push('companionInteractions')
  if (memory) stores.push('companionMemories')
  await transact(stores, 'readwrite', async (tx) => {
    const writes = [requestResult(tx.objectStore('companionEvents').put(event))]
    if (interaction) writes.push(requestResult(tx.objectStore('companionInteractions').put(interaction)))
    if (memory) writes.push(requestResult(tx.objectStore('companionMemories').put(memory)))
    await Promise.all(writes)
    const [events, interactions] = await Promise.all([
      requestResult<CompanionEvent[]>(tx.objectStore('companionEvents').getAll()),
      interaction
        ? requestResult<CompanionInteraction[]>(tx.objectStore('companionInteractions').getAll())
        : Promise.resolve([]),
    ])
    const staleEvents = events.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(250)
    const staleInteractions = interactions.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(100)
    await Promise.all([
      ...staleEvents.map((item) => requestResult(tx.objectStore('companionEvents').delete(item.id))),
      ...staleInteractions.map((item) => requestResult(tx.objectStore('companionInteractions').delete(item.id))),
    ])
  })
}

export async function clearCompanionMemories(): Promise<void> {
  await transact(['companionMemories'], 'readwrite', (tx) =>
    requestResult(tx.objectStore('companionMemories').clear()).then(() => undefined),
  )
}

export async function clearCompanionHistory(): Promise<void> {
  await transact(['companionEvents', 'companionInteractions'], 'readwrite', async (tx) => {
    await Promise.all([
      requestResult(tx.objectStore('companionEvents').clear()),
      requestResult(tx.objectStore('companionInteractions').clear()),
    ])
  })
}

export async function replaceLocalData(snapshot: LocalDataSnapshot): Promise<void> {
  const stores: StoreName[] = [
    'profile', 'habits', 'completions', 'tasks', 'reflections', 'weeklyReflections', 'monthlyReflections', 'milestones',
    'companionProfiles', 'companionMemories', 'companionInteractions', 'companionEvents', 'companionTutorials',
  ]
  await transact(stores, 'readwrite', async (tx) => {
    for (const storeName of stores) {
      const store = tx.objectStore(storeName)
      await requestResult(store.clear())
      const records: object[] = storeName === 'profile'
        ? snapshot.profile ? [snapshot.profile] : []
        : storeName === 'companionProfiles' ? snapshot.companionProfile ? [snapshot.companionProfile] : []
        : storeName === 'weeklyReflections' ? snapshot.weeklyReflections ?? []
          : storeName === 'monthlyReflections' ? snapshot.monthlyReflections ?? []
            : storeName === 'milestones' ? snapshot.milestones ?? []
              : storeName === 'companionMemories' ? snapshot.companionMemories ?? []
                : storeName === 'companionInteractions' ? snapshot.companionInteractions ?? []
                  : storeName === 'companionEvents' ? snapshot.companionEvents ?? []
                    : storeName === 'companionTutorials' ? snapshot.companionTutorials ?? []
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
    ![1, 2, 3].includes(Number(data.version)) ||
    !isTimestamp(data.exportedAt) ||
    !Array.isArray(data.habits) ||
    !Array.isArray(data.completions) ||
    !Array.isArray(data.tasks) ||
    !Array.isArray(data.reflections) ||
    (Number(data.version) >= 2 && (!Array.isArray(data.weeklyReflections) || !Array.isArray(data.monthlyReflections) || !Array.isArray(data.milestones))) ||
    (data.version === 1 && (
      (data.weeklyReflections !== undefined && !Array.isArray(data.weeklyReflections)) ||
      (data.monthlyReflections !== undefined && !Array.isArray(data.monthlyReflections)) ||
      (data.milestones !== undefined && !Array.isArray(data.milestones))
    )) ||
    (data.version === 3 && (
      !(data.companionProfile === null || isObject(data.companionProfile)) ||
      !Array.isArray(data.companionMemories) ||
      !Array.isArray(data.companionInteractions) ||
      !Array.isArray(data.companionEvents) ||
      !Array.isArray(data.companionTutorials)
    )) ||
    (Number(data.version) < 3 && (
      (data.companionProfile !== undefined && data.companionProfile !== null && !isObject(data.companionProfile)) ||
      (data.companionMemories !== undefined && !Array.isArray(data.companionMemories)) ||
      (data.companionInteractions !== undefined && !Array.isArray(data.companionInteractions)) ||
      (data.companionEvents !== undefined && !Array.isArray(data.companionEvents)) ||
      (data.companionTutorials !== undefined && !Array.isArray(data.companionTutorials))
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
  const companionMemories = Array.isArray(data.companionMemories) ? data.companionMemories : []
  const companionInteractions = Array.isArray(data.companionInteractions) ? data.companionInteractions : []
  const companionEvents = Array.isArray(data.companionEvents) ? data.companionEvents : []
  const companionTutorials = Array.isArray(data.companionTutorials) ? data.companionTutorials : []
  if (![...habits, ...completions, ...tasks, ...reflections, ...weeklyReflections, ...monthlyReflections, ...milestones,
    ...companionMemories, ...companionInteractions, ...companionEvents, ...companionTutorials].every(isObject)) return false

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

  const companionProfile = data.companionProfile
  if (companionProfile !== undefined && companionProfile !== null) {
    if (!isObject(companionProfile) || !isObject(companionProfile.appearance) ||
      !isObject(companionProfile.personalitySettings) || !isObject(companionProfile.interactionSettings) ||
      !isObject(companionProfile.evolution)) return false
    const appearance = companionProfile.appearance
    const personality = companionProfile.personalitySettings
    const interaction = companionProfile.interactionSettings
    if (
      companionProfile.id !== 'local' ||
      !['fox', 'bunny', 'cat', 'bear', 'panda', 'penguin', 'robot', 'orb', 'cyber-fox', 'raven', 'dragon', 'wanderer'].includes(String(companionProfile.characterId)) ||
      !isString(companionProfile.name) || companionProfile.name.trim().length === 0 ||
      !/^#[\da-f]{6}$/i.test(String(appearance.bodyColor)) || !/^#[\da-f]{6}$/i.test(String(appearance.accentColor)) ||
      !['soft', 'bright', 'focused'].includes(String(appearance.eyeStyle)) ||
      !['none', 'scarf', 'leaf-pin', 'glasses', 'halo', 'bow'].includes(String(appearance.accessory)) ||
      !['none', 'garden', 'dusk', 'orbit'].includes(String(appearance.background)) ||
      !['cheerful', 'calm', 'funny', 'strict', 'wise', 'playful'].includes(String(companionProfile.personalityPreset)) ||
      !['none', 'occasional', 'frequent'].includes(String(personality.humor)) ||
      !['subtle', 'balanced', 'expressive'].includes(String(personality.encouragement)) ||
      (personality.celebration !== undefined && !['subtle', 'balanced', 'expressive'].includes(String(personality.celebration))) ||
      !['gentle', 'direct', 'strict'].includes(String(personality.reminders)) ||
      !['short', 'balanced', 'detailed'].includes(String(personality.communication)) ||
      !['minimal', 'balanced', 'frequent'].includes(String(interaction.frequency)) ||
      !['enabled', 'muted', 'contextualMessages', 'animationsEnabled', 'memoryEnabled', 'tutorialsEnabled'].every((key) => typeof interaction[key] === 'boolean') ||
      !['new', 'familiar', 'growing', 'experienced'].includes(String(companionProfile.evolution.stage)) ||
      companionProfile.evolution.source !== 'future-progression' ||
      !isTimestamp(companionProfile.createdAt) || !isTimestamp(companionProfile.updatedAt)
    ) return false
  }
  if (!companionEvents.every((item) => isObject(item) && isString(item.id) && isString(item.eventType) &&
    isObject(item.context) && isTimestamp(item.createdAt) && (item.processedAt === undefined || isTimestamp(item.processedAt)) &&
    isOptionalString(item.entityId))) return false
  if (!companionInteractions.every((item) => isObject(item) && isString(item.id) && isString(item.eventId) &&
    isString(item.message) && ['idle', 'happy', 'excited', 'thinking', 'curious', 'celebrating', 'sleepy', 'sad', 'supportive', 'confused'].includes(String(item.expression)) &&
    isTimestamp(item.createdAt) && (item.dismissedAt === undefined || isTimestamp(item.dismissedAt)))) return false
  if (!companionMemories.every((item) => isObject(item) && isString(item.id) &&
    ['preference', 'habit-context', 'progress', 'interaction'].includes(String(item.category)) &&
    isString(item.key) && isString(item.value) && isString(item.sourceEventId) &&
    isOptionalString(item.relatedEntityId) && isTimestamp(item.createdAt) && isTimestamp(item.lastAccessedAt))) return false
  if (!companionTutorials.every((item) => isObject(item) && isString(item.id) &&
    isString(item.tutorialId) && ['completed', 'dismissed'].includes(String(item.status)) &&
    isTimestamp(item.updatedAt))) return false

  if (!isUnique(habits) || !isUnique(completions) || !isUnique(tasks) || !isUnique(reflections) ||
    !isUnique(weeklyReflections) || !isUnique(monthlyReflections) || !isUnique(milestones) ||
    !isUnique(companionMemories) || !isUnique(companionInteractions) || !isUnique(companionEvents) ||
    !isUnique(companionTutorials)) return false
  const eventIds = new Set(companionEvents.map((item) => (item as Record<string, unknown>).id))
  if (!companionInteractions.every((item) => eventIds.has((item as Record<string, unknown>).eventId))) return false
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
