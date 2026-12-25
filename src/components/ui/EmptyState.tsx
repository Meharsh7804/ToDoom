import type { ReactNode } from 'react'

interface EmptyStateProps {
  illustration?: ReactNode
  title: string
  description: ReactNode
  action?: ReactNode
  className?: string
}

export function EmptyState({ illustration, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={['empty-state', className ?? ''].filter(Boolean).join(' ')}>
      {illustration && (
        <div className="empty-state__art" aria-hidden="true">
          {illustration}
        </div>
      )}
      <h3 className="empty-state__title">{title}</h3>
      <p className="empty-state__desc">{description}</p>
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  )
}
