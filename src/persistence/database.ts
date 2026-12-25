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
import type {
  CelebrationRecord,
  LevelHistoryEntry,
  ProgressionEvent,
  ProgressionEventReceipt,
  ProgressionProfile,
  RewardTransaction,
  UserAchievement,
  UserQuest,
  UserUnlock,
  WorldLayout,
} from '../domain/progression/types'
import { createDefaultProgressionProfile, createDefaultWorldLayout } from '../domain/progression/types.ts'
import { processProgressionEvent as processProgressionTransition, validateWorldLayout } from '../domain/progression/engine.ts'
import { ACHIEVEMENTS, COLLECTIBLES, QUEST_DEFINITIONS, WORLD_BACKGROUNDS } from '../domain/progression/catalog.ts'
import { HABIT_CATEGORIES } from '../domain/habits/types.ts'
import { localDateKey } from '../domain/habits/scheduling.ts'

const DATABASE_NAME = 'todoom-local'
const DATABASE_VERSION = 4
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
  | 'progressionProfiles'
  | 'rewardTransactions'
  | 'progressionReceipts'
  | 'levelHistory'
  | 'userUnlocks'
  | 'userQuests'
  | 'worldLayouts'
  | 'userAchievements'
  | 'celebrationHistory'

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
      if (!db.objectStoreNames.contains('progressionProfiles')) db.createObjectStore('progressionProfiles', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('rewardTransactions')) {
        db.createObjectStore('rewardTransactions', { keyPath: 'id' }).createIndex('by-activity-date', 'activityDate')
      }
      if (!db.objectStoreNames.contains('progressionReceipts')) {
        db.createObjectStore('progressionReceipts', { keyPath: 'id' }).createIndex('by-event-id', 'eventId', { unique: true })
      }
      if (!db.objectStoreNames.contains('levelHistory')) db.createObjectStore('levelHistory', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('userUnlocks')) db.createObjectStore('userUnlocks', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('userQuests')) db.createObjectStore('userQuests', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('worldLayouts')) db.createObjectStore('worldLayouts', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('userAchievements')) db.createObjectStore('userAchievements', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('celebrationHistory')) {
        db.createObjectStore('celebrationHistory', { keyPath: 'id' }).createIndex('by-created-at', 'createdAt')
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

async function ensureProgressionDefaults(): Promise<void> {
  await transact(['progressionProfiles', 'worldLayouts'], 'readwrite', async (tx) => {
    const [profiles, layouts] = await Promise.all([
      requestResult<ProgressionProfile[]>(tx.objectStore('progressionProfiles').getAll()),
      requestResult<WorldLayout[]>(tx.objectStore('worldLayouts').getAll()),
    ])
    const writes: Promise<unknown>[] = []
    if (!profiles.length) writes.push(requestResult(tx.objectStore('progressionProfiles').put(createDefaultProgressionProfile())))
    if (!layouts.length) writes.push(requestResult(tx.objectStore('worldLayouts').put(createDefaultWorldLayout())))
    await Promise.all(writes)
  })
}

export async function loadLocalData(): Promise<LocalDataSnapshot> {
  await ensureProgressionDefaults()
  return transact(
    [
      'profile', 'habits', 'completions', 'tasks', 'reflections', 'weeklyReflections', 'monthlyReflections', 'milestones',
      'companionProfiles', 'companionMemories', 'companionInteractions', 'companionEvents', 'companionTutorials',
      'progressionProfiles', 'rewardTransactions', 'progressionReceipts', 'levelHistory', 'userUnlocks', 'userQuests',
      'worldLayouts', 'userAchievements', 'celebrationHistory',
    ],
    'readonly',
    async (tx) => {
    const [profiles, habits, completions, tasks, reflections, weeklyReflections, monthlyReflections, milestones,
      companionProfiles, companionMemories, companionInteractions, companionEvents, companionTutorials,
      progressionProfiles, rewardTransactions, progressionReceipts, levelHistory, userUnlocks, userQuests, worldLayouts,
      userAchievements, celebrationHistory] = await Promise.all([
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
      requestResult<ProgressionProfile[]>(tx.objectStore('progressionProfiles').getAll()),
      requestResult<RewardTransaction[]>(tx.objectStore('rewardTransactions').getAll()),
      requestResult<ProgressionEventReceipt[]>(tx.objectStore('progressionReceipts').getAll()),
      requestResult<LevelHistoryEntry[]>(tx.objectStore('levelHistory').getAll()),
      requestResult<UserUnlock[]>(tx.objectStore('userUnlocks').getAll()),
      requestResult<UserQuest[]>(tx.objectStore('userQuests').getAll()),
      requestResult<WorldLayout[]>(tx.objectStore('worldLayouts').getAll()),
      requestResult<UserAchievement[]>(tx.objectStore('userAchievements').getAll()),
      requestResult<CelebrationRecord[]>(tx.objectStore('celebrationHistory').getAll()),
    ])
    return {
      version: 4,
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
      progressionProfile: progressionProfiles[0] ?? createDefaultProgressionProfile(),
      rewardTransactions: rewardTransactions.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      progressionReceipts,
      levelHistory: levelHistory.sort((a, b) => a.level - b.level),
      userUnlocks,
      userQuests,
      worldLayout: worldLayouts[0] ?? createDefaultWorldLayout(),
      userAchievements,
      celebrationHistory: celebrationHistory.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    }
  })
}

export async function loadProgressionData(): Promise<Pick<LocalDataSnapshot,
  'progressionProfile' | 'rewardTransactions' | 'progressionReceipts' | 'levelHistory' | 'userUnlocks' |
  'userQuests' | 'worldLayout' | 'userAchievements' | 'celebrationHistory' | 'companionProfile'>> {
  return transact(
    [
      'progressionProfiles', 'rewardTransactions', 'progressionReceipts', 'levelHistory', 'userUnlocks', 'userQuests',
      'worldLayouts', 'userAchievements', 'celebrationHistory', 'companionProfiles',
    ],
    'readonly',
    async (tx) => {
      const [profiles, transactions, receipts, levels, unlocks, quests, worlds, achievements, celebrations, companions] = await Promise.all([
        requestResult<ProgressionProfile[]>(tx.objectStore('progressionProfiles').getAll()),
        requestResult<RewardTransaction[]>(tx.objectStore('rewardTransactions').getAll()),
        requestResult<ProgressionEventReceipt[]>(tx.objectStore('progressionReceipts').getAll()),
        requestResult<LevelHistoryEntry[]>(tx.objectStore('levelHistory').getAll()),
        requestResult<UserUnlock[]>(tx.objectStore('userUnlocks').getAll()),
        requestResult<UserQuest[]>(tx.objectStore('userQuests').getAll()),
        requestResult<WorldLayout[]>(tx.objectStore('worldLayouts').getAll()),
        requestResult<UserAchievement[]>(tx.objectStore('userAchievements').getAll()),
        requestResult<CelebrationRecord[]>(tx.objectStore('celebrationHistory').getAll()),
        requestResult<CompanionProfile[]>(tx.objectStore('companionProfiles').getAll()),
      ])
      return {
        progressionProfile: profiles[0] ?? createDefaultProgressionProfile(),
        rewardTransactions: transactions.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
        progressionReceipts: receipts,
        levelHistory: levels.sort((a, b) => a.level - b.level),
        userUnlocks: unlocks,
        userQuests: quests,
        worldLayout: worlds[0] ?? createDefaultWorldLayout(),
        userAchievements: achievements,
        celebrationHistory: celebrations.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        companionProfile: companions[0] ?? null,
      }
    },
  )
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

export async function processProgressionEvent(event: ProgressionEvent): Promise<boolean> {
  return transact(
    [
      'progressionProfiles', 'rewardTransactions', 'progressionReceipts', 'levelHistory', 'userUnlocks', 'userQuests',
      'worldLayouts', 'userAchievements', 'celebrationHistory', 'companionProfiles',
    ],
    'readwrite',
    async (tx) => {
      const [
        profiles,
        transactions,
        receipts,
        levels,
        unlocks,
        quests,
        worldLayouts,
        achievements,
        celebrations,
        companionProfiles,
      ] = await Promise.all([
        requestResult<ProgressionProfile[]>(tx.objectStore('progressionProfiles').getAll()),
        requestResult<RewardTransaction[]>(tx.objectStore('rewardTransactions').getAll()),
        requestResult<ProgressionEventReceipt[]>(tx.objectStore('progressionReceipts').getAll()),
        requestResult<LevelHistoryEntry[]>(tx.objectStore('levelHistory').getAll()),
        requestResult<UserUnlock[]>(tx.objectStore('userUnlocks').getAll()),
        requestResult<UserQuest[]>(tx.objectStore('userQuests').getAll()),
        requestResult<WorldLayout[]>(tx.objectStore('worldLayouts').getAll()),
        requestResult<UserAchievement[]>(tx.objectStore('userAchievements').getAll()),
        requestResult<CelebrationRecord[]>(tx.objectStore('celebrationHistory').getAll()),
        requestResult<CompanionProfile[]>(tx.objectStore('companionProfiles').getAll()),
      ])
      const before = {
        profile: profiles[0] ?? createDefaultProgressionProfile(),
        transactions,
        receipts,
        levelHistory: levels,
        unlocks,
        quests,
        achievements,
        celebrations,
        worldLayout: worldLayouts[0] ?? createDefaultWorldLayout(),
        companionProfile: companionProfiles[0] ?? null,
      }
      const result = processProgressionTransition({
        event,
        ...before,
      })
      if (result.duplicate) return false

      const additions = <T extends { id: string }>(previous: T[], next: T[]) => {
        const existing = new Set(previous.map((record) => record.id))
        return next.filter((record) => !existing.has(record.id))
      }
      const changedQuests = result.quests.filter((quest) => {
        const previous = quests.find((item) => item.id === quest.id)
        return !previous || JSON.stringify(previous) !== JSON.stringify(quest)
      })
      const writes: Promise<unknown>[] = [
        requestResult(tx.objectStore('progressionProfiles').put(result.profile)),
        requestResult(tx.objectStore('worldLayouts').put(result.worldLayout)),
      ]
      for (const [storeName, records] of [
        ['rewardTransactions', additions(transactions, result.transactions)],
        ['progressionReceipts', additions(receipts, result.receipts)],
        ['levelHistory', additions(levels, result.levelHistory)],
        ['userUnlocks', additions(unlocks, result.unlocks)],
        ['userQuests', changedQuests],
        ['userAchievements', additions(achievements, result.achievements)],
        ['celebrationHistory', additions(celebrations, result.celebrations)],
      ] as const) {
        const store = tx.objectStore(storeName)
        writes.push(...records.map((record) => requestResult(store.put(record))))
      }
      if (result.companionProfile) {
        writes.push(requestResult(tx.objectStore('companionProfiles').put(result.companionProfile)))
      }
      await Promise.all(writes)
      return true
    },
  )
}

export async function saveProgressionProfile(profile: ProgressionProfile): Promise<void> {
  await saveRecord('progressionProfiles', profile)
}

export async function saveProgressionQuest(quest: UserQuest): Promise<void> {
  await saveRecord('userQuests', quest)
}

export async function saveWorldLayout(layout: WorldLayout): Promise<void> {
  await transact(['worldLayouts', 'userUnlocks'], 'readwrite', async (tx) => {
    const unlocks = await requestResult<UserUnlock[]>(tx.objectStore('userUnlocks').getAll())
    if (!validateWorldLayout(layout, unlocks)) throw new Error('That world item is not unlocked yet.')
    const equippedRewards = new Set(layout.objects.map((object) => object.rewardId))
    const background = WORLD_BACKGROUNDS.find((item) => item.id === layout.backgroundId)
    if (background?.rewardId) equippedRewards.add(background.rewardId)
    await Promise.all([
      requestResult(tx.objectStore('worldLayouts').put(layout)),
      ...unlocks
        .filter((unlock) => {
          const collectible = COLLECTIBLES.find((item) => item.id === unlock.rewardId)
          return collectible?.category === 'decoration' || collectible?.category === 'background'
        })
        .map((unlock) => requestResult(
          tx.objectStore('userUnlocks').put({ ...unlock, equipped: equippedRewards.has(unlock.rewardId) }),
        )),
    ])
  })
}

export async function setRewardEquipped(rewardId: string, equipped: boolean): Promise<void> {
  await transact(['userUnlocks'], 'readwrite', async (tx) => {
    const unlocks = await requestResult<UserUnlock[]>(tx.objectStore('userUnlocks').getAll())
    const unlock = unlocks.find((item) => item.rewardId === rewardId)
    if (!unlock) throw new Error('That keepsake has not been unlocked.')
    await requestResult(tx.objectStore('userUnlocks').put({ ...unlock, equipped }))
  })
}

export async function clearProgressionData(): Promise<void> {
  const stores: StoreName[] = [
    'progressionProfiles', 'rewardTransactions', 'progressionReceipts', 'levelHistory', 'userUnlocks', 'userQuests',
    'worldLayouts', 'userAchievements', 'celebrationHistory',
  ]
  await transact([...stores, 'companionProfiles'], 'readwrite', async (tx) => {
    await Promise.all(stores.map((store) => requestResult(tx.objectStore(store).clear())))
    await requestResult(tx.objectStore('progressionProfiles').put(createDefaultProgressionProfile()))
    await requestResult(tx.objectStore('worldLayouts').put(createDefaultWorldLayout()))
    const profiles = await requestResult<CompanionProfile[]>(tx.objectStore('companionProfiles').getAll())
    const companion = profiles[0]
    if (companion) {
      await requestResult(tx.objectStore('companionProfiles').put({
        ...companion,
        evolution: { stage: 'new', source: 'future-progression' },
        updatedAt: new Date().toISOString(),
      }))
    }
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
    'progressionProfiles', 'rewardTransactions', 'progressionReceipts', 'levelHistory', 'userUnlocks', 'userQuests',
    'worldLayouts', 'userAchievements', 'celebrationHistory',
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
                      : storeName === 'progressionProfiles' ? snapshot.progressionProfile ? [snapshot.progressionProfile] : [createDefaultProgressionProfile()]
                        : storeName === 'rewardTransactions' ? snapshot.rewardTransactions ?? []
                          : storeName === 'progressionReceipts' ? snapshot.progressionReceipts ?? []
                            : storeName === 'levelHistory' ? snapshot.levelHistory ?? []
                              : storeName === 'userUnlocks' ? snapshot.userUnlocks ?? []
                                : storeName === 'userQuests' ? snapshot.userQuests ?? []
                                  : storeName === 'worldLayouts' ? snapshot.worldLayout ? [snapshot.worldLayout] : [createDefaultWorldLayout()]
                                    : storeName === 'userAchievements' ? snapshot.userAchievements ?? []
                                      : storeName === 'celebrationHistory' ? snapshot.celebrationHistory ?? []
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
    ![1, 2, 3, 4].includes(Number(data.version)) ||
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
    (Number(data.version) >= 3 && (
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
    (Number(data.version) === 4 && (
      !isObject(data.progressionProfile) ||
      !Array.isArray(data.rewardTransactions) ||
      !Array.isArray(data.progressionReceipts) ||
      !Array.isArray(data.levelHistory) ||
      !Array.isArray(data.userUnlocks) ||
      !Array.isArray(data.userQuests) ||
      !isObject(data.worldLayout) ||
      !Array.isArray(data.userAchievements) ||
      !Array.isArray(data.celebrationHistory)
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
  const rewardTransactions = Array.isArray(data.rewardTransactions) ? data.rewardTransactions : []
  const progressionReceipts = Array.isArray(data.progressionReceipts) ? data.progressionReceipts : []
  const levelHistory = Array.isArray(data.levelHistory) ? data.levelHistory : []
  const userUnlocks = Array.isArray(data.userUnlocks) ? data.userUnlocks : []
  const userQuests = Array.isArray(data.userQuests) ? data.userQuests : []
  const userAchievements = Array.isArray(data.userAchievements) ? data.userAchievements : []
  const celebrationHistory = Array.isArray(data.celebrationHistory) ? data.celebrationHistory : []
  if (![...habits, ...completions, ...tasks, ...reflections, ...weeklyReflections, ...monthlyReflections, ...milestones,
    ...companionMemories, ...companionInteractions, ...companionEvents, ...companionTutorials, ...rewardTransactions,
    ...progressionReceipts, ...levelHistory, ...userUnlocks, ...userQuests, ...userAchievements, ...celebrationHistory].every(isObject)) return false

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
      !['none', 'scarf', 'leaf-pin', 'glasses', 'halo', 'bow', 'growth-bloom', 'star-pin'].includes(String(appearance.accessory)) ||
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
      !['future-progression', 'phase4-progression'].includes(String(companionProfile.evolution.source)) ||
      !isTimestamp(companionProfile.createdAt) || !isTimestamp(companionProfile.updatedAt)
    ) return false
    if (Number(data.version) < 4 && ['growth-bloom', 'star-pin'].includes(String(appearance.accessory))) return false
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
  if (Number(data.version) === 4) {
    const progressionProfile = data.progressionProfile
    const worldLayout = data.worldLayout
    if (!isObject(progressionProfile) || !isObject(worldLayout) || !Array.isArray(worldLayout.objects)) return false
    if (
      progressionProfile.id !== 'local' ||
      typeof progressionProfile.questsEnabled !== 'boolean' ||
      !isTimestamp(progressionProfile.createdAt) || !isTimestamp(progressionProfile.updatedAt) ||
      worldLayout.id !== 'local' || !isString(worldLayout.backgroundId) || !isTimestamp(worldLayout.updatedAt)
    ) return false
    if (!rewardTransactions.every((item) =>
      isObject(item) && isString(item.id) && isString(item.eventId) &&
      ['habit', 'task', 'review', 'milestone', 'quest'].includes(String(item.sourceType)) &&
      isString(item.sourceId) && item.rewardType === 'growth-points' &&
      typeof item.amount === 'number' && Number.isSafeInteger(item.amount) && item.amount !== 0 &&
      isString(item.reason) && isDateKey(item.activityDate) && isTimestamp(item.createdAt) &&
      (item.reversalOf === undefined || isString(item.reversalOf)) &&
      (item.amount > 0 ? item.reversalOf === undefined : isString(item.reversalOf)),
    )) return false
    if (!progressionReceipts.every((item) => isObject(item) && isString(item.id) &&
      isString(item.eventId) && isTimestamp(item.processedAt))) return false
    if (!levelHistory.every((item) => isObject(item) && isString(item.id) &&
      isString(item.eventId) && Number.isInteger(item.level) && Number(item.level) >= 2 &&
      isString(item.title) && isTimestamp(item.achievedAt))) return false
    if (!userUnlocks.every((item) => isObject(item) && isString(item.id) &&
      COLLECTIBLES.some((reward) => reward.id === item.rewardId) &&
      isTimestamp(item.unlockedAt) && isString(item.sourceEventId) && typeof item.equipped === 'boolean')) return false
    if (!userQuests.every((item) => isObject(item) && isString(item.id) &&
      QUEST_DEFINITIONS.some((quest) => quest.id === item.questId) &&
      (item.periodKey === 'once' || isDateKey(item.periodKey)) &&
      Number.isInteger(item.progress) && Number(item.progress) >= 0 &&
      Number.isInteger(item.target) && Number(item.target) > 0 && Number(item.progress) <= Number(item.target) &&
      (item.contributionIds === undefined || (
        Array.isArray(item.contributionIds) &&
        item.contributionIds.every(isString) &&
        new Set(item.contributionIds).size === item.contributionIds.length
      )) &&
      ['active', 'completed', 'dismissed', 'expired'].includes(String(item.status)) &&
      isTimestamp(item.startedAt) && (item.expiresAt === undefined || isTimestamp(item.expiresAt)) &&
      (item.completedAt === undefined || isTimestamp(item.completedAt)))) return false
    if (!worldLayout.objects.every((item) => isObject(item) && isString(item.id) &&
      COLLECTIBLES.some((reward) => reward.id === item.rewardId && reward.category === 'decoration') &&
      typeof item.x === 'number' && Number.isFinite(item.x) && item.x >= 0 && item.x <= 100 &&
      typeof item.y === 'number' && Number.isFinite(item.y) && item.y >= 0 && item.y <= 100 &&
      typeof item.rotation === 'number' && Number.isFinite(item.rotation) && item.rotation >= -180 && item.rotation <= 180)) return false
    const validBackground = WORLD_BACKGROUNDS.some((item) => item.id === worldLayout.backgroundId)
    if (!validBackground) return false
    if (!userAchievements.every((item) => isObject(item) && isString(item.id) &&
      ACHIEVEMENTS.some((achievement) => achievement.id === item.achievementId) &&
      isTimestamp(item.achievedAt) && isString(item.sourceEventId))) return false
    if (!celebrationHistory.every((item) => isObject(item) && isString(item.id) &&
      isString(item.eventId) && ['micro', 'medium', 'major'].includes(String(item.type)) &&
      isString(item.title) && isString(item.description) && isTimestamp(item.createdAt) &&
      (item.dismissedAt === undefined || isTimestamp(item.dismissedAt)))) return false
  }

  if (!isUnique(habits) || !isUnique(completions) || !isUnique(tasks) || !isUnique(reflections) ||
    !isUnique(weeklyReflections) || !isUnique(monthlyReflections) || !isUnique(milestones) ||
    !isUnique(companionMemories) || !isUnique(companionInteractions) || !isUnique(companionEvents) ||
    !isUnique(companionTutorials) || !isUnique(rewardTransactions) || !isUnique(progressionReceipts) ||
    !isUnique(levelHistory) || !isUnique(userUnlocks) || !isUnique(userQuests) ||
    !isUnique(userAchievements) || !isUnique(celebrationHistory)) return false
  if (Number(data.version) === 4) {
    const rewardIds = userUnlocks.map((item) => (item as Record<string, unknown>).rewardId)
    const receiptEventIds = progressionReceipts.map((item) => (item as Record<string, unknown>).eventId)
    const eventIds = new Set(receiptEventIds)
    const transactionIds = new Set(rewardTransactions.map((item) => (item as Record<string, unknown>).id))
    const reversals = rewardTransactions
      .map((item) => item as Record<string, unknown>)
      .filter((item) => item.reversalOf !== undefined)
    if (new Set(rewardIds).size !== rewardIds.length ||
      eventIds.size !== receiptEventIds.length ||
      new Set(levelHistory.map((item) => (item as Record<string, unknown>).level)).size !== levelHistory.length ||
      new Set(reversals.map((item) => item.reversalOf)).size !== reversals.length ||
      !rewardTransactions.every((item) => {
        const transaction = item as Record<string, unknown>
        return eventIds.has(transaction.eventId) &&
          (transaction.reversalOf === undefined || (
            transactionIds.has(transaction.reversalOf) &&
            rewardTransactions.some((original) => {
              const record = original as Record<string, unknown>
              return record.id === transaction.reversalOf &&
                typeof record.amount === 'number' && typeof transaction.amount === 'number' &&
                record.amount === -transaction.amount &&
                record.amount > 0 &&
                record.sourceType === transaction.sourceType &&
                record.sourceId === transaction.sourceId
            })
          ))
      }) ||
      !levelHistory.every((item) => eventIds.has((item as Record<string, unknown>).eventId)) ||
      !userUnlocks.every((item) => eventIds.has((item as Record<string, unknown>).sourceEventId)) ||
      !userAchievements.every((item) => eventIds.has((item as Record<string, unknown>).sourceEventId)) ||
      !celebrationHistory.every((item) => eventIds.has((item as Record<string, unknown>).eventId))) return false
    const world = data.worldLayout as Record<string, unknown>
    const availableRewards = new Set(rewardIds)
    const worldObjects = world.objects as Record<string, unknown>[]
    const worldBackground = WORLD_BACKGROUNDS.find((item) => item.id === world.backgroundId)
    const companion = data.companionProfile
    if (isObject(companion) && isObject(companion.appearance)) {
      const accessoryReward = companion.appearance.accessory === 'growth-bloom'
        ? 'growth-bloom'
        : companion.appearance.accessory === 'star-pin' ? 'star-pin' : undefined
      if (accessoryReward && !availableRewards.has(accessoryReward)) return false
    }
    if (worldBackground?.rewardId && !availableRewards.has(worldBackground.rewardId)) return false
    if (!worldObjects.every((item) => availableRewards.has(item.rewardId))) return false
  }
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
