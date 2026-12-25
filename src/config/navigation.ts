import { Gift, Home, ListChecks, Sparkles, TrendingUp, UserRound, type LucideIcon } from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  /** Compact label for the mobile dock / tablet rail. */
  shortLabel?: string
  icon: LucideIcon
}

export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/home', label: 'Home', icon: Home },
  { to: '/habits', label: 'Habits', icon: ListChecks },
  { to: '/growth', label: 'Growth', icon: TrendingUp },
  { to: '/companion', label: 'Companion', shortLabel: 'Momo', icon: Sparkles },
  { to: '/rewards', label: 'Rewards', icon: Gift },
  { to: '/profile', label: 'Profile', icon: UserRound },
]

export const APP_TAGLINE = 'Become someone you’re proud of.'
