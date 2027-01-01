import type { HighlightEntry, MonthlyQuote } from '../types'
import { todayKey } from '../utils/date'

/**
 * Local-first persistence for Highlights (per date) and Quote of the Month
 * (per YYYY-MM). Kept in a dedicated service with a tiny pub/sub so any
 * component (habit tiles, Today highlight card, Analytics) stays in sync.
 */

const HIGHLIGHT_PREFIX = 'sutradhar.highlight.'
const QUOTE_PREFIX = 'sutradhar.quoteOfMonth.'
const CHANGE_EVENT = 'sutradhar:reflections-changed'

type Listener = () => void
const listeners = new Set<Listener>()
let version = 0

export function getReflectionVersion(): number {
  return version
}

function emit() {
  version += 1
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function subscribeReflections(listener: Listener): () => void {
  listeners.add(listener)
  if (typeof window !== 'undefined') {
    window.addEventListener(CHANGE_EVENT, listener)
  }
  return () => {
    listeners.delete(listener)
    if (typeof window !== 'undefined') {
      window.removeEventListener(CHANGE_EVENT, listener)
    }
  }
}

export function monthKeyOfDate(date: string = todayKey()): string {
  return date.slice(0, 7)
}

export function isLastThreeDaysOfMonth(date: string = todayKey()): boolean {
  const [y, m, d] = date.split('-').map(Number)
  const lastDay = new Date(y, m, 0).getDate()
  return d >= lastDay - 2
}

export function getHighlight(date: string = todayKey()): HighlightEntry | undefined {
  if (typeof window === 'undefined') return undefined
  try {
    const raw = localStorage.getItem(HIGHLIGHT_PREFIX + date)
    if (!raw) return undefined
    const parsed = JSON.parse(raw) as HighlightEntry
    if (parsed && typeof parsed.text === 'string') return parsed
    return { date, text: raw, updatedAt: '' }
  } catch {
    return undefined
  }
}

export function saveHighlight(
  date: string,
  text: string,
  sourceMicroWin?: string,
): void {
  if (typeof window === 'undefined') return
  const trimmed = text.trim()
  if (!trimmed) {
    localStorage.removeItem(HIGHLIGHT_PREFIX + date)
    emit()
    return
  }
  const entry: HighlightEntry = {
    date,
    text: trimmed,
    sourceMicroWin,
    updatedAt: new Date().toISOString(),
  }
  localStorage.setItem(HIGHLIGHT_PREFIX + date, JSON.stringify(entry))
  emit()
}

export function getHighlightsForMonth(month: string): HighlightEntry[] {
  return getAllHighlights().filter((entry) => entry.date.startsWith(month))
}

export function getAllHighlights(): HighlightEntry[] {
  if (typeof window === 'undefined') return []
  const out: HighlightEntry[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key || !key.startsWith(HIGHLIGHT_PREFIX)) continue
    const date = key.slice(HIGHLIGHT_PREFIX.length)
    const entry = getHighlight(date)
    if (entry && entry.text) out.push(entry)
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

export function getAllMonthlyQuotes(): MonthlyQuote[] {
  if (typeof window === 'undefined') return []
  const out: MonthlyQuote[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key || !key.startsWith(QUOTE_PREFIX)) continue
    const month = key.slice(QUOTE_PREFIX.length)
    const entry = getMonthlyQuote(month)
    if (entry && entry.text) out.push(entry)
  }
  return out.sort((a, b) => a.month.localeCompare(b.month))
}

export function getMonthlyQuote(month: string = monthKeyOfDate()): MonthlyQuote | undefined {
  if (typeof window === 'undefined') return undefined
  try {
    const raw = localStorage.getItem(QUOTE_PREFIX + month)
    if (!raw) return undefined
    const parsed = JSON.parse(raw) as MonthlyQuote
    if (parsed && typeof parsed.text === 'string') return parsed
    return { month, text: raw, updatedAt: '' }
  } catch {
    return undefined
  }
}

export function saveMonthlyQuote(
  month: string,
  text: string,
  sourceHighlightDate?: string,
): void {
  if (typeof window === 'undefined') return
  const trimmed = text.trim()
  if (!trimmed) {
    localStorage.removeItem(QUOTE_PREFIX + month)
    emit()
    return
  }
  const entry: MonthlyQuote = {
    month,
    text: trimmed,
    sourceHighlightDate,
    updatedAt: new Date().toISOString(),
  }
  localStorage.setItem(QUOTE_PREFIX + month, JSON.stringify(entry))
  emit()
}

export function clearAllReflections(): void {
  if (typeof window === 'undefined') return
  const keysToRemove: string[] = []
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index)
    if (key?.startsWith(HIGHLIGHT_PREFIX) || key?.startsWith(QUOTE_PREFIX)) {
      keysToRemove.push(key)
    }
  }
  for (const key of keysToRemove) localStorage.removeItem(key)
  emit()
}

export function replaceAllReflections(highlights: HighlightEntry[], quotes: MonthlyQuote[]): void {
  clearAllReflections()
  for (const highlight of highlights) {
    if (highlight.text.trim()) saveHighlight(highlight.date, highlight.text, highlight.sourceMicroWin)
  }
  for (const quote of quotes) {
    if (quote.text.trim()) saveMonthlyQuote(quote.month, quote.text, quote.sourceHighlightDate)
  }
}

/** Promote a habit log's microWin directly into that date's Highlight. */
export function pinMicroWinToHighlight(date: string, microWin: string, logId?: string): void {
  const text = microWin.trim()
  if (!text) return
  saveHighlight(date, text, logId)
}

/** Promote a date's Highlight into the Quote of the Month for its month. */
export function pinHighlightToQuote(date: string): boolean {
  const highlight = getHighlight(date)
  if (!highlight || !highlight.text) return false
  saveMonthlyQuote(monthKeyOfDate(date), highlight.text, date)
  return true
}
