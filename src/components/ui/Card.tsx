import type { HTMLAttributes, ReactNode } from 'react'

export type CardVariant = 'default' | 'sunken' | 'primary' | 'accent' | 'plain'
export type CardPadding = 'none' | 'sm' | 'md' | 'lg'

interface CardProps extends HTMLAttributes<HTMLElement> {
  variant?: CardVariant
  padding?: CardPadding
  radius?: 'md' | 'lg'
  /** Adds hover elevation on pointer devices. Use for cards that navigate or toggle. */
  interactive?: boolean
  as?: 'div' | 'section' | 'article' | 'aside' | 'li'
  children: ReactNode
}

export function Card({
  variant = 'default',
  padding = 'md',
  radius = 'md',
  interactive = false,
  as: Tag = 'div',
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <Tag
      className={[
        'card',
        `card--${variant}`,
        `card--pad-${padding}`,
        `card--radius-${radius}`,
        interactive ? 'card--interactive' : '',
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </Tag>
  )
}
