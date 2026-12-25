import { Link } from 'react-router-dom'

interface LogoProps {
  /** Mark only, for narrow rails. */
  compact?: boolean
  className?: string
}

/** ToDoom brand mark: a checkmark with a small leaf sprouting from its tip. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      className={['logo__mark', className ?? ''].filter(Boolean).join(' ')}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="1" y="1" width="34" height="34" rx="11" className="logo__tile" />
      <path className="logo__check" d="M9.5 19.5 L15 25 L25.5 13" />
      <path className="logo__leaf" d="M25 12 C25.2 8.6 28 6.5 31.6 6.9 C31.5 10.3 28.9 12.8 25 12 Z" />
    </svg>
  )
}

export function Logo({ compact = false, className }: LogoProps) {
  return (
    <Link
      to="/home"
      className={['logo', compact ? 'logo--compact' : '', className ?? ''].filter(Boolean).join(' ')}
      aria-label="ToDoom — Home"
    >
      <LogoMark />
      {!compact && <span className="logo__wordmark">ToDoom</span>}
    </Link>
  )
}
