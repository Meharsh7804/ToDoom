import { useState, type ReactNode } from 'react'
import {
  Home,
  ListChecks,
  BarChart3,
  Settings as SettingsIcon,
  BookOpen,
  Sprout,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { formatDisplayDate, todayKey } from '../utils'

export type TabId = 'today' | 'habits' | 'journal' | 'analytics' | 'settings'

interface NavItem {
  id: Exclude<TabId, 'settings'>
  label: string
  icon: typeof Home
}

const navItems: NavItem[] = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'habits', label: 'Habits', icon: ListChecks },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
]

function NavigationItems({
  active,
  onChange,
  mobile = false,
  compact = false,
}: {
  active: TabId
  onChange: (id: TabId) => void
  mobile?: boolean
  compact?: boolean
}) {
  return navItems.map((item) => {
    const Icon = item.icon
    const isActive = active === item.id
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onChange(item.id)}
        className={mobile ? 'nav-item' : compact ? 'nav-rail-item nav-rail-item-compact' : 'nav-rail-item'}
        aria-current={isActive ? 'page' : undefined}
        aria-label={item.label}
      >
        <Icon size={mobile ? 19 : 17} strokeWidth={isActive ? 2 : 1.7} />
        <span className={mobile ? 'text-[10px] font-medium tracking-[0.01em]' : compact ? 'sr-only' : 'text-[13px] font-medium'}>{item.label}</span>
      </button>
    )
  })
}

export function BottomNav({
  active,
  onChange,
}: {
  active: TabId
  onChange: (id: TabId) => void
}) {
  return (
    <nav className="floating-nav lg:hidden" aria-label="Main navigation">
      <div className="flex items-center justify-between">
        <NavigationItems active={active} onChange={onChange} mobile />
      </div>
    </nav>
  )
}

export function Sidebar({
  active,
  onChange,
  compact,
  onToggleCompact,
}: {
  active: TabId
  onChange: (id: TabId) => void
  compact: boolean
  onToggleCompact: () => void
}) {
  return (
    <aside className={`hidden shrink-0 border-r border-[var(--border)] py-7 lg:flex lg:flex-col ${compact ? 'w-[72px] items-center px-3' : 'w-[220px] px-5'}`}>
      <div className={`mb-12 flex items-center gap-3 ${compact ? 'justify-center' : ''}`}>
        <Sprout size={19} strokeWidth={1.5} className="text-[var(--accent)]" />
        {!compact && <span className="font-display text-[25px] leading-none text-[var(--text)]">ToDoom</span>}
      </div>
      {!compact && <p className="mb-3 pl-4 text-[9px] font-semibold uppercase tracking-[0.2em] text-[var(--text-soft)]">Workspace</p>}
      <nav className="flex flex-col gap-1.5" aria-label="Main navigation">
        <NavigationItems active={active} onChange={onChange} compact={compact} />
      </nav>
      <div className={`mt-auto border-t border-[var(--border-subtle)] pt-4 ${compact ? 'flex justify-center' : ''}`}>
        <button
          type="button"
          onClick={onToggleCompact}
          aria-label={compact ? 'Expand navigation rail' : 'Collapse navigation rail'}
          aria-pressed={compact}
          className="grid h-8 w-8 place-items-center rounded-full text-[var(--text-soft)] transition-colors hover:text-[var(--text)]"
        >
          {compact ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>
        {!compact && (
          <span className="mt-2 block text-[10px] tracking-[0.1em] text-[var(--text-soft)]">
            DAILY PRACTICE · {new Date().getFullYear()}
          </span>
        )}
      </div>
    </aside>
  )
}

export function AppShell({
  active,
  onChange,
  phaseLabel,
  children,
}: {
  active: TabId
  onChange: (id: TabId) => void
  phaseLabel: string
  children: ReactNode
}) {
  const [railCompact, setRailCompact] = useState(false)

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)] lg:flex">
      <Sidebar
        active={active}
        onChange={onChange}
        compact={railCompact}
        onToggleCompact={() => setRailCompact((compact) => !compact)}
      />
      <div className="min-w-0 flex-1">
        <div className="mx-auto flex w-full max-w-[780px] items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5 lg:border-0 lg:px-0 lg:pt-7">
          <time dateTime={todayKey()} className="font-mono text-[10px] tracking-[0.02em] text-[var(--text-muted)] sm:text-[11px]">
            {formatDisplayDate(todayKey())}
          </time>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              {phaseLabel}
            </span>
            <span aria-hidden="true" className="h-3.5 w-px bg-[var(--border)]" />
            <button
              type="button"
              onClick={() => onChange('settings')}
              aria-label="Open settings"
              aria-current={active === 'settings' ? 'page' : undefined}
              className="rounded-full p-1.5 text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
            >
              <SettingsIcon size={16} strokeWidth={1.7} />
            </button>
          </div>
        </div>
        <main className="desktop-workspace mx-auto px-0 pb-32 pt-5 lg:pb-12 lg:pt-4">
          <div className="mobile-reading-column mx-auto px-5 lg:px-0">{children}</div>
        </main>
      </div>
      <BottomNav active={active} onChange={onChange} />
    </div>
  )
}
