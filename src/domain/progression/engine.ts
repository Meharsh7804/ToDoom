import type { CompanionProfile } from '../companion/types'
import {
  ACHIEVEMENTS,
  COLLECTIBLES,
  DEFAULT_WORLD_BACKGROUND,
  LEVEL_DEFINITIONS,
  QUEST_DEFINITIONS,
  REWARD_RULES,
  WORLD_BACKGROUNDS,
  WORLD_STAGES,
} from './catalog.ts'
import type {
  AchievementDefinition,
  CelebrationRecord,
  CollectibleDefinition,
  ProgressionEvent,
  ProgressionProfile,
  ProgressionSnapshot,
  RewardTransaction,
  UserAchievement,
  UserQuest,
  UserUnlock,
  WorldLayout,
} from './types.ts'
import { createDefaultProgressionProfile, createDefaultWorldLayout } from './types.ts'

export interface LevelState {
  level: number
  title: string
  points: number
  pointsInLevel: number
  pointsToNextLevel: number
  nextLevelAt: number | null
  progress: number
}

export interface ProgressionTransitionInput {
  event: ProgressionEvent
  now?: string
  profile: ProgressionProfile
  transactions: RewardTransaction[]
  receipts: ProgressionSnapshot['progressionReceipts']
  levelHistory: ProgressionSnapshot['levelHistory']
  unlocks: UserUnlock[]
  quests: UserQuest[]
  achievements: UserAchievement[]
  celebrations: CelebrationRecord[]
  worldLayout: WorldLayout
  companionProfile: CompanionProfile | null
}

export interface ProgressionTransitionResult {
  profile: ProgressionProfile
  transactions: RewardTransaction[]
  receipts: ProgressionSnapshot['progressionReceipts']
  levelHistory: ProgressionSnapshot['levelHistory']
  unlocks: UserUnlock[]
  quests: UserQuest[]
  achievements: UserAchievement[]
  celebrations: CelebrationRecord[]
  worldLayout: WorldLayout
  companionProfile: CompanionProfile | null
  duplicate: boolean
}

const DAY_MILLISECONDS = 24 * 60 * 60 * 1000

function dateKeyFromTimestamp(value: string): string {
  return value.slice(0, 10)
}

export function getLevelState(points: number): LevelState {
  const safePoints = Math.max(0, Math.floor(points))
  const fixedLevel = [...LEVEL_DEFINITIONS].reverse().find((definition) => safePoints >= definition.requiredPoints)
  const level = fixedLevel ? fixedLevel.level + Math.floor((safePoints - fixedLevel.requiredPoints) / 600) : 1
  const definition = LEVEL_DEFINITIONS.find((item) => item.level === level)
  const fallbackTitle = LEVEL_DEFINITIONS[LEVEL_DEFINITIONS.length - 1].title
  const currentThreshold = definition?.requiredPoints ?? 1400 + (level - 8) * 600
  const nextLevelAt = level < LEVEL_DEFINITIONS.length ? LEVEL_DEFINITIONS[level].requiredPoints : currentThreshold + 600
  const pointsInLevel = safePoints - currentThreshold
  const pointsToNextLevel = nextLevelAt - currentThreshold

  return {
    level,
    title: definition?.title ?? fallbackTitle,
    points: safePoints,
    pointsInLevel,
    pointsToNextLevel,
    nextLevelAt,
    progress: Math.max(0, Math.min(1, pointsInLevel / pointsToNextLevel)),
  }
}

export function getTotalGrowthPoints(transactions: readonly RewardTransaction[]): number {
  return Math.max(0, transactions.reduce((total, transaction) => total + transaction.amount, 0))
}

export function getWorldStage(level: number) {
  return [...WORLD_STAGES].reverse().find((stage) => level >= stage.minimumLevel) ?? WORLD_STAGES[0]
}

export function getWorldStageProgress(level: number): number {
  const current = getWorldStage(level)
  const index = WORLD_STAGES.findIndex((stage) => stage.id === current.id)
  const next = WORLD_STAGES[index + 1]
  if (!next) return 1
  const currentLevel = current.minimumLevel
  return Math.max(0, Math.min(1, (level - currentLevel) / (next.minimumLevel - currentLevel)))
}

export function getProgressionEvolutionStage(level: number): CompanionProfile['evolution']['stage'] {
  if (level >= 6) return 'experienced'
  if (level >= 4) return 'growing'
  if (level >= 2) return 'familiar'
  return 'new'
}

export function createQuestInstance(
  questId: string,
  now = new Date().toISOString(),
  activityDate = dateKeyFromTimestamp(now),
): UserQuest | null {
  const definition = QUEST_DEFINITIONS.find((quest) => quest.id === questId)
  if (!definition) return null
  const date = new Date(`${activityDate}T00:00:00.000Z`)
  let periodKey = 'once'
  let expiresAt: string | undefined
  if (definition.period === 'daily') {
    periodKey = activityDate
    expiresAt = new Date(date.getTime() + DAY_MILLISECONDS).toISOString()
  } else if (definition.period === 'weekly') {
    const mondayOffset = (date.getUTCDay() + 6) % 7
    const monday = new Date(date.getTime() - mondayOffset * DAY_MILLISECONDS)
    const nextMonday = new Date(monday.getTime() + 7 * DAY_MILLISECONDS)
    periodKey = monday.toISOString().slice(0, 10)
    expiresAt = nextMonday.toISOString()
  }
  return {
    id: `${questId}:${periodKey}`,
    questId,
    periodKey,
    progress: 0,
    target: definition.target,
    contributionIds: [],
    status: 'active',
    startedAt: now,
    expiresAt,
  }
}

export function canEquipCollectible(rewardId: string, unlocks: readonly UserUnlock[]): boolean {
  return unlocks.some((unlock) => unlock.rewardId === rewardId)
}

export function validateWorldLayout(layout: WorldLayout, unlocks: readonly UserUnlock[]): boolean {
  const backgroundIsAvailable = WORLD_BACKGROUNDS.some(
    (background) =>
      background.id === layout.backgroundId &&
      (background.unlockedByDefault || (background.rewardId && canEquipCollectible(background.rewardId, unlocks))),
  )
  if (!backgroundIsAvailable) return false
  if (
    new Set(layout.objects.map((object) => object.id)).size !== layout.objects.length ||
    new Set(layout.objects.map((object) => object.rewardId)).size !== layout.objects.length
  ) return false

  return layout.objects.every((object) => {
    const collectible = COLLECTIBLES.find((item) => item.id === object.rewardId)
    return collectible?.category === 'decoration' &&
      canEquipCollectible(object.rewardId, unlocks) &&
      Number.isFinite(object.x) && object.x >= 0 && object.x <= 100 &&
      Number.isFinite(object.y) && object.y >= 0 && object.y <= 100 &&
      Number.isFinite(object.rotation) && object.rotation >= -180 && object.rotation <= 180
  })
}

function getHabitActivityCount(transactions: readonly RewardTransaction[]): number {
  const reversed = new Set(transactions.filter((transaction) => transaction.reversalOf).map((transaction) => transaction.reversalOf))
  return transactions.filter(
    (transaction) => transaction.sourceType === 'habit' && transaction.amount > 0 && !reversed.has(transaction.id),
  ).length
}

function createActivityTransaction(
  event: ProgressionEvent,
  sourceType: RewardTransaction['sourceType'],
  sourceId: string,
  amount: number,
  reason: string,
  activityDate: string,
  now: string,
  id?: string,
): RewardTransaction {
  return {
    id: id ?? `activity:${sourceType}:${sourceId}`,
    eventId: event.id,
    sourceType,
    sourceId,
    rewardType: 'growth-points',
    amount,
    reason,
    activityDate,
    createdAt: now,
  }
}

function activityReward(
  event: ProgressionEvent,
  transactions: readonly RewardTransaction[],
  now: string,
): RewardTransaction | null {
  const activityDate = event.context.activityDate ?? dateKeyFromTimestamp(event.createdAt)
  if (event.eventType === 'HABIT_COMPLETED' && event.entityId) {
    const sourceId = `${event.entityId}:${activityDate}`
    const priorRewards = transactions.filter((transaction) =>
      transaction.sourceType === 'habit' && transaction.sourceId === sourceId && transaction.amount > 0,
    )
    const reversedIds = new Set(transactions.filter((transaction) => transaction.reversalOf).map((transaction) => transaction.reversalOf))
    if (priorRewards.some((transaction) => !reversedIds.has(transaction.id))) return null
    const isMinimum = event.context.completionTier === 'minimum'
    const amount = isMinimum ? REWARD_RULES.habitMinimum : REWARD_RULES.habitTarget
    return createActivityTransaction(
      event,
      'habit',
      sourceId,
      amount,
      isMinimum ? 'Completed a habit minimum action' : 'Completed a habit target',
      activityDate,
      now,
      priorRewards.length ? `restoration:habit:${event.id}` : undefined,
    )
  }

  if (event.eventType === 'TASK_COMPLETED' && event.entityId) {
    const sourceId = event.entityId
    const priorRewards = transactions.filter((transaction) =>
      transaction.sourceType === 'task' && transaction.sourceId === sourceId && transaction.amount > 0,
    )
    const reversedIds = new Set(transactions.filter((transaction) => transaction.reversalOf).map((transaction) => transaction.reversalOf))
    if (priorRewards.some((transaction) => !reversedIds.has(transaction.id))) return null
    const pointsAlreadyEarned = transactions
      .filter((transaction) => transaction.sourceType === 'task' && transaction.activityDate === activityDate)
      .reduce((total, transaction) => total + transaction.amount, 0)
    if (pointsAlreadyEarned >= REWARD_RULES.taskDailyCap) return null
    const priority = event.context.taskPriority
    const amount = priority === 'critical' ? REWARD_RULES.taskCritical : priority === 'high' ? REWARD_RULES.taskHigh : REWARD_RULES.taskNormal
    const cappedAmount = priorRewards.length
      ? priorRewards[priorRewards.length - 1].amount
      : Math.min(amount, REWARD_RULES.taskDailyCap - pointsAlreadyEarned)
    return createActivityTransaction(
      event,
      'task',
      sourceId,
      cappedAmount,
      'Completed a planned task',
      activityDate,
      now,
      priorRewards.length ? `restoration:task:${event.id}` : undefined,
    )
  }

  if (event.eventType === 'WEEKLY_REVIEW_COMPLETED' || event.eventType === 'MONTHLY_REVIEW_COMPLETED') {
    const sourceType = 'review'
    const sourceId = `${event.eventType}:${activityDate}`
    if (transactions.some((transaction) => transaction.id === `activity:review:${sourceId}`)) return null
    const amount = event.eventType === 'WEEKLY_REVIEW_COMPLETED' ? REWARD_RULES.weeklyReview : REWARD_RULES.monthlyReview
    return createActivityTransaction(event, sourceType, sourceId, amount, 'Completed a personal reflection', activityDate, now)
  }

  if (event.eventType === 'PERSONAL_RECORD_ACHIEVED' && event.entityId) {
    const sourceId = event.entityId
    if (transactions.some((transaction) => transaction.id === `activity:milestone:${sourceId}`)) return null
    return createActivityTransaction(
      event,
      'milestone',
      sourceId,
      REWARD_RULES.personalMilestone,
      'Reached a personal milestone',
      activityDate,
      now,
    )
  }

  if (event.eventType === 'HABIT_STREAK_MILESTONE' && event.entityId) {
    const streak = event.context.streak ?? 0
    const bonus = REWARD_RULES.streakBonus[streak as keyof typeof REWARD_RULES.streakBonus]
    if (!bonus) return null
    const sourceId = `${event.entityId}:${streak}`
    if (transactions.some((transaction) => transaction.id === `activity:milestone:${sourceId}`)) return null
    return createActivityTransaction(event, 'milestone', sourceId, bonus, `${streak}-day habit streak`, activityDate, now)
  }
  return null
}

function createReversal(event: ProgressionEvent, transactions: RewardTransaction[], now: string): RewardTransaction | null {
  if ((event.eventType !== 'HABIT_UNDONE' && event.eventType !== 'TASK_UNDONE') || !event.entityId) return null
  const activityDate = event.context.activityDate ?? dateKeyFromTimestamp(event.createdAt)
  const type = event.eventType === 'HABIT_UNDONE' ? 'habit' : 'task'
  const sourceId = type === 'habit' ? `${event.entityId}:${activityDate}` : event.entityId
  const reversedIds = new Set(transactions.filter((transaction) => transaction.reversalOf).map((transaction) => transaction.reversalOf))
  const original = [...transactions].reverse().find(
    (transaction) =>
      transaction.sourceType === type &&
      transaction.sourceId === sourceId &&
      transaction.amount > 0 &&
      !reversedIds.has(transaction.id),
  )
  if (!original) return null
  return {
    id: `reversal:${original.id}`,
    eventId: event.id,
    sourceType: type,
    sourceId,
    rewardType: 'growth-points',
    amount: -original.amount,
    reason: 'Reversed an undone completion',
    activityDate,
    createdAt: now,
    reversalOf: original.id,
  }
}

function isQuestEvent(objectiveType: UserQuest['questId'], eventType: ProgressionEvent['eventType']): boolean {
  const definition = QUEST_DEFINITIONS.find((quest) => quest.id === objectiveType)
  if (!definition) return false
  if (definition.objectiveType === 'habit-completions' || definition.objectiveType === 'personal-habit-completions') {
    return eventType === 'HABIT_COMPLETED' || eventType === 'HABIT_UNDONE'
  }
  if (definition.objectiveType === 'task-completions') return eventType === 'TASK_COMPLETED' || eventType === 'TASK_UNDONE'
  if (definition.objectiveType === 'weekly-review') return eventType === 'WEEKLY_REVIEW_COMPLETED'
  if (definition.objectiveType === 'monthly-review') return eventType === 'MONTHLY_REVIEW_COMPLETED'
  return false
}

function questContributionId(event: ProgressionEvent): string | undefined {
  if (!event.entityId) return undefined
  const activityDate = event.context.activityDate ?? dateKeyFromTimestamp(event.createdAt)
  if (event.eventType === 'HABIT_COMPLETED' || event.eventType === 'HABIT_UNDONE') {
    return `habit:${event.entityId}:${activityDate}`
  }
  if (event.eventType === 'TASK_COMPLETED' || event.eventType === 'TASK_UNDONE') {
    return `task:${event.entityId}`
  }
  return undefined
}

function reverseQuestReward(
  event: ProgressionEvent,
  quest: UserQuest,
  transactions: RewardTransaction[],
  activityDate: string,
  now: string,
): void {
  const reversedIds = new Set(transactions.filter((transaction) => transaction.reversalOf).map((transaction) => transaction.reversalOf))
  const original = [...transactions].reverse().find((transaction) =>
    transaction.sourceType === 'quest' &&
    transaction.sourceId === quest.id &&
    transaction.amount > 0 &&
    !reversedIds.has(transaction.id),
  )
  if (!original) return
  transactions.push({
    id: `reversal:${original.id}`,
    eventId: event.id,
    sourceType: 'quest',
    sourceId: quest.id,
    rewardType: 'growth-points',
    amount: -original.amount,
    reason: 'Reversed an undone quest activity',
    activityDate,
    createdAt: now,
    reversalOf: original.id,
  })
}

function updateQuests(
  event: ProgressionEvent,
  quests: UserQuest[],
  transactions: RewardTransaction[],
  now: string,
  enabled: boolean,
): { quests: UserQuest[]; transactions: RewardTransaction[] } {
  let nextTransactions = [...transactions]
  const activityDate = event.context.activityDate ?? dateKeyFromTimestamp(event.createdAt)
  const isUndo = event.eventType === 'HABIT_UNDONE' || event.eventType === 'TASK_UNDONE'
  if (!enabled && !isUndo) return { quests, transactions }
  const updated = quests.map((quest) => {
    const definition = QUEST_DEFINITIONS.find((item) => item.id === quest.questId)
    if (!definition || !['active', 'completed'].includes(quest.status)) return quest
    if (!isUndo && quest.status === 'active' && definition.period === 'daily' && activityDate > quest.periodKey) {
      return { ...quest, status: 'expired' as const }
    }
    if (!isUndo && quest.status === 'active' && definition.period === 'weekly' &&
      activityDate > quest.periodKey &&
      createQuestInstance(definition.id, event.createdAt, activityDate)?.periodKey !== quest.periodKey) {
      return { ...quest, status: 'expired' as const }
    }
    if (!isQuestEvent(quest.questId, event.eventType)) return quest
    if (definition.period === 'daily' && quest.periodKey !== activityDate) return quest
    if (definition.period === 'weekly' && createQuestInstance(definition.id, event.createdAt, activityDate)?.periodKey !== quest.periodKey) return quest

    const contributionId = questContributionId(event)
    if (!contributionId) return quest
    const contributionIds = quest.contributionIds ?? []
    if (isUndo) {
      if (!contributionIds.includes(contributionId)) return quest
      const nextContributionIds = contributionIds.filter((id) => id !== contributionId)
      const progress = Math.max(0, Math.min(quest.target, quest.progress - 1))
      const completed = progress >= quest.target
      if (quest.status === 'completed' && !completed) {
        reverseQuestReward(event, quest, nextTransactions, activityDate, now)
      }
      const periodKey = createQuestInstance(definition.id, now, dateKeyFromTimestamp(now))?.periodKey
      const expired = periodKey !== quest.periodKey
      const status: UserQuest['status'] = completed ? 'completed' : expired ? 'expired' : 'active'
      return {
        ...quest,
        progress,
        contributionIds: nextContributionIds,
        status,
        completedAt: completed ? quest.completedAt : undefined,
      }
    }

    if (quest.status !== 'active' || event.createdAt < quest.startedAt || contributionIds.includes(contributionId)) {
      return quest
    }
    const nextContributionIds = [...contributionIds, contributionId]
    const progress = Math.min(quest.target, quest.progress + 1)
    if (progress < quest.target) {
      return { ...quest, progress, contributionIds: nextContributionIds }
    }

    const completedQuest = {
      ...quest,
      progress,
      contributionIds: nextContributionIds,
      status: 'completed' as const,
      completedAt: now,
    }
    const transactionId = `activity:quest:${quest.id}:${event.id}`
    if (!nextTransactions.some((transaction) => transaction.id === transactionId)) {
      nextTransactions.push({
        id: transactionId,
        eventId: event.id,
        sourceType: 'quest',
        sourceId: quest.id,
        rewardType: 'growth-points',
        amount: definition.rewardPoints,
        reason: `Completed quest: ${definition.title}`,
        activityDate,
        createdAt: now,
      })
    }
    return completedQuest
  })
  return { quests: updated, transactions: nextTransactions }
}

function eligibleUnlocks(event: ProgressionEvent, points: number, habitCount: number): CollectibleDefinition[] {
  return COLLECTIBLES.filter((item) => {
    const condition = item.unlockCondition
    if (condition.type === 'level') return points >= (LEVEL_DEFINITIONS.find((level) => level.level === condition.level)?.requiredPoints ?? Infinity)
    if (condition.type === 'habit-count') return habitCount >= condition.count
    if (condition.type === 'streak') return event.eventType === 'HABIT_STREAK_MILESTONE' && (event.context.streak ?? 0) >= condition.days
    if (condition.type === 'weekly-review') return event.eventType === 'WEEKLY_REVIEW_COMPLETED'
    if (condition.type === 'monthly-review') return event.eventType === 'MONTHLY_REVIEW_COMPLETED'
    return condition.type === 'personal-record' && event.eventType === 'PERSONAL_RECORD_ACHIEVED'
  })
}

function eligibleAchievements(event: ProgressionEvent, habitCount: number): AchievementDefinition[] {
  return ACHIEVEMENTS.filter((achievement) => {
    if (achievement.id === 'first-session') return event.eventType === 'HABIT_COMPLETED' && habitCount >= 1
    if (achievement.id === 'ten-sessions') return event.eventType === 'HABIT_COMPLETED' && habitCount >= 10
    if (achievement.id === 'hundred-sessions') return event.eventType === 'HABIT_COMPLETED' && habitCount >= 100
    if (achievement.id === 'seven-day-streak') return event.eventType === 'HABIT_STREAK_MILESTONE' && (event.context.streak ?? 0) >= 7
    if (achievement.id === 'first-weekly-review') return event.eventType === 'WEEKLY_REVIEW_COMPLETED'
    if (achievement.id === 'first-monthly-review') return event.eventType === 'MONTHLY_REVIEW_COMPLETED'
    return achievement.id === 'first-personal-record' && event.eventType === 'PERSONAL_RECORD_ACHIEVED'
  })
}

function getCelebration(
  event: ProgressionEvent,
  rewardAdded: boolean,
  unlockedCount: number,
  achievementCount: number,
  levelChanged: boolean,
  now: string,
): CelebrationRecord | null {
  if (!rewardAdded && unlockedCount === 0 && achievementCount === 0) return null
  const type = levelChanged ? 'major' : unlockedCount + achievementCount > 0 ? 'medium' : 'micro'
  const title = levelChanged
    ? 'A new chapter'
    : achievementCount > 0
      ? 'A moment worth keeping'
      : unlockedCount > 0
        ? 'Something new for your world'
        : 'A small win'
  const description = levelChanged
    ? 'Your real-life effort has carried you into a new level.'
    : achievementCount > 0
      ? 'You reached a meaningful milestone in your own journey.'
      : unlockedCount > 0
        ? 'A new keepsake is ready when you want to make it yours.'
        : 'You followed through on something you planned.'
  return { id: `celebration:${event.id}`, eventId: event.id, type, title, description, createdAt: now }
}

export function processProgressionEvent(input: ProgressionTransitionInput): ProgressionTransitionResult {
  if (input.receipts.some((receipt) => receipt.eventId === input.event.id)) {
    return {
      profile: input.profile,
      transactions: input.transactions,
      receipts: input.receipts,
      levelHistory: input.levelHistory,
      unlocks: input.unlocks,
      quests: input.quests,
      achievements: input.achievements,
      celebrations: input.celebrations,
      worldLayout: input.worldLayout,
      companionProfile: input.companionProfile,
      duplicate: true,
    }
  }

  const now = input.now ?? new Date().toISOString()
  const activity = activityReward(input.event, input.transactions, now)
  const reversal = activity ? null : createReversal(input.event, input.transactions, now)
  let transactions = [...input.transactions]
  if (activity) transactions.push(activity)
  if (reversal) transactions.push(reversal)

  const questUpdate = updateQuests(input.event, input.quests, transactions, now, input.profile.questsEnabled)
  transactions = questUpdate.transactions
  let points = getTotalGrowthPoints(transactions)
  const previousPoints = getTotalGrowthPoints(input.transactions)
  const previousLevel = getLevelState(previousPoints)
  const currentLevel = getLevelState(points)
  const levelHistory = [...input.levelHistory]
  if (currentLevel.level > previousLevel.level) {
    for (let level = previousLevel.level + 1; level <= currentLevel.level; level += 1) {
      if (levelHistory.some((entry) => entry.level === level)) continue
      const definition = LEVEL_DEFINITIONS.find((item) => item.level === level)
      levelHistory.push({
        id: `level:${level}`,
        eventId: input.event.id,
        level,
        title: definition?.title ?? currentLevel.title,
        achievedAt: now,
      })
    }
  }

  const unlocks = [...input.unlocks]
  for (const collectible of eligibleUnlocks(input.event, points, getHabitActivityCount(transactions))) {
    if (unlocks.some((unlock) => unlock.rewardId === collectible.id)) continue
    unlocks.push({
      id: `unlock:${collectible.id}`,
      rewardId: collectible.id,
      unlockedAt: now,
      sourceEventId: input.event.id,
      equipped: false,
    })
  }

  const achievements = [...input.achievements]
  for (const definition of eligibleAchievements(input.event, getHabitActivityCount(transactions))) {
    if (achievements.some((achievement) => achievement.achievementId === definition.id)) continue
    achievements.push({
      id: `achievement:${definition.id}`,
      achievementId: definition.id,
      achievedAt: now,
      sourceEventId: input.event.id,
    })
  }

  let companionProfile = input.companionProfile
  if (companionProfile && currentLevel.level !== previousLevel.level) {
    companionProfile = {
      ...companionProfile,
      evolution: { stage: getProgressionEvolutionStage(currentLevel.level), source: 'phase4-progression' },
      updatedAt: now,
    }
  }

  const celebration = getCelebration(
    input.event,
    Boolean(activity || (transactions.length > input.transactions.length && !reversal)),
    unlocks.length - input.unlocks.length,
    achievements.length - input.achievements.length,
    currentLevel.level > previousLevel.level,
    now,
  )
  const celebrations = celebration
    ? [...input.celebrations, celebration]
    : input.celebrations

  return {
    profile: { ...input.profile, updatedAt: now },
    transactions,
    receipts: [...input.receipts, { id: `receipt:${input.event.id}`, eventId: input.event.id, processedAt: now }],
    levelHistory,
    unlocks,
    quests: questUpdate.quests,
    achievements,
    celebrations,
    worldLayout: input.worldLayout,
    companionProfile,
    duplicate: false,
  }
}

export function activateProgressionQuest(
  questId: string,
  quests: readonly UserQuest[],
  now = new Date().toISOString(),
  activityDate = dateKeyFromTimestamp(now),
): UserQuest | null {
  const instance = createQuestInstance(questId, now, activityDate)
  if (!instance) return null
  const existing = quests.find((quest) => quest.id === instance.id)
  if (existing) return null
  if (instance.periodKey === 'once' && quests.some((quest) => quest.questId === questId)) return null
  return instance
}

export function createUpdatedWorldLayout(
  current: WorldLayout,
  backgroundId: string,
  objects: WorldLayout['objects'],
  unlocks: readonly UserUnlock[],
  now = new Date().toISOString(),
): WorldLayout | null {
  const next: WorldLayout = { ...current, backgroundId, objects, updatedAt: now }
  return validateWorldLayout(next, unlocks) ? next : null
}

export function createDefaultProgressionSnapshot(now = new Date().toISOString()): ProgressionSnapshot {
  return {
    progressionProfile: createDefaultProgressionProfile(now),
    rewardTransactions: [],
    progressionReceipts: [],
    levelHistory: [],
    userUnlocks: [],
    userQuests: [],
    worldLayout: createDefaultWorldLayout(now),
    userAchievements: [],
    celebrationHistory: [],
  }
}

export function getCollectible(rewardId: string): CollectibleDefinition | undefined {
  return COLLECTIBLES.find((collectible) => collectible.id === rewardId)
}

export function getAchievement(achievementId: string): AchievementDefinition | undefined {
  return ACHIEVEMENTS.find((achievement) => achievement.id === achievementId)
}

export function getDefaultWorldBackground(): string {
  return DEFAULT_WORLD_BACKGROUND
}
