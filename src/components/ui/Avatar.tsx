function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
}

interface AvatarProps {
  name: string
  initials?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

/** Initial-based avatar. No external images are loaded. */
export function Avatar({ name, initials, size = 'md', className }: AvatarProps) {
  return (
    <span
      className={['avatar', `avatar--${size}`, className ?? ''].filter(Boolean).join(' ')}
      role="img"
      aria-label={name}
    >
      <span className="avatar__initials" aria-hidden="true">
        {initials?.trim().slice(0, 3).toUpperCase() || getInitials(name)}
      </span>
    </span>
  )
}
