export const COMPANION_CHARACTERS = [
  'fox',
  'bunny',
  'cat',
  'bear',
  'panda',
  'penguin',
  'robot',
  'orb',
  'cyber-fox',
  'raven',
  'dragon',
  'wanderer',
] as const

export type CompanionCharacterId = (typeof COMPANION_CHARACTERS)[number]
export type CompanionCharacterCategory = 'cute' | 'cool'
export type CompanionExpression =
  | 'idle'
  | 'happy'
  | 'excited'
  | 'thinking'
  | 'curious'
  | 'celebrating'
  | 'sleepy'
  | 'sad'
  | 'supportive'
  | 'confused'
export type CompanionMood = CompanionExpression
export type CompanionPersonalityPreset =
  | 'cheerful'
  | 'calm'
  | 'funny'
  | 'strict'
  | 'wise'
  | 'playful'
export type CompanionHumor = 'none' | 'occasional' | 'frequent'
export type CompanionEncouragement = 'subtle' | 'balanced' | 'expressive'
export type CompanionCelebrationIntensity = 'subtle' | 'balanced' | 'expressive'
export type CompanionReminderStyle = 'gentle' | 'direct' | 'strict'
export type CompanionCommunication = 'short' | 'balanced' | 'detailed'
export type CompanionInteractionFrequency = 'minimal' | 'balanced' | 'frequent'
export type CompanionAccessory = 'none' | 'scarf' | 'leaf-pin' | 'glasses' | 'halo' | 'bow' | 'growth-bloom' | 'star-pin'
export type CompanionBackground = 'none' | 'garden' | 'dusk' | 'orbit'
export type CompanionEyeStyle = 'soft' | 'bright' | 'focused'

export interface CompanionAppearance {
  bodyColor: string
  accentColor: string
  eyeStyle: CompanionEyeStyle
  accessory: CompanionAccessory
  background: CompanionBackground
}

export interface CompanionPersonalitySettings {
  humor: CompanionHumor
  encouragement: CompanionEncouragement
  celebration?: CompanionCelebrationIntensity
  reminders: CompanionReminderStyle
  communication: CompanionCommunication
}

export interface CompanionInteractionSettings {
  enabled: boolean
  frequency: CompanionInteractionFrequency
  muted: boolean
  contextualMessages: boolean
  animationsEnabled: boolean
  memoryEnabled: boolean
  tutorialsEnabled: boolean
}

export interface CompanionProfile {
  id: 'local'
  characterId: CompanionCharacterId
  name: string
  appearance: CompanionAppearance
  personalityPreset: CompanionPersonalityPreset
  personalitySettings: CompanionPersonalitySettings
  interactionSettings: CompanionInteractionSettings
  evolution: {
    stage: 'new' | 'familiar' | 'growing' | 'experienced'
    source: 'future-progression' | 'phase4-progression'
  }
  createdAt: string
  updatedAt: string
}

export type CompanionEventType =
  | 'USER_ONBOARDED'
  | 'USER_RETURNED'
  | 'DAILY_PLAN_OPENED'
  | 'DAILY_PLAN_COMPLETED'
  | 'HABIT_CREATED'
  | 'HABIT_COMPLETED'
  | 'HABIT_UNDONE'
  | 'HABIT_MISSED'
  | 'HABIT_RESUMED'
  | 'HABIT_STREAK_MILESTONE'
  | 'HABIT_TARGET_CHANGED'
  | 'TASK_CREATED'
  | 'TASK_COMPLETED'
  | 'TASK_UNDONE'
  | 'TASK_POSTPONED'
  | 'TASK_RESCHEDULED'
  | 'WEEKLY_REVIEW_COMPLETED'
  | 'MONTHLY_REVIEW_COMPLETED'
  | 'PERSONAL_RECORD_ACHIEVED'
  | 'CONSISTENCY_IMPROVED'
  | 'CONSISTENCY_DECLINED'
  | 'JOURNAL_ENTRY_CREATED'
  | 'COMPANION_PROFILE_UPDATED'

export interface CompanionEventContext {
  habitName?: string
  habitCategory?: string
  minimumAction?: string
  targetAction?: string
  taskTitle?: string
  taskPriority?: string
  streak?: number
  completedCount?: number
  activityDate?: string
  completionTier?: 'minimum' | 'target'
  taskEstimatedDuration?: number
  activityCount?: number
  goal?: string
  currentConsistency?: number
  previousConsistency?: number
  timeOfDay?: 'morning' | 'afternoon' | 'evening' | 'night'
}

export interface CompanionEvent {
  id: string
  eventType: CompanionEventType
  entityId?: string
  context: CompanionEventContext
  createdAt: string
  processedAt?: string
}

export type CompanionMemoryCategory = 'preference' | 'habit-context' | 'progress' | 'interaction'

export interface CompanionMemory {
  id: string
  category: CompanionMemoryCategory
  key: string
  value: string
  sourceEventId: string
  relatedEntityId?: string
  createdAt: string
  lastAccessedAt: string
}

export interface CompanionInteraction {
  id: string
  eventId: string
  message: string
  expression: CompanionExpression
  createdAt: string
  dismissedAt?: string
}

export interface CompanionTutorialRecord {
  id: string
  tutorialId: string
  status: 'completed' | 'dismissed'
  updatedAt: string
}

export interface CompanionEventDraft {
  eventType: CompanionEventType
  entityId?: string
  dedupeKey?: string
  context?: CompanionEventContext
  createdAt?: string
}

export function createDefaultCompanionProfile(now = new Date().toISOString()): CompanionProfile {
  return {
    id: 'local',
    characterId: 'fox',
    name: 'Momo',
    appearance: {
      bodyColor: '#E9A875',
      accentColor: '#6F9B65',
      eyeStyle: 'soft',
      accessory: 'leaf-pin',
      background: 'garden',
    },
    personalityPreset: 'calm',
    personalitySettings: {
      humor: 'occasional',
      encouragement: 'balanced',
      celebration: 'balanced',
      reminders: 'gentle',
      communication: 'balanced',
    },
    interactionSettings: {
      enabled: true,
      frequency: 'balanced',
      muted: false,
      contextualMessages: true,
      animationsEnabled: true,
      memoryEnabled: true,
      tutorialsEnabled: true,
    },
    evolution: { stage: 'new', source: 'future-progression' },
    createdAt: now,
    updatedAt: now,
  }
}
