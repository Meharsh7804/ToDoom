import type { ReactNode } from 'react'
import {
  BarChart3,
  BookOpen,
  Home,
  ListChecks,
  Plus,
  Settings as SettingsIcon,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { formatDisplayDate, todayKey } from '../utils'

export type TabId = 'today' | 'habits' | 'journal' | 'analytics' | 'settings'

interface NavItem {
  id: TabId
  label: string
  icon: typeof Home
}

const navItems: NavItem[] = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'habits', label: 'Habits', icon: ListChecks },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
]

function NavigationItems({
  active,
  onChange,
  mobile = false,
}: {
  active: TabId
  onChange: (id: TabId) => void
  mobile?: boolean
}) {
  const items = mobile ? navItems.filter((item) => item.id !== 'settings') : navItems
  return items.map((item) => {
    const Icon = item.icon
    const isActive = active === item.id
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onChange(item.id)}
        className={mobile ? 'nav-item' : 'nav-rail-item'}
        aria-current={isActive ? 'page' : undefined}
        aria-label={item.label}
      >
        <Icon size={mobile ? 19 : 17} strokeWidth={isActive ? 2 : 1.7} />
        <span className={mobile ? 'text-[10px] font-medium tracking-[0.01em]' : 'text-[13px] font-medium'}>
          {item.label}
        </span>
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
    <nav className="floating-nav md:hidden" aria-label="Main navigation">
      <div className="flex items-center justify-between">
        <NavigationItems active={active} onChange={onChange} mobile />
      </div>
    </nav>
  )
}

export function Sidebar({
  active,
  onChange,
  phaseLabel,
  onQuickAdd,
}: {
  active: TabId
  onChange: (id: TabId) => void
  phaseLabel: string
  onQuickAdd: () => void
}) {
  const { settings } = useApp()
  const displayName = settings.userName.trim() || 'Your practice'
  const initial = settings.userName.trim().slice(0, 1).toUpperCase() || 'T'

  return (
    <aside className="app-sidebar hidden h-screen w-64 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] p-6 md:sticky md:top-0 md:flex">
      <button type="button" onClick={() => onChange('today')} className="sidebar-brand mb-8 flex items-center gap-3">
        <img src="/icons/icon-512.png" alt="" width="42" height="42" className="h-[42px] w-[42px] rounded-xl" />
        <span className="font-display text-[25px] leading-none text-[var(--text)]">ToDoom</span>
      </button>

      <div className="sidebar-day mb-8">
        <time dateTime={todayKey()} className="block font-mono text-[11px] tracking-[0.02em] text-[var(--text-muted)]">
          {formatDisplayDate(todayKey())}
        </time>
        <span className="mt-3 inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-elev)] px-3 py-1.5 text-[11px] text-[var(--text-muted)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
          {phaseLabel}
        </span>
      </div>

      <p className="mb-3 pl-3 font-mono text-[9px] uppercase tracking-[0.18em] text-[var(--text-soft)]">Workspace</p>
      <nav className="flex flex-col gap-1" aria-label="Main navigation">
        <NavigationItems active={active} onChange={onChange} />
      </nav>

      <div className="mt-auto border-t border-[var(--border-subtle)] pt-5">
        <button type="button" onClick={onQuickAdd} className="sidebar-quick-add mb-5 w-full">
          <Plus size={16} /> Quick add habit
        </button>
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[var(--accent-line)] bg-[var(--accent-soft)] font-mono text-[12px] text-[var(--accent)]">
            {initial}
          </span>
          <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-[var(--text)]">{displayName}</span>
          <button
            type="button"
            onClick={() => onChange('settings')}
            aria-label="Open settings"
            className="sidebar-profile-settings"
          >
            <SettingsIcon size={15} />
          </button>
        </div>
      </div>
    </aside>
  )
}

export function AppShell({
  active,
  onChange,
  phaseLabel,
  onQuickAdd,
  children,
}: {
  active: TabId
  onChange: (id: TabId) => void
  phaseLabel: string
  onQuickAdd: () => void
  children: ReactNode
}) {
  return (
    <div className="app-shell min-h-dvh w-full overflow-x-clip bg-[var(--bg)] text-[var(--text)] md:flex">
      <Sidebar active={active} onChange={onChange} phaseLabel={phaseLabel} onQuickAdd={onQuickAdd} />
      <div className="min-w-0 flex-1 overflow-x-hidden md:h-screen md:overflow-y-auto">
        <header className="mx-auto flex w-full max-w-7xl items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5 md:hidden">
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
        </header>
        <main className="mx-auto w-full max-w-7xl px-5 pb-32 pt-5 sm:px-6 md:px-8 md:py-8 lg:px-12">
          {children}
        </main>
      </div>
      <BottomNav active={active} onChange={onChange} />
    </div>
  )
}
