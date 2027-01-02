import { useEffect, useState } from 'react'
import type { CircadianPhase, UserSettings } from './types'

interface PhaseWindow {
  start: number
  end: number
  phase: CircadianPhase
}

type CircadianPreferences = Pick<UserSettings, 'circadianMode' | 'circadianPhase' | 'accentColor'>

const PHASES: PhaseWindow[] = [
  { start: 5, end: 8, phase: 'dawn' },
  { start: 8, end: 16, phase: 'daylight' },
  { start: 16, end: 19.5, phase: 'golden' },
  { start: 19.5, end: 29, phase: 'night' },
]

const PHASE_LABELS: Record<CircadianPhase, string> = {
  dawn: 'Dawn',
  daylight: 'Daylight',
  golden: 'Golden Hour',
  night: 'Night',
}

const ACCENTS = {
  light: {
    dawn: '#765b43',
    daylight: '#4e6f54',
    golden: '#8a6032',
    night: '#4b5f4c',
  },
  dark: {
    dawn: '#c5a37e',
    daylight: '#a7bc9d',
    golden: '#c5a173',
    night: '#aab7a3',
  },
} satisfies Record<'light' | 'dark', Record<CircadianPhase, string>>

const DEFAULT_ACCENT = '#D4A359'

function currentHour(): number {
  const now = new Date()
  return now.getHours() + now.getMinutes() / 60
}

export function circadianPhaseAtHour(hour: number): CircadianPhase {
  const normalizedHour = ((hour % 24) + 24) % 24
  const comparableHour = normalizedHour < 5 ? normalizedHour + 24 : normalizedHour
  return PHASES.find((window) =>
    comparableHour >= window.start && comparableHour < window.end,
  )?.phase ?? 'dawn'
}

function phaseAt(hour: number): { phase: CircadianPhase; next: CircadianPhase; ratio: number } {
  const normalizedHour = ((hour % 24) + 24) % 24
  const comparableHour = normalizedHour < 5 ? normalizedHour + 24 : normalizedHour
  const phaseIndex = PHASES.findIndex((window) =>
    comparableHour >= window.start && comparableHour < window.end,
  )
  const index = phaseIndex < 0 ? 0 : phaseIndex
  const current = PHASES[index]
  const next = PHASES[(index + 1) % PHASES.length]
  const ratio = Math.max(0, Math.min(1, (comparableHour - current.start) / (current.end - current.start)))
  return { phase: current.phase, next: next.phase, ratio }
}

function safeHex(hex: string): string {
  return /^#[\da-f]{6}$/i.test(hex) ? hex : DEFAULT_ACCENT
}

function hexToRgb(hex: string): [number, number, number] {
  const value = safeHex(hex).slice(1)
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ]
}

function mixColor(start: string, end: string, ratio: number): string {
  const eased = ratio * ratio * (3 - 2 * ratio)
  const a = hexToRgb(start)
  const b = hexToRgb(end)
  const rgb = a.map((channel, index) => Math.round(channel + (b[index] - channel) * eased))
  return `#${rgb.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
}

function contrastColor(hex: string): string {
  const channels = hexToRgb(hex).map((channel) => {
    const value = channel / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
  return luminance > 0.42 ? '#211a10' : '#fffdf7'
}

function setCircadianVariables(
  phase: CircadianPhase,
  next: CircadianPhase,
  ratio: number,
  accentColor = DEFAULT_ACCENT,
): void {
  const root = document.documentElement
  const isLight = root.classList.contains('light')
  const palette = isLight ? ACCENTS.light : ACCENTS.dark
  const phaseTint = mixColor(palette[phase], palette[next], ratio)
  const base = safeHex(accentColor)
  // Keep the chosen accent recognisable: in dark mode it is gently warmed by
  // the circadian phase tint; in light mode it is deepened for readable contrast.
  const accent = isLight ? mixColor(base, '#1c1b16', 0.3) : mixColor(phaseTint, base, 0.75)
  const [red, green, blue] = hexToRgb(accent)
  const [washRed, washGreen, washBlue] = hexToRgb(phaseTint)
  root.dataset.phase = phase
  root.style.setProperty('--accent-primary', safeHex(accentColor))
  root.style.setProperty('--accent', `rgb(${red} ${green} ${blue})`)
  root.style.setProperty('--accent-soft', `rgb(${red} ${green} ${blue} / 0.10)`)
  root.style.setProperty('--accent-line', `rgb(${red} ${green} ${blue} / 0.38)`)
  root.style.setProperty('--accent-contrast', contrastColor(accent))
  root.style.setProperty('--circadian-wash', `rgb(${washRed} ${washGreen} ${washBlue} / 0.035)`)
  root.style.setProperty('--phase-progress', String(ratio))
}

export function applyCircadianAtHour(hour: number, preferences: CircadianPreferences): void {
  const automatic = phaseAt(hour)
  if (preferences.circadianMode === 'locked') {
    setCircadianVariables(preferences.circadianPhase, preferences.circadianPhase, 0, preferences.accentColor)
    return
  }
  setCircadianVariables(automatic.phase, automatic.next, automatic.ratio, preferences.accentColor)
}

export function previewCircadianHour(hour: number, preferences: CircadianPreferences): void {
  applyCircadianAtHour(hour, { ...preferences, circadianMode: 'auto' })
}

export function useCircadianTheme(preferences: CircadianPreferences): {
  phase: CircadianPhase
  phaseLabel: string
} {
  const [phase, setPhase] = useState<CircadianPhase>('night')

  useEffect(() => {
    const root = document.documentElement
    const update = () => {
      const next = preferences.circadianMode === 'locked'
        ? preferences.circadianPhase
        : circadianPhaseAtHour(currentHour())
      setPhase((current) => current === next ? current : next)
      applyCircadianAtHour(currentHour(), preferences)
    }

    update()
    const timer = window.setInterval(update, 60_000)
    const observer = new MutationObserver(update)
    observer.observe(root, { attributes: true, attributeFilter: ['class'] })
    return () => {
      window.clearInterval(timer)
      observer.disconnect()
    }
  }, [preferences.accentColor, preferences.circadianMode, preferences.circadianPhase])

  return { phase, phaseLabel: PHASE_LABELS[phase] }
}
