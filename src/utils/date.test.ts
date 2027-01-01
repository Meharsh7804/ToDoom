import { afterEach, describe, expect, it, vi } from 'vitest'
import { setDayStartHour, todayKey } from './date'

afterEach(() => {
  setDayStartHour(0)
  vi.useRealTimers()
})

describe('day start preference', () => {
  it('rolls current-day lookups back before the configured hour', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2025, 0, 2, 3, 59))
    setDayStartHour(4)

    expect(todayKey()).toBe('2025-01-01')
    expect(todayKey(new Date(2025, 0, 2, 0))).toBe('2025-01-02')
  })
})
