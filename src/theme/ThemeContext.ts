import { createContext, useContext } from 'react'
import type { ThemeId, ThemeMode } from './theme'

export interface ThemeContextValue {
  /** Stored preference: 'auto' or a manual theme override. */
  mode: ThemeMode
  /** Effective theme applied to <html data-theme>. */
  resolved: ThemeId
  /** What automatic mode would choose right now (local time). */
  autoTheme: ThemeId
  /** Update + persist preference. Manual overrides persist until 'auto' is chosen. */
  setMode: (mode: ThemeMode) => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used inside a ThemeProvider')
  }
  return context
}
