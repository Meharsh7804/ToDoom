import type { ReactNode } from 'react'

interface ProgressRingProps {
  value: number
  max?: number
  size?: number
  stroke?: number
  /** Accessible name for the progressbar role. */
  label?: string
  children?: ReactNode
  className?: string
}

export function ProgressRing({
  value,
  max = 100,
  size = 112,
  stroke = 10,
  label = 'Progress',
  children,
  className,
}: ProgressRingProps) {
  const safeMax = max > 0 ? max : 100
  const clamped = Math.min(Math.max(value, 0), safeMax)
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - clamped / safeMax)
  const center = size / 2

  return (
    <div
      className={['progress-ring', className ?? ''].filter(Boolean).join(' ')}
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={clamped}
      aria-label={label}
    >
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
        <circle
          className="progress-ring__track"
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          strokeWidth={stroke}
        />
        <circle
          className="progress-ring__fill"
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${center} ${center})`}
        />
      </svg>
      {children && <div className="progress-ring__center">{children}</div>}
    </div>
  )
}
