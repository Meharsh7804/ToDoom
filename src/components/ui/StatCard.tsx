import type { ReactNode } from 'react'
import { Badge, type BadgeTone } from './Badge'

interface StatCardProps {
  label: string
  value: ReactNode
  icon?: ReactNode
  hint?: ReactNode
  trend?: { label: string; tone?: BadgeTone }
  tone?: 'default' | 'primary' | 'accent'
  className?: string
}

export function StatCard({ label, value, icon, hint, trend, tone = 'default', className }: StatCardProps) {
  return (
    <div
      className={['stat-card', 'card', `stat-card--${tone}`, className ?? ''].filter(Boolean).join(' ')}
    >
      <div className="stat-card__top">
        <span className="stat-card__label">{label}</span>
        {icon && (
          <span className="stat-card__icon" aria-hidden="true">
            {icon}
          </span>
        )}
      </div>
      <p className="stat-card__value tabular">{value}</p>
      {(trend || hint) && (
        <div className="stat-card__foot">
          {trend && (
            <Badge tone={trend.tone ?? 'neutral'} size="sm">
              {trend.label}
            </Badge>
          )}
          {hint && <span className="stat-card__hint">{hint}</span>}
        </div>
      )}
    </div>
  )
}
