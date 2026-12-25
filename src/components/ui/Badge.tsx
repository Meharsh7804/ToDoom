import type { ReactNode } from 'react'

export type BadgeTone = 'neutral' | 'primary' | 'accent' | 'success' | 'warning' | 'error' | 'info'

interface BadgeProps {
  tone?: BadgeTone
  size?: 'sm' | 'md'
  icon?: ReactNode
  /** Renders a small status dot before the label. */
  dot?: boolean
  children: ReactNode
  className?: string
}

export function Badge({ tone = 'neutral', size = 'md', icon, dot = false, children, className }: BadgeProps) {
  return (
    <span
      className={['badge', `badge--${tone}`, `badge--${size}`, className ?? ''].filter(Boolean).join(' ')}
    >
      {dot && <span className="badge__dot" aria-hidden="true" />}
      {icon && (
        <span className="badge__icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="badge__label">{children}</span>
    </span>
  )
}
