import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Onboarding } from './Onboarding'

const mocks = vi.hoisted(() => ({
  updateSettings: vi.fn(),
  seedIfEmpty: vi.fn(),
  settings: { userName: '', onboardingComplete: false },
}))

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    updateSettings: mocks.updateSettings,
    seedIfEmpty: mocks.seedIfEmpty,
    settings: mocks.settings,
  }),
}))

describe('Onboarding', () => {
  beforeEach(() => {
    mocks.updateSettings.mockReset().mockResolvedValue(undefined)
    mocks.seedIfEmpty.mockReset().mockResolvedValue(undefined)
    mocks.settings.userName = ''
    mocks.settings.onboardingComplete = false
  })

  it('saves the optional name and continues to the starter-habit step', async () => {
    render(<Onboarding />)

    expect(screen.getByLabelText('What should we call you?')).toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText('Enter your name or nickname'), {
      target: { value: '  Maya  ' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))

    await waitFor(() => expect(mocks.updateSettings).toHaveBeenCalledWith({ userName: 'Maya' }))
    expect(await screen.findByRole('button', { name: 'Start with 5 starter habits' })).toBeInTheDocument()
  })

  it('skips the name without saving typed text and finishes with an empty workspace', async () => {
    render(<Onboarding />)

    fireEvent.change(screen.getByPlaceholderText('Enter your name or nickname'), {
      target: { value: 'Not saved' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Skip for now' }))

    expect(mocks.updateSettings).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole('button', { name: "I'll build my own" }))

    await waitFor(() => expect(mocks.updateSettings).toHaveBeenCalledWith({ onboardingComplete: true }))
  })

  it('passes the saved name when starting with seed habits', async () => {
    render(<Onboarding />)

    fireEvent.change(screen.getByPlaceholderText('Enter your name or nickname'), {
      target: { value: 'Maya' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await waitFor(() => expect(mocks.updateSettings).toHaveBeenCalledWith({ userName: 'Maya' }))

    fireEvent.click(await screen.findByRole('button', { name: 'Start with 5 starter habits' }))
    await waitFor(() => expect(mocks.seedIfEmpty).toHaveBeenCalledWith({ userName: 'Maya' }))
  })
})
