import { Link, NavLink } from 'react-router-dom'
import { useTheme } from '../../theme/ThemeContext'
import { NAV_ITEMS } from '../../config/navigation'
import { Logo } from '../brand/Logo'
import { ThemeGlyph } from '../theme/ThemeSelector'
import { Avatar } from '../ui/Avatar'
import { IconButton } from '../ui/IconButton'
import { usePreviewData } from '../../state/preview-data'

interface TabletRailProps {
  onOpenTheme: () => void
}

/** Compact icon rail for tablet widths (768–1199px). */
export function TabletRail({ onOpenTheme }: TabletRailProps) {
  const { resolved } = useTheme()
  const { profile } = usePreviewData()
  const displayName = profile?.displayName || 'Your profile'

  return (
    <aside className="tablet-rail" aria-label="Sidebar">
      <Logo compact />
      <nav className="tablet-rail__nav" aria-label="Primary">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              aria-label={item.label}
              className={({ isActive }) =>
                ['tablet-rail__link', isActive ? 'is-active' : ''].filter(Boolean).join(' ')
              }
            >
              <Icon size={20} strokeWidth={2} aria-hidden="true" />
              <span className="tablet-rail__label">{item.shortLabel ?? item.label}</span>
            </NavLink>
          )
        })}
      </nav>
      <div className="tablet-rail__footer">
        <IconButton
          label="Change atmosphere"
          icon={<ThemeGlyph mode={resolved} size={19} />}
          variant="surface"
          size="md"
          onClick={onOpenTheme}
        />
        <Link to="/profile" className="tablet-rail__avatar" aria-label={`Open ${displayName} profile`}>
          <Avatar name={profile?.displayName || 'ToDoom'} initials={profile?.avatarInitials} size="sm" />
        </Link>
      </div>
    </aside>
  )
}
