import { describe, expect, it } from 'vitest'
import type { JournalCanvasDocument, JournalEntry } from '../types'
import { makeInitialJournalCanvas } from './journalCanvasService'

function makeEntry(overrides: Partial<JournalEntry> = {}): JournalEntry {
  return {
    id: 'journal-daily-2027-04-12',
    date: '2027-04-12',
    createdAt: '2027-04-12T08:00:00.000Z',
    updatedAt: '2027-04-12T08:00:00.000Z',
    ...overrides,
  }
}

describe('makeInitialJournalCanvas', () => {
  it('keeps an existing canvas document unchanged', () => {
    const canvas: JournalCanvasDocument = {
      version: 1,
      paper: 'dots',
      elements: [],
    }
    expect(makeInitialJournalCanvas(makeEntry({ canvas }))).toBe(canvas)
  })

  it('migrates legacy freeform journal text into a text block', () => {
    const canvas = makeInitialJournalCanvas(makeEntry({ freeform: '  A page worth keeping  ' }))
    expect(canvas.elements).toHaveLength(1)
    expect(canvas.elements[0]).toMatchObject({ type: 'text', text: 'A page worth keeping' })
  })

  it('imports legacy monthly text only when no daily freeform is present', () => {
    const canvas = makeInitialJournalCanvas(makeEntry(), 'A line from the old monthly page')
    expect(canvas.elements[0]).toMatchObject({ type: 'text', text: 'A line from the old monthly page' })
  })
})
