import { useSyncExternalStore } from 'react'
import {
  subscribeReflections,
  getReflectionVersion,
  getHighlight,
  getMonthlyQuote,
  getHighlightsForMonth,
  monthKeyOfDate,
  isLastThreeDaysOfMonth,
  saveHighlight,
  saveMonthlyQuote,
  pinMicroWinToHighlight,
  pinHighlightToQuote,
} from '../services/reflectionService'
import type { HighlightEntry, MonthlyQuote } from '../types'

/** Subscribe to local-first highlight/quote changes with React 19's useSyncExternalStore. */
export function useReflections(date: string) {
  // A monotonic version string changes once per save; stable between saves.
  // A monotonically increasing version changes once per save, so React
  // re-renders whenever any highlight or quote is updated.
  useSyncExternalStore(
    subscribeReflections,
    getReflectionVersion,
    getReflectionVersion,
  )

  const month = monthKeyOfDate(date)
  const highlight: HighlightEntry | undefined = getHighlight(date)
  const quote: MonthlyQuote | undefined = getMonthlyQuote(month)
  const monthHighlights: HighlightEntry[] = getHighlightsForMonth(month)
  const isQuoteSpotlight = isLastThreeDaysOfMonth(date)

  return {
    highlight,
    quote,
    monthHighlights,
    isQuoteSpotlight,
    setHighlight: (text: string) => saveHighlight(date, text),
    setQuote: (text: string) => saveMonthlyQuote(month, text),
    pinMicroWin: (microWin: string, logId?: string) => pinMicroWinToHighlight(date, microWin, logId),
    pinHighlightToQuote: () => pinHighlightToQuote(date),
  }
}
