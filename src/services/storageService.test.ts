import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getDoc, getDocFromCache, getDocs, getDocsFromCache } from 'firebase/firestore'
import { getStorage, parseImportFile } from './storageService'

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
