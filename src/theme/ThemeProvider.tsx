import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ThemeContext, type ThemeContextValue } from './ThemeContext'
import {
  THEME_META,
  THEME_STORAGE_KEY,
  getAutoTheme,
  msUntilNextThemeBoundary,
  parseStoredMode,
  resolveTheme,
  type ThemeId,
  type ThemeMode,
} from './theme'

function readInitialMode(): ThemeMode {
  try {
    return parseStoredMode(window.localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return 'auto'
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(readInitialMode)
  const [now, setNow] = useState<Date>(() => new Date())
  const lastApplied = useRef<ThemeId | null>(null)
  const transitionTimer = useRef<number | undefined>(undefined)

  const resolved = resolveTheme(mode, now)
  const autoTheme = getAutoTheme(now)

  // Keep the clock fresh: precisely at theme boundaries, on wake/focus, and once a minute.
  useEffect(() => {
    let boundaryTimer: number | undefined

    const scheduleBoundary = () => {
      const delay = Math.max(1000, msUntilNextThemeBoundary(new Date()) + 250)
      boundaryTimer = window.setTimeout(() => {
        setNow(new Date())
        scheduleBoundary()
      }, delay)
    }
    scheduleBoundary()

    const interval = window.setInterval(() => setNow(new Date()), 60_000)
    const syncNow = () => setNow(new Date())
    const syncWhenVisible = () => {
      if (!document.hidden) setNow(new Date())
    }

    document.addEventListener('visibilitychange', syncWhenVisible)
    window.addEventListener('focus', syncNow)

    return () => {
      if (boundaryTimer !== undefined) window.clearTimeout(boundaryTimer)
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', syncWhenVisible)
      window.removeEventListener('focus', syncNow)
    }
  }, [])

  // Apply the resolved theme to <html>. A brief colour cross-fade is added only
  // when the theme actually changes after load (never on first paint).
  useEffect(() => {
    const root = document.documentElement
    const previous = lastApplied.current
    const changed = previous !== null && previous !== resolved

    root.dataset.theme = resolved
    root.dataset.themeMode = mode

    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (meta) meta.content = THEME_META[resolved].background

    if (changed && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.classList.add('theme-animating')
      if (transitionTimer.current !== undefined) window.clearTimeout(transitionTimer.current)
      transitionTimer.current = window.setTimeout(() => {
        root.classList.remove('theme-animating')
      }, 380)
    }

    lastApplied.current = resolved
  }, [resolved, mode])

  // Clean up the transition helper when the provider unmounts.
  useEffect(() => {
    return () => {
      if (transitionTimer.current !== undefined) window.clearTimeout(transitionTimer.current)
      document.documentElement.classList.remove('theme-animating')
    }
  }, [])

  // Keep preference in sync across browser tabs.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return
      setModeState(parseStoredMode(event.newValue))
      setNow(new Date())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next)
    setNow(new Date())
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // Storage can be unavailable (private mode / blocked cookies): the choice
      // still applies for the current session.
    }
  }, [])

  const value = useMemo<ThemeContextValue>(
    () => ({ mode, resolved, autoTheme, setMode }),
    [mode, resolved, autoTheme, setMode],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
