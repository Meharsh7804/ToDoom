import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Habit, UserSettings } from '../types'
import { DEFAULT_SETTINGS } from '../types'
import { AppProvider, useApp } from './AppContext'

const mockState = vi.hoisted(() => ({
  localData: null as unknown,
  remoteData: null as unknown,
  user: null as unknown,
  replaceAll: vi.fn(),
  saveLocalStore: vi.fn(),
}))

vi.mock('../lib/firebase', () => ({
  ensureAnonymousAuth: async () => mockState.user,
  subscribeAuth: () => () => {},
  isFirebaseConfigured: () => true,
  linkGoogleAccount: vi.fn(),
  signOutGoogleAccount: vi.fn(),
}))

vi.mock('../services/storageService', () => {
  const createApi = (mode: 'firebase' | 'local') => ({
    mode,
    loadAll: async () => mode === 'firebase' ? mockState.remoteData : mockState.localData,
    saveHabit: vi.fn(),
    deleteHabit: vi.fn(),
    saveLog: vi.fn(),
    deleteLog: vi.fn(),
    saveTask: vi.fn(),
    deleteTask: vi.fn(),
    saveFocusSession: vi.fn(),
    deleteFocusSession: vi.fn(),
    saveJournal: vi.fn(),
    deleteJournal: vi.fn(),
    saveSettings: vi.fn(),
    replaceAll: mockState.replaceAll,
  })

  return {
    getStorage: (userId: string | null) => createApi(userId ? 'firebase' : 'local'),
    loadLocalStore: () => mockState.localData,
    saveLocalStore: mockState.saveLocalStore,
    clearLocalStore: vi.fn(),
    makeSeedHabits: vi.fn(),
    exportSnapshot: vi.fn(),
    downloadJson: vi.fn(),
    downloadCsv: vi.fn(),
    parseImportFile: vi.fn(),
  }
})

function HabitList() {
  const { habits, ready } = useApp()
  return <div>{ready ? habits.map((habit) => <p key={habit.id}>{habit.name}</p>) : 'Loading'}</div>
}

function makeHabit(): Habit {
  return {
    id: 'habit-local',
    name: 'Persisted ritual',
    description: '',
    icon: 'Star',
    color: '#70806b',
    category: 'health',
    frequency: { type: 'daily' },
    targetType: 'boolean',
    targetValue: 1,
    unit: '',
    timeOfDay: 'morning',
    createdAt: '2027-01-01T00:00:00.000Z',
    archived: false,
    paused: false,
    vacationStart: null,
    vacationEnd: null,
    order: 1,
    freezeDaysUsed: [],
    graceDaysPerWeek: 1,
  }
}

function emptyData(settings: UserSettings) {
  return {
    habits: [],
    logs: [],
    tasks: [],
    focusSessions: [],
    journal: [],
    settings,
    meta: { createdAt: '', updatedAt: '' },
  }
}

describe('AppProvider anonymous data recovery', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    localStorage.setItem('todoom.localAnonymousUserId', 'anon-old')
    mockState.user = { uid: 'anon-new', isAnonymous: true }
    mockState.remoteData = emptyData(DEFAULT_SETTINGS)
    mockState.localData = {
      ...emptyData(DEFAULT_SETTINGS),
      habits: [makeHabit()],
    }
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    })
  })

  it('restores the local snapshot when an anonymous user changes', async () => {
    render(
      <AppProvider>
        <HabitList />
      </AppProvider>,
    )

    expect(await screen.findByText('Persisted ritual')).toBeInTheDocument()
    await waitFor(() => expect(mockState.replaceAll).toHaveBeenCalledOnce())
    expect(mockState.replaceAll).toHaveBeenCalledWith(expect.objectContaining({
      habits: [expect.objectContaining({ id: 'habit-local', name: 'Persisted ritual' })],
    }))
  })
})
