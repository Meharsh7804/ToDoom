import type { CompanionExpression } from '../../domain/companion/types'

export const COMPANION_MOODS: readonly CompanionExpression[] = [
  'idle',
  'happy',
  'excited',
  'thinking',
  'curious',
  'celebrating',
  'sleepy',
  'sad',
  'supportive',
  'confused',
]

export type CompanionMood = CompanionExpression

export const COMPANION_MOOD_LABELS: Record<CompanionMood, string> = {
  idle: 'Calm',
  happy: 'Cheerful',
  excited: 'Excited',
  thinking: 'Pondering',
  curious: 'Curious',
  celebrating: 'Celebrating',
  sleepy: 'Sleepy',
  sad: 'Low-key',
  supportive: 'Supportive',
  confused: 'Unsure',
}

export const COMPANION_MOOD_DESCRIPTIONS: Record<CompanionMood, string> = {
  idle: 'Resting, listening, keeping you company.',
  happy: 'Warm, open and quietly pleased with your progress.',
  excited: 'Bright energy for a real moment worth noticing.',
  thinking: 'Piecing together a pattern or a gentle suggestion.',
  curious: 'Interested in what you might try next.',
  celebrating: 'Marking a win — however small — with a little sparkle.',
  sleepy: 'A softer presence for a slower moment.',
  sad: 'A gentle, nonjudgmental expression for a difficult day.',
  supportive: 'Here with you, without asking you to fix everything at once.',
  confused: 'Pausing to make sense of something together.',
}
