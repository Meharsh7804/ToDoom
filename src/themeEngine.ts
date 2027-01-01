import { useEffect, useState } from 'react'

export type CircadianPhase = 'dawn' | 'daylight' | 'golden' | 'night'

interface PhaseWindow {
  start: number
  end: number
  phase: CircadianPhase
}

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

function currentHour(): number {
  const now = new Date()
  return now.getHours() + now.getMinutes() / 60
}

function phaseAt(hour: number): { phase: CircadianPhase; next: CircadianPhase; ratio: number } {
  const normalizedHour = hour < 5 ? hour + 24 : hour
  const phaseIndex = PHASES.findIndex((window) =>
    normalizedHour >= window.start && normalizedHour < window.end,
  )
  const index = phaseIndex < 0 ? 0 : phaseIndex
  const current = PHASES[index]
  const next = PHASES[(index + 1) % PHASES.length]
  const ratio = Math.max(0, Math.min(1, (normalizedHour - current.start) / (current.end - current.start)))
  return { phase: current.phase, next: next.phase, ratio }
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '')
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

function setCircadianVariables(phase: CircadianPhase, next: CircadianPhase, ratio: number): void {
  const root = document.documentElement
  const palette = root.classList.contains('light') ? ACCENTS.light : ACCENTS.dark
  const [red, green, blue] = hexToRgb(mixColor(palette[phase], palette[next], ratio))
  root.dataset.phase = phase
  root.style.setProperty('--accent', `rgb(${red} ${green} ${blue})`)
  root.style.setProperty('--accent-soft', `rgb(${red} ${green} ${blue} / 0.10)`)
  root.style.setProperty('--accent-line', `rgb(${red} ${green} ${blue} / 0.38)`)
  root.style.setProperty('--phase-progress', String(ratio))
}

export function useCircadianTheme(): { phase: CircadianPhase; phaseLabel: string } {
  const [phase, setPhase] = useState<CircadianPhase>('night')

  useEffect(() => {
    const root = document.documentElement
    const update = () => {
      const next = phaseAt(currentHour())
      setPhase((current) => current === next.phase ? current : next.phase)
      setCircadianVariables(next.phase, next.next, next.ratio)
    }

    update()
    const timer = window.setInterval(update, 60_000)
    const observer = new MutationObserver(update)
    observer.observe(root, { attributes: true, attributeFilter: ['class'] })
    return () => {
      window.clearInterval(timer)
      observer.disconnect()
    }
  }, [])

  return { phase, phaseLabel: PHASE_LABELS[phase] }
}
