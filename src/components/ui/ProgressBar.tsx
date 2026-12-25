import type { ReactNode } from 'react'

interface ProgressBarProps {
  value: number
  max?: number
  size?: 'sm' | 'md' | 'lg'
  tone?: 'accent' | 'success' | 'warning' | 'primary'
  /** Optional visible label rendered above the track. */
  label?: ReactNode
  /** Optional value text (defaults to a percentage). */
  valueText?: ReactNode
  hideValue?: boolean
  className?: string
}

export function ProgressBar({
  value,
  max = 100,
  size = 'md',
  tone = 'accent',
  label,
  valueText,
  hideValue = false,
  className,
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100
  const clamped = Math.min(Math.max(value, 0), safeMax)
  const percent = Math.round((clamped / safeMax) * 100)
  const showMeta = Boolean(label) && !hideValue
  const accessibleName = typeof label === 'string' ? label : 'Progress'

  return (
    <div className={['progress', className ?? ''].filter(Boolean).join(' ')}>
      {showMeta && (
        <div className="progress__meta">
          <span className="progress__label">{label}</span>
          <span className="progress__value tabular">{valueText ?? `${percent}%`}</span>
        </div>
      )}
      <div
        className={`progress-bar progress-bar--${size} progress-bar--${tone}`}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clamped}
        aria-label={label ? accessibleName : undefined}
      >
        <div className="progress-bar__fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}
