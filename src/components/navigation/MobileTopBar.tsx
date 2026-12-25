import { Link } from 'react-router-dom'
import { useTheme } from '../../theme/ThemeContext'
import { ThemeGlyph } from '../theme/ThemeSelector'
import { IconButton } from '../ui/IconButton'
import { Avatar } from '../ui/Avatar'
import { Logo } from '../brand/Logo'
import { USER } from '../../data/mock'

interface MobileTopBarProps {
  onOpenTheme: () => void
}

export function MobileTopBar({ onOpenTheme }: MobileTopBarProps) {
  const { resolved } = useTheme()

  return (
    <header className="mobile-topbar">
      <Logo />
      <div className="mobile-topbar__actions">
        <IconButton
          label="Change atmosphere"
          icon={<ThemeGlyph mode={resolved} size={19} />}
          variant="surface"
          size="md"
          onClick={onOpenTheme}
        />
        <Link to="/profile" className="mobile-topbar__avatar" aria-label={`Open ${USER.name}’s profile`}>
          <Avatar name={USER.name} size="sm" />
        </Link>
      </div>
    </header>
  )
}
