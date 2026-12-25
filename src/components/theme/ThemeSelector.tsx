import { useId } from 'react'
import { Check, Clock3, MoonStar, Sun, Sunrise, Sunset, type LucideIcon } from 'lucide-react'
import { useTheme } from '../../theme/ThemeContext'
import { THEME_IDS, THEME_META, type ThemeId, type ThemeMode } from '../../theme/theme'
import { Badge } from '../ui/Badge'

const THEME_ICONS: Record<ThemeId, LucideIcon> = {
  morning: Sunrise,
  afternoon: Sun,
  evening: Sunset,
  night: MoonStar,
}

interface ThemeGlyphProps {
  mode: ThemeMode
  size?: number
}

/** Icon representing a theme (or Auto). */
export function ThemeGlyph({ mode, size = 18 }: ThemeGlyphProps) {
  if (mode === 'auto') return <Clock3 size={size} aria-hidden="true" />
  const Icon = THEME_ICONS[mode]
  return <Icon size={size} aria-hidden="true" />
}

/** Compact 5-option icon radio used in the desktop sidebar. */
export function ThemeQuickSwitch({ className }: { className?: string }) {
  const { mode, autoTheme, setMode } = useTheme()
  const groupName = useId()
  const options: { value: ThemeMode; label: string; title: string }[] = [
    {
      value: 'auto',
      label: `Auto — currently ${THEME_META[autoTheme].label}`,
      title: `Auto (${THEME_META[autoTheme].label} now)`,
    },
    ...THEME_IDS.map((id) => ({
      value: id,
      label: THEME_META[id].label,
      title: `${THEME_META[id].label} · ${THEME_META[id].hours}`,
    })),
  ]

  return (
    <fieldset className={['theme-quick', className ?? ''].filter(Boolean).join(' ')}>
      <legend className="sr-only">Atmosphere</legend>
      {options.map((option) => {
        const checked = mode === option.value
        return (
          <label
            key={option.value}
            className="theme-quick__option"
            data-active={checked}
            title={option.title}
          >
            <input
              type="radio"
              name={groupName}
              value={option.value}
              checked={checked}
              onChange={() => setMode(option.value)}
              className="sr-only"
            />
            <span className="theme-quick__icon">
              <ThemeGlyph mode={option.value} size={16} />
            </span>
            <span className="sr-only">{option.label}</span>
          </label>
        )
      })}
    </fieldset>
  )
}

/** Full theme picker: Auto row + four theme cards. Uses native radio semantics. */
export function ThemeSelector({ className }: { className?: string }) {
  const { mode, autoTheme, setMode } = useTheme()
  const groupName = useId()
  const autoMeta = THEME_META[autoTheme]
  const statusText =
    mode === 'auto'
      ? `Auto is on — showing ${autoMeta.label} for your local time. It will switch on its own as the day moves on.`
      : `Manual override is on — ${THEME_META[mode].label} will stay active until you choose Auto.`

  return (
    <fieldset className={['theme-selector', className ?? ''].filter(Boolean).join(' ')}>
      <legend className="sr-only">Appearance theme</legend>

      <label className="theme-option theme-option--auto" data-checked={mode === 'auto'}>
        <input
          type="radio"
          name={groupName}
          value="auto"
          checked={mode === 'auto'}
          onChange={() => setMode('auto')}
          className="sr-only theme-option__input"
        />
        <span className="theme-swatch theme-swatch--auto" aria-hidden="true">
          {THEME_IDS.map((id) => (
            <span key={id} className="theme-swatch__dot" data-swatch={id} />
          ))}
        </span>
        <span className="theme-option__content">
          <span className="theme-option__title-row">
            <span className="theme-option__title">Auto</span>
            <Badge tone="accent" size="sm">
              Following local time
            </Badge>
          </span>
          <span className="theme-option__meta">
            Changes at 05:00, 12:00, 17:00 and 20:00 · Now: {autoMeta.label}
          </span>
        </span>
        <span className="theme-option__check" aria-hidden="true">
          <Check size={13} strokeWidth={3.2} />
        </span>
      </label>

      <div className="theme-selector__grid">
        {THEME_IDS.map((id) => {
          const meta = THEME_META[id]
          return (
            <label key={id} className="theme-option theme-option--card" data-checked={mode === id}>
              <input
                type="radio"
                name={groupName}
                value={id}
                checked={mode === id}
                onChange={() => setMode(id)}
                className="sr-only theme-option__input"
              />
              <span className="theme-option__card-top">
                <span className="theme-swatch" data-swatch={id} aria-hidden="true">
                  <span className="theme-swatch__primary" />
                  <span className="theme-swatch__accent" />
                </span>
                <span className="theme-option__check" aria-hidden="true">
                  <Check size={13} strokeWidth={3.2} />
                </span>
              </span>
              <span className="theme-option__title">{meta.label}</span>
              <span className="theme-option__hours tabular">{meta.hours}</span>
              <span className="theme-option__desc">{meta.description}</span>
            </label>
          )
        })}
      </div>

      <p className="theme-selector__status" aria-live="polite">
        <span className="theme-selector__status-dot" data-manual={mode !== 'auto'} aria-hidden="true" />
        <span>{statusText}</span>
      </p>
    </fieldset>
  )
}
