import { describe, expect, it } from 'vitest'
import { circadianPhaseAtHour } from './themeEngine'

describe('circadian phase selection', () => {
  it.each([
    [4, 'night'],
    [5, 'dawn'],
    [8, 'daylight'],
    [16, 'golden'],
    [20, 'night'],
  ] as const)('maps hour %s to %s', (hour, phase) => {
    expect(circadianPhaseAtHour(hour)).toBe(phase)
  })
})
