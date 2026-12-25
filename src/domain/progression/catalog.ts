import type { AchievementDefinition, CollectibleDefinition, QuestDefinition, WorldStageId } from './types'

export const REWARD_RULES = {
  habitMinimum: 5,
  habitTarget: 10,
  taskNormal: 5,
  taskHigh: 10,
  taskCritical: 15,
  taskDailyCap: 30,
  weeklyReview: 15,
  monthlyReview: 30,
  personalMilestone: 20,
  streakBonus: { 3: 5, 7: 15, 14: 25, 30: 50 },
  questCompletion: {
    daily: 5,
    weekly: 15,
    personal: 25,
  },
} as const

export const LEVEL_DEFINITIONS = [
  { level: 1, title: 'The Beginning', requiredPoints: 0 },
  { level: 2, title: 'The Explorer', requiredPoints: 50 },
  { level: 3, title: 'The Builder', requiredPoints: 140 },
  { level: 4, title: 'The Steady', requiredPoints: 280 },
  { level: 5, title: 'The Resilient', requiredPoints: 480 },
  { level: 6, title: 'The Consistent', requiredPoints: 740 },
  { level: 7, title: 'The Flourishing', requiredPoints: 1050 },
  { level: 8, title: 'The Thriving', requiredPoints: 1400 },
] as const

export const WORLD_STAGES: readonly { id: WorldStageId; title: string; minimumLevel: number; description: string }[] = [
  { id: 'beginning', title: 'A Fresh Beginning', minimumLevel: 1, description: 'A calm space to start shaping your own rhythms.' },
  { id: 'rooting', title: 'Taking Root', minimumLevel: 2, description: 'A little more life appears as your routines take hold.' },
  { id: 'growing', title: 'Growing Stronger', minimumLevel: 4, description: 'Your space reflects the steady patterns you have built.' },
  { id: 'flourishing', title: 'Flourishing', minimumLevel: 6, description: 'A richer sanctuary shaped by months of real effort.' },
  { id: 'thriving', title: 'Thriving', minimumLevel: 8, description: 'A personal world that carries a long, meaningful journey.' },
]

export const COLLECTIBLES: readonly CollectibleDefinition[] = [
  {
    id: 'sprout-pot',
    name: 'First Sprout',
    description: 'A small green reminder that steady care begins quietly.',
    category: 'decoration',
    assetId: 'plant',
    rarity: 'keepsake',
    unlockCondition: { type: 'level', level: 2 },
  },
  {
    id: 'reading-lamp',
    name: 'Reading Lamp',
    description: 'A warm pool of light for thoughtful weekly reflection.',
    category: 'decoration',
    assetId: 'lamp',
    rarity: 'keepsake',
    unlockCondition: { type: 'weekly-review' },
  },
  {
    id: 'book-stack',
    name: 'Growing Library',
    description: 'A stack of books earned through ten completed habit sessions.',
    category: 'decoration',
    assetId: 'books',
    rarity: 'special',
    unlockCondition: { type: 'habit-count', count: 10 },
  },
  {
    id: 'starlit-window',
    name: 'Starlit Window',
    description: 'A new evening view unlocked by completing a monthly review.',
    category: 'background',
    assetId: 'window',
    rarity: 'special',
    unlockCondition: { type: 'monthly-review' },
    backgroundId: 'starlit-room',
  },
  {
    id: 'growth-bloom',
    name: 'Growth Bloom',
    description: 'A tiny floral accent for your chosen companion.',
    category: 'companion-accessory',
    assetId: 'bloom',
    rarity: 'special',
    unlockCondition: { type: 'streak', days: 7 },
    companionAccessory: 'growth-bloom',
  },
  {
    id: 'star-pin',
    name: 'North Star Pin',
    description: 'A small companion keepsake earned through a personal record.',
    category: 'companion-accessory',
    assetId: 'star',
    rarity: 'rare',
    unlockCondition: { type: 'personal-record' },
    companionAccessory: 'star-pin',
  },
]

export const QUEST_DEFINITIONS: readonly QuestDefinition[] = [
  {
    id: 'two-small-promises',
    title: 'Two small promises',
    description: 'Complete two habits that were scheduled for today.',
    category: 'daily',
    objectiveType: 'habit-completions',
    target: 2,
    rewardPoints: REWARD_RULES.questCompletion.daily,
    period: 'daily',
  },
  {
    id: 'three-sessions',
    title: 'A week with a rhythm',
    description: 'Complete three scheduled habit sessions this week.',
    category: 'weekly',
    objectiveType: 'habit-completions',
    target: 3,
    rewardPoints: REWARD_RULES.questCompletion.weekly,
    period: 'weekly',
  },
  {
    id: 'weekly-reflection',
    title: 'A moment to reflect',
    description: 'Complete your weekly review when it feels useful.',
    category: 'weekly',
    objectiveType: 'weekly-review',
    target: 1,
    rewardPoints: REWARD_RULES.questCompletion.weekly,
    period: 'weekly',
  },
  {
    id: 'ten-sessions',
    title: 'Ten honest sessions',
    description: 'Complete ten habit sessions after choosing this quest.',
    category: 'personal',
    objectiveType: 'personal-habit-completions',
    target: 10,
    rewardPoints: REWARD_RULES.questCompletion.personal,
    period: 'once',
  },
]

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  { id: 'first-session', title: 'The First Step', description: 'Record your first completed habit session.', category: 'habits', assetId: 'first-step' },
  { id: 'ten-sessions', title: 'A Growing Rhythm', description: 'Reach ten completed habit sessions.', category: 'habits', assetId: 'rhythm' },
  { id: 'hundred-sessions', title: 'A Hundred Small Choices', description: 'Reach one hundred completed habit sessions.', category: 'habits', assetId: 'century' },
  { id: 'seven-day-streak', title: 'A Week of Showing Up', description: 'Complete a seven-day scheduled streak.', category: 'habits', assetId: 'week' },
  { id: 'first-weekly-review', title: 'Looking Back Kindly', description: 'Complete your first weekly review.', category: 'reflection', assetId: 'reflection' },
  { id: 'first-monthly-review', title: 'A Month Remembered', description: 'Complete your first monthly review.', category: 'reflection', assetId: 'month' },
  { id: 'first-personal-record', title: 'A Personal Best', description: 'Reach a recorded personal milestone.', category: 'personal', assetId: 'record' },
]

export const DEFAULT_WORLD_BACKGROUND = 'warm-room'

export const WORLD_BACKGROUNDS: readonly {
  id: string
  name: string
  description: string
  unlockedByDefault?: boolean
  rewardId?: string
}[] = [
  { id: 'warm-room', name: 'Quiet Room', description: 'A welcoming, sunlit place to begin.', unlockedByDefault: true },
  { id: 'starlit-room', name: 'Starlit Room', description: 'An evening view for a completed monthly reflection.', rewardId: 'starlit-window' },
]
