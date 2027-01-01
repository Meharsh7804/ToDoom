import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AddHabitModal } from './AddHabitModal'

vi.mock('../context/AppContext', () => ({
  useApp: () => ({ habits: [] }),
}))

describe('AddHabitModal', () => {
  it('closes after the habit saves successfully', async () => {
    const onClose = vi.fn()
    const onSave = vi.fn().mockResolvedValue(true)
    render(<AddHabitModal habit={null} onClose={onClose} onSave={onSave} />)

    fireEvent.change(screen.getByPlaceholderText('e.g. Morning walk'), {
      target: { value: 'Read a book' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create habit' }))

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(onSave).toHaveBeenCalledOnce()
  })

  it('keeps the dialog open when saving fails', async () => {
    const onClose = vi.fn()
    const onSave = vi.fn().mockResolvedValue(false)
    render(<AddHabitModal habit={null} onClose={onClose} onSave={onSave} />)

    fireEvent.change(screen.getByPlaceholderText('e.g. Morning walk'), {
      target: { value: 'Read a book' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create habit' }))

    await waitFor(() => expect(onSave).toHaveBeenCalledOnce())
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByText('A new ritual')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Could not save this habit')
  })

  it('shows an error when the save operation rejects', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('Permission denied'))
    render(<AddHabitModal habit={null} onClose={vi.fn()} onSave={onSave} />)

    fireEvent.change(screen.getByPlaceholderText('e.g. Morning walk'), {
      target: { value: 'Read a book' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create habit' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Permission denied')
  })

  it('renders an icon glyph in the icon picker', () => {
    render(<AddHabitModal habit={null} onClose={vi.fn()} onSave={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Droplets' }).querySelector('svg')).toBeInTheDocument()
  })
})
