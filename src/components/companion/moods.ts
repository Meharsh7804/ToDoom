export const COMPANION_MOODS = ['idle', 'happy', 'thinking', 'celebrating'] as const

export type CompanionMood = (typeof COMPANION_MOODS)[number]

export const COMPANION_MOOD_LABELS: Record<CompanionMood, string> = {
  idle: 'Calm',
  happy: 'Cheerful',
  thinking: 'Pondering',
  celebrating: 'Celebrating',
}

export const COMPANION_MOOD_DESCRIPTIONS: Record<CompanionMood, string> = {
  idle: 'Resting, listening, keeping you company.',
  happy: 'Warm, open and quietly pleased with your progress.',
  thinking: 'Piecing together a pattern or a gentle suggestion.',
  celebrating: 'Marking a win — however small — with a little sparkle.',
}
