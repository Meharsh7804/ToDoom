import type { ReactNode } from 'react'

interface SectionHeaderProps {
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  eyebrow?: ReactNode
  as?: 'h2' | 'h3'
  id?: string
  className?: string
}

export function SectionHeader({
  title,
  description,
  action,
  eyebrow,
  as: Heading = 'h2',
  id,
  className,
}: SectionHeaderProps) {
  return (
    <div className={['section-header', className ?? ''].filter(Boolean).join(' ')}>
      <div className="section-header__text">
        {eyebrow && <p className="eyebrow section-header__eyebrow">{eyebrow}</p>}
        <Heading id={id} className="section-title">
          {title}
        </Heading>
        {description && <p className="section-header__desc">{description}</p>}
      </div>
      {action && <div className="section-header__action">{action}</div>}
    </div>
  )
}
