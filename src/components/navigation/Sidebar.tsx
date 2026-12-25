import { Link, NavLink } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { APP_TAGLINE, NAV_ITEMS } from '../../config/navigation'
import { Avatar } from '../ui/Avatar'
import { Logo } from '../brand/Logo'
import { ThemeQuickSwitch } from '../theme/ThemeSelector'
import { usePreviewData } from '../../state/preview-data'

/** Persistent left sidebar for desktop (>=1200px). */
export function Sidebar() {
  const { profile } = usePreviewData()
  const displayName = profile?.displayName || 'Your profile'
  return (
    <aside className="sidebar" aria-label="Sidebar">
      <div className="sidebar__top">
        <Logo />
        <p className="sidebar__tagline">{APP_TAGLINE}</p>
      </div>

      <nav className="sidebar__nav" aria-label="Primary">
        <p className="sidebar__nav-label">Your space</p>
        <ul className="sidebar__list">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className={({ isActive }) =>
                    ['sidebar__link', isActive ? 'is-active' : ''].filter(Boolean).join(' ')
                  }
                >
                  <Icon size={18} strokeWidth={2} aria-hidden="true" />
                  <span>{item.label}</span>
                  <span className="sidebar__link-dot" aria-hidden="true" />
                </NavLink>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="sidebar__spacer" />

      <div className="sidebar__footer">
        <div className="sidebar__atmosphere">
          <span className="sidebar__atmosphere-label">Atmosphere</span>
          <ThemeQuickSwitch />
        </div>

        <Link to="/profile" className="sidebar__profile">
          <Avatar name={profile?.displayName || 'ToDoom'} initials={profile?.avatarInitials} size="md" />
          <span className="sidebar__profile-text">
            <span className="sidebar__profile-name">{displayName}</span>
            <span className="sidebar__profile-meta">Saved on this device</span>
          </span>
          <ChevronRight size={16} aria-hidden="true" className="sidebar__profile-chevron" />
        </Link>

        <p className="sidebar__preview-note">Private · stored locally</p>
      </div>
    </aside>
  )
}
