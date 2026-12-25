import type { CompanionEvent } from '../companion/types'

export type RewardSourceType = 'habit' | 'task' | 'review' | 'milestone' | 'quest'
export type WorldStageId = 'beginning' | 'rooting' | 'growing' | 'flourishing' | 'thriving'
export type ProgressionQuestCategory = 'daily' | 'weekly' | 'personal' | 'milestone'
export type QuestObjectiveType =
  | 'habit-completions'
  | 'task-completions'
  | 'weekly-review'
  | 'monthly-review'
  | 'personal-habit-completions'
export type CollectibleCategory = 'decoration' | 'background' | 'companion-accessory'
export type CollectibleCondition =
  | { type: 'level'; level: number }
  | { type: 'habit-count'; count: number }
  | { type: 'streak'; days: number }
  | { type: 'weekly-review' }
  | { type: 'monthly-review' }
  | { type: 'personal-record' }

export interface ProgressionProfile {
  id: 'local'
  questsEnabled: boolean
  createdAt: string
  updatedAt: string
}

export interface RewardTransaction {
  id: string
  eventId: string
  sourceType: RewardSourceType
  sourceId: string
  rewardType: 'growth-points'
  amount: number
  reason: string
  activityDate: string
  createdAt: string
  reversalOf?: string
}

export interface ProgressionEventReceipt {
  id: string
  eventId: string
  processedAt: string
}

export interface LevelHistoryEntry {
  id: string
  eventId: string
  level: number
  title: string
  achievedAt: string
}

export interface CollectibleDefinition {
  id: string
  name: string
  description: string
  category: CollectibleCategory
  assetId: string
  rarity: 'keepsake' | 'special' | 'rare'
  unlockCondition: CollectibleCondition
  backgroundId?: string
  companionAccessory?: 'growth-bloom' | 'star-pin'
}

export interface UserUnlock {
  id: string
  rewardId: string
  unlockedAt: string
  sourceEventId: string
  equipped: boolean
}

export interface QuestDefinition {
  id: string
  title: string
  description: string
  category: ProgressionQuestCategory
  objectiveType: QuestObjectiveType
  target: number
  rewardPoints: number
  period: 'daily' | 'weekly' | 'once'
  endOfPeriodOnly?: boolean
}

export interface UserQuest {
  id: string
  questId: string
  periodKey: string
  progress: number
  target: number
  contributionIds?: string[]
  status: 'active' | 'completed' | 'dismissed' | 'expired'
  startedAt: string
  expiresAt?: string
  completedAt?: string
}

export interface WorldObject {
  id: string
  rewardId: string
  x: number
  y: number
  rotation: number
}

export interface WorldLayout {
  id: 'local'
  backgroundId: string
  objects: WorldObject[]
  updatedAt: string
}

export interface AchievementDefinition {
  id: string
  title: string
  description: string
  category: 'habits' | 'reflection' | 'personal'
  assetId: string
}

export interface UserAchievement {
  id: string
  achievementId: string
  achievedAt: string
  sourceEventId: string
}

export interface CelebrationRecord {
  id: string
  eventId: string
  type: 'micro' | 'medium' | 'major'
  title: string
  description: string
  createdAt: string
  dismissedAt?: string
}

export interface ProgressionSnapshot {
  progressionProfile: ProgressionProfile | null
  rewardTransactions: RewardTransaction[]
  progressionReceipts: ProgressionEventReceipt[]
  levelHistory: LevelHistoryEntry[]
  userUnlocks: UserUnlock[]
  userQuests: UserQuest[]
  worldLayout: WorldLayout | null
  userAchievements: UserAchievement[]
  celebrationHistory: CelebrationRecord[]
}

export type ProgressionEvent = CompanionEvent

export function createDefaultProgressionProfile(now = new Date().toISOString()): ProgressionProfile {
  return {
    id: 'local',
    questsEnabled: true,
    createdAt: now,
    updatedAt: now,
  }
}

export function createDefaultWorldLayout(now = new Date().toISOString()): WorldLayout {
  return {
    id: 'local',
    backgroundId: 'warm-room',
    objects: [],
    updatedAt: now,
  }
}
