import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { getAutoTheme, parseStoredMode, resolveTheme, THEME_IDS } from '../src/theme/theme.ts'

const stylesheet = readFileSync(new URL('../src/styles/themes.css', import.meta.url), 'utf8')

function localTime(hour: number, minute = 0): Date {
  return new Date(2026, 5, 15, hour, minute)
}

function themeTokens(theme: string): Record<string, string> {
  const selector = theme === 'morning'
    ? /:root,\s*\[data-theme='morning'\]\s*\{([^}]+)\}/s
    : new RegExp(String.raw`\[data-theme='${theme}'\]\s*\{([^}]+)\}`, 's')
  const body = stylesheet.match(selector)?.[1]
  assert.ok(body, `Missing ${theme} theme block`)
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+):\s*(#[\da-fA-F]{6})/g)]
      .map(([, name, color]) => [name, color]),
  )
}

function contrastRatio(first: string, second: string): number {
  const luminance = (color: string) => {
    const channels = [1, 3, 5].map((index) => Number.parseInt(color.slice(index, index + 2), 16) / 255)
    const [red, green, blue] = channels.map((channel) =>
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
    )
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue
  }
  const [lighter, darker] = [luminance(first), luminance(second)].sort((left, right) => right - left)
  return (lighter + 0.05) / (darker + 0.05)
}

test('automatic themes change at the configured local-time boundaries', () => {
  const cases = [
    [4, 59, 'night'],
    [5, 0, 'morning'],
    [11, 59, 'morning'],
    [12, 0, 'afternoon'],
    [16, 59, 'afternoon'],
    [17, 0, 'evening'],
    [19, 59, 'evening'],
    [20, 0, 'night'],
  ] as const

  for (const [hour, minute, expected] of cases) {
    assert.equal(getAutoTheme(localTime(hour, minute)), expected)
  }
})

test('manual theme selection overrides automatic time and invalid storage falls back safely', () => {
  for (const theme of THEME_IDS) assert.equal(resolveTheme(theme, localTime(13)), theme)
  assert.equal(resolveTheme('auto', localTime(13)), 'afternoon')
  assert.equal(parseStoredMode('night'), 'night')
  assert.equal(parseStoredMode('invalid'), 'auto')
})

test('semantic text, status and focus colors meet their contrast thresholds', () => {
  const textBackgrounds = [
    'color-bg',
    'color-surface',
    'color-surface-raised',
    'color-surface-sunken',
    'color-sidebar',
    'color-surface-hover',
    'color-primary-soft',
    'color-accent-soft',
    'color-success-soft',
    'color-warning-soft',
    'color-error-soft',
    'color-info-soft',
  ]
  const statusPairs = [
    ['color-success', 'color-success-soft'],
    ['color-warning', 'color-warning-soft'],
    ['color-error', 'color-error-soft'],
    ['color-info', 'color-info-soft'],
    ['color-primary-foreground', 'color-primary'],
    ['color-accent-foreground', 'color-accent-strong'],
  ]

  for (const theme of THEME_IDS) {
    const tokens = themeTokens(theme)
    for (const foreground of ['color-text', 'color-text-muted', 'color-text-subtle']) {
      for (const background of textBackgrounds) {
        assert.ok(
          contrastRatio(tokens[foreground], tokens[background]) >= 4.5,
          `${theme} ${foreground} on ${background} is below 4.5:1`,
        )
      }
    }
    for (const [foreground, background] of statusPairs) {
      assert.ok(
        contrastRatio(tokens[foreground], tokens[background]) >= 4.5,
        `${theme} ${foreground} on ${background} is below 4.5:1`,
      )
    }
    for (const background of ['color-bg', 'color-surface']) {
      assert.ok(
        contrastRatio(tokens['color-focus'], tokens[background]) >= 3,
        `${theme} focus indicator on ${background} is below 3:1`,
      )
    }
    if (theme === 'night') {
      for (const background of ['color-bg', 'color-surface']) {
        assert.ok(
          contrastRatio(tokens['color-text'], tokens[background]) >= 7,
          `Night primary text on ${background} is below 7:1`,
        )
      }
    }
  }
})
