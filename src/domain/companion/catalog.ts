import type {
  CompanionAccessory,
  CompanionAppearance,
  CompanionCharacterCategory,
  CompanionCharacterId,
  CompanionPersonalityPreset,
  CompanionPersonalitySettings,
} from './types'

export interface CompanionCharacter {
  id: CompanionCharacterId
  name: string
  category: CompanionCharacterCategory
  description: string
  appearance: CompanionAppearance
  accessories: readonly CompanionAccessory[]
}

const accessorySets: Record<CompanionCharacterCategory, readonly CompanionAccessory[]> = {
  cute: ['none', 'scarf', 'leaf-pin', 'bow'],
  cool: ['none', 'glasses', 'halo', 'scarf'],
}

export const COMPANION_CHARACTERS_CATALOG: readonly CompanionCharacter[] = [
  { id: 'fox', name: 'Fable Fox', category: 'cute', description: 'A bright little trail companion.', appearance: { bodyColor: '#E9A875', accentColor: '#6F9B65', eyeStyle: 'soft', accessory: 'leaf-pin', background: 'garden' }, accessories: accessorySets.cute },
  { id: 'bunny', name: 'Pip Bunny', category: 'cute', description: 'Gentle company for small beginnings.', appearance: { bodyColor: '#E6C8C2', accentColor: '#B77982', eyeStyle: 'soft', accessory: 'bow', background: 'dusk' }, accessories: accessorySets.cute },
  { id: 'cat', name: 'Mallow Cat', category: 'cute', description: 'Quietly curious and easygoing.', appearance: { bodyColor: '#C4B5A4', accentColor: '#7F8F9B', eyeStyle: 'bright', accessory: 'scarf', background: 'none' }, accessories: accessorySets.cute },
  { id: 'bear', name: 'Button Bear', category: 'cute', description: 'A steady, warm presence.', appearance: { bodyColor: '#9F745B', accentColor: '#D7A676', eyeStyle: 'soft', accessory: 'scarf', background: 'garden' }, accessories: accessorySets.cute },
  { id: 'panda', name: 'Mochi Panda', category: 'cute', description: 'A calm friend for patient progress.', appearance: { bodyColor: '#E8E6DF', accentColor: '#56656B', eyeStyle: 'soft', accessory: 'none', background: 'dusk' }, accessories: accessorySets.cute },
  { id: 'penguin', name: 'Pebble Penguin', category: 'cute', description: 'Small steps, even on chilly days.', appearance: { bodyColor: '#566C83', accentColor: '#E7B767', eyeStyle: 'bright', accessory: 'scarf', background: 'dusk' }, accessories: accessorySets.cute },
  { id: 'robot', name: 'Circuit', category: 'cool', description: 'A thoughtful little signal from the future.', appearance: { bodyColor: '#92AAB0', accentColor: '#6FAF9A', eyeStyle: 'focused', accessory: 'glasses', background: 'orbit' }, accessories: accessorySets.cool },
  { id: 'orb', name: 'Orbit', category: 'cool', description: 'A floating spark for your next idea.', appearance: { bodyColor: '#8D86B8', accentColor: '#E0BA69', eyeStyle: 'bright', accessory: 'halo', background: 'orbit' }, accessories: accessorySets.cool },
  { id: 'cyber-fox', name: 'Neon Fox', category: 'cool', description: 'A focused explorer with a little edge.', appearance: { bodyColor: '#786D9D', accentColor: '#66B9AC', eyeStyle: 'focused', accessory: 'glasses', background: 'orbit' }, accessories: accessorySets.cool },
  { id: 'raven', name: 'Rook Raven', category: 'cool', description: 'Observant, composed, and quietly clever.', appearance: { bodyColor: '#505666', accentColor: '#8997A8', eyeStyle: 'focused', accessory: 'none', background: 'dusk' }, accessories: accessorySets.cool },
  { id: 'dragon', name: 'Ember Dragon', category: 'cool', description: 'A brave sidekick for the long game.', appearance: { bodyColor: '#7C9A78', accentColor: '#D58A65', eyeStyle: 'bright', accessory: 'scarf', background: 'garden' }, accessories: accessorySets.cool },
  { id: 'wanderer', name: 'Nova', category: 'cool', description: 'A curious guide for paths not yet mapped.', appearance: { bodyColor: '#7D91A8', accentColor: '#D5A7A0', eyeStyle: 'soft', accessory: 'halo', background: 'orbit' }, accessories: accessorySets.cool },
]

export const PERSONALITY_PRESETS: Record<CompanionPersonalityPreset, {
  label: string
  description: string
  settings: CompanionPersonalitySettings
}> = {
  cheerful: {
    label: 'Cheerful & encouraging',
    description: 'Warm, upbeat, and quick to notice a genuine win.',
    settings: { humor: 'occasional', encouragement: 'expressive', celebration: 'expressive', reminders: 'gentle', communication: 'balanced' },
  },
  calm: {
    label: 'Calm & supportive',
    description: 'Grounded company that keeps the pressure low.',
    settings: { humor: 'none', encouragement: 'subtle', celebration: 'subtle', reminders: 'gentle', communication: 'short' },
  },
  funny: {
    label: 'Funny & wry',
    description: 'Light humor without making a hard day the punchline.',
    settings: { humor: 'frequent', encouragement: 'balanced', celebration: 'balanced', reminders: 'direct', communication: 'short' },
  },
  strict: {
    label: 'Focused & disciplined',
    description: 'Clear, practical prompts that respect your choices.',
    settings: { humor: 'none', encouragement: 'subtle', celebration: 'subtle', reminders: 'strict', communication: 'short' },
  },
  wise: {
    label: 'Wise & thoughtful',
    description: 'Measured reflections that make room for perspective.',
    settings: { humor: 'occasional', encouragement: 'balanced', celebration: 'balanced', reminders: 'direct', communication: 'detailed' },
  },
  playful: {
    label: 'Playful & energetic',
    description: 'Bright energy for momentum, with no demand for perfection.',
    settings: { humor: 'frequent', encouragement: 'expressive', celebration: 'expressive', reminders: 'direct', communication: 'balanced' },
  },
}

export const COMPANION_PALETTES = [
  { name: 'Apricot', body: '#E9A875', accent: '#6F9B65' },
  { name: 'Rose', body: '#D99AA2', accent: '#8A6F9C' },
  { name: 'Sage', body: '#9FB99A', accent: '#557E6A' },
  { name: 'Sky', body: '#8FAFC5', accent: '#557B99' },
  { name: 'Lilac', body: '#A69BC7', accent: '#74668F' },
  { name: 'Ember', body: '#C77F63', accent: '#6E6A55' },
] as const
