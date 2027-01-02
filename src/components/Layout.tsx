import type { ReactNode } from 'react'
import {
  BarChart3,
  BookOpen,
  Flame,
  Home,
  ListChecks,
  Plus,
  Settings as SettingsIcon,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import {
  computeStreak,
  getTodayProgress,
  isHabitDueOnDate,
  isWeeklyHabit,
} from '../services/streakEngine'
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
        className={mobile ? 'nav-item' : 'nav-rail-item flex w-full items-center justify-start gap-3 text-left'}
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
  const { settings, habits, logs } = useApp()
  const displayName = settings.userName.trim() || 'Your practice'
  const initial = settings.userName.trim().slice(0, 1).toUpperCase() || 'T'
  const today = todayKey()
  const progress = getTodayProgress(habits, logs, today)
  const topStreak = habits
    .filter((habit) => !habit.archived && !habit.paused && (isWeeklyHabit(habit) || isHabitDueOnDate(habit, today)))
    .reduce((best, habit) => Math.max(best, computeStreak(habit, logs, today).currentStreak), 0)
  const progressMax = Math.max(1, progress.total)

  return (
    <aside className="app-sidebar hidden h-screen w-52 shrink-0 flex-col overflow-y-auto border-r border-[var(--border)] bg-[var(--surface)] p-4 md:sticky md:top-0 md:flex lg:w-64 lg:p-5">
      <div className="sidebar-head">
        <button type="button" onClick={() => onChange('today')} className="sidebar-brand">
          <img src="/icons/icon-512.png" alt="" width={36} height={36} className="h-9 w-9 rounded-[11px]" />
          <span className="font-display text-[22px] leading-none text-[var(--text)] lg:text-[24px]">ToDoom</span>
        </button>
        <div className="sidebar-day">
          <time dateTime={today} className="sidebar-date">
            {formatDisplayDate(today)}
          </time>
          <span className="sidebar-phase">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            {phaseLabel}
          </span>
        </div>
      </div>

      <p className="sidebar-section-label">Workspace</p>
      <nav className="sidebar-nav flex w-full flex-col gap-0.5" aria-label="Main navigation">
        <NavigationItems active={active} onChange={onChange} />
      </nav>

      <section className="sidebar-momentum" aria-label="Today's progress">
        <div className="sidebar-momentum-head">
          <span>Today</span>
          <span>{progress.done}/{progress.total}</span>
        </div>
        <div
          className="sidebar-progress"
          role="progressbar"
          aria-label="Today's habit progress"
          aria-valuemin={0}
          aria-valuemax={progressMax}
          aria-valuenow={progress.done}
        >
          <span style={{ width: `${progress.percent}%` }} />
        </div>
        <div className="sidebar-quick-stats">
          <span>
            <Flame size={11} />
            {topStreak > 0 ? `${topStreak}d streak` : 'Start a streak'}
          </span>
          <span>{progress.percent}%</span>
        </div>
      </section>

      <div className="sidebar-footer">
        <button
          type="button"
          onClick={onQuickAdd}
          className="sidebar-quick-add flex w-full items-center justify-start gap-2 text-left"
        >
          <Plus size={15} /> Quick add habit
        </button>
        <div className="sidebar-profile">
          <span className="sidebar-avatar">{initial}</span>
          <span className="sidebar-profile-name">
            <span className="truncate text-[12px] font-medium text-[var(--text)]">{displayName}</span>
            <span className="sidebar-profile-sub">Personal space</span>
          </span>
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
        <main className="mx-auto w-full max-w-7xl px-5 pb-32 pt-5 sm:px-6 md:px-7 md:py-7 lg:px-10 lg:py-8 xl:px-12">
          {children}
        </main>
      </div>
      <BottomNav active={active} onChange={onChange} />
    </div>
  )
}
