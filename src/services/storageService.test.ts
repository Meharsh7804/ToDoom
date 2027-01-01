import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getDoc, getDocFromCache, getDocs, getDocsFromCache, setDoc } from 'firebase/firestore'
import { DEFAULT_SETTINGS } from '../types'
import type { Habit } from '../types'
import type { LocalStore } from './storageService'
import { getStorage, loadLocalStore, parseImportFile, saveLocalStore } from './storageService'

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db: unknown, ...path: string[]) => path),
  doc: vi.fn((_db: unknown, ...path: string[]) => path),
  getDocs: vi.fn(),
  getDocsFromCache: vi.fn(),
  getDoc: vi.fn(),
  getDocFromCache: vi.fn(),
  setDoc: vi.fn(),
  deleteDoc: vi.fn(),
  writeBatch: vi.fn(),
  serverTimestamp: vi.fn(),
}))

vi.mock('../lib/firebase', () => ({
  getFirebase: () => ({ db: {} }),
  isFirebaseConfigured: () => true,
}))

const originalOnline = navigator.onLine

function setOnline(online: boolean): void {
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: online })
}

function emptyQuerySnapshot(): never {
  return { docs: [] } as never
}

function missingDocumentSnapshot(): never {
  return { exists: () => false } as never
}

describe('Firebase offline reads', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    setOnline(originalOnline)
  })

  it('loads cached collections and defaults when offline', async () => {
    setOnline(false)
    vi.mocked(getDocsFromCache).mockResolvedValue(emptyQuerySnapshot())
    vi.mocked(getDocFromCache).mockResolvedValue(missingDocumentSnapshot())

    const data = await getStorage('user-1').loadAll()

    expect(getDocsFromCache).toHaveBeenCalledTimes(5)
    expect(getDocFromCache).toHaveBeenCalledOnce()
    expect(getDocs).not.toHaveBeenCalled()
    expect(getDoc).not.toHaveBeenCalled()
    expect(data.settings).toEqual(expect.objectContaining({ theme: expect.any(String) }))
    expect(data.settings).toEqual(expect.objectContaining({
      circadianMode: 'auto',
      dayStartHour: 0,
      accentColor: '#D4A359',
    }))
  })

  it('falls back to cached data when Firestore reports a network outage', async () => {
    setOnline(true)
    vi.mocked(getDocs).mockRejectedValue(Object.assign(new Error('offline'), { code: 'unavailable' }))
    vi.mocked(getDoc).mockRejectedValue(Object.assign(new Error('offline'), { code: 'firestore/unavailable' }))
    vi.mocked(getDocsFromCache).mockResolvedValue(emptyQuerySnapshot())
    vi.mocked(getDocFromCache).mockResolvedValue(missingDocumentSnapshot())

    const data = await getStorage('user-1').loadAll()

    expect(getDocsFromCache).toHaveBeenCalledTimes(5)
    expect(getDocFromCache).toHaveBeenCalledOnce()
    expect(data.habits).toEqual([])
  })

  it('rejects backups with malformed collections before restoring', () => {
    expect(() => parseImportFile(JSON.stringify({
      habits: [],
      logs: [],
      journal: {},
    }))).toThrow('Backup file has an invalid journal collection')
  })
})

describe('Firestore writes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('omits undefined optional habit fields so Firestore accepts new habits', async () => {
    const habit: Habit = {
      id: 'habit-1',
      name: 'Read',
      icon: 'BookOpen',
      color: '#D4A359',
      category: 'study',
      frequency: { type: 'daily' },
      targetType: 'boolean',
      targetValue: 1,
      timeOfDay: 'evening',
      createdAt: '2027-01-01T00:00:00.000Z',
      archived: false,
      paused: false,
      order: 1,
      freezeDaysUsed: [],
      graceDaysPerWeek: 1,
      afterHabitId: undefined,
      unit: undefined,
    }

    await getStorage('user-1').saveHabit(habit)

    const payload = vi.mocked(setDoc).mock.calls[0][1]
    expect(payload).not.toHaveProperty('afterHabitId')
    expect(payload).not.toHaveProperty('unit')
    expect(payload).toHaveProperty('name', 'Read')
  })
})

describe('keyed local storage', () => {
  it('keeps local snapshots isolated by storage key', () => {
    localStorage.clear()
    const makeStore = (userName: string): LocalStore => ({
      habits: [],
      logs: [],
      tasks: [],
      focusSessions: [],
      journal: [],
      settings: { ...DEFAULT_SETTINGS, userName },
      meta: { createdAt: '', updatedAt: '' },
    })

    saveLocalStore(makeStore('Account one'), 'cache-one')
    saveLocalStore(makeStore('Account two'), 'cache-two')

    expect(loadLocalStore('cache-one').settings.userName).toBe('Account one')
    expect(loadLocalStore('cache-two').settings.userName).toBe('Account two')
  })
})
