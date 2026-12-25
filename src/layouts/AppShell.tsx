import { Suspense, useEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { getCompanionPanel } from '../data/companion'
import { FloatingDock } from '../components/navigation/FloatingDock'
import { MobileTopBar } from '../components/navigation/MobileTopBar'
import { Sidebar } from '../components/navigation/Sidebar'
import { TabletRail } from '../components/navigation/TabletRail'
import { CompanionPanel } from '../components/companion/CompanionPanel'
import { ThemeDialog } from '../components/theme/ThemeDialog'
import { usePreviewData } from '../state/preview-data'
import { addCalendarDays, isHabitScheduledOn } from '../domain/habits/scheduling'

/**
 * Responsive application frame:
 *  - Mobile  (<768px):  top bar, single column, floating dock, inline companion moments
 *  - Tablet  (768–1199): compact icon rail, single workspace column, inline companion moments
 *  - Desktop (>=1200):  sidebar 240px, workspace, contextual companion panel on the right
 *                       for routes that declare one (Home, Growth)
 */
export function AppShell() {
  const location = useLocation()
  const { error, setError, profile, habits, todayTasks, completions, todayKey, ready, emitCompanionEvent } = usePreviewData()
  const [themeDialogOpen, setThemeDialogOpen] = useState(false)
  const openedPlanDate = useRef<string | null>(null)
  const basePanel = getCompanionPanel(location.pathname)
  const completedToday = completions.filter((item) => item.scheduledDate === todayKey && item.status === 'completed').length
  const scheduledToday = habits.filter((habit) => isHabitScheduledOn(habit, todayKey, profile?.timezone)).length
  const completedTasks = todayTasks.filter((task) => task.status === 'completed').length
  const panelConfig = basePanel && location.pathname === '/home'
    ? {
        ...basePanel,
        context: `${completedToday + completedTasks} of ${scheduledToday + todayTasks.length} planned activities kept`,
        message: completedToday + completedTasks === 0
          ? `Welcome${profile?.displayName ? `, ${profile.displayName}` : ''}. We can start small today.`
          : completedToday + completedTasks === scheduledToday + todayTasks.length
            ? 'You completed the activities you planned. Take a moment to appreciate that.'
            : `You have recorded ${completedToday + completedTasks} small ${completedToday + completedTasks === 1 ? 'win' : 'wins'} today.`,
        detail: 'A day does not need to be perfect to count.',
      }
    : basePanel && location.pathname === '/growth'
      ? {
          ...basePanel,
          context: `${completions.filter((item) => item.scheduledDate >= addCalendarDays(todayKey, -29) && item.scheduledDate <= todayKey && item.status !== 'skipped').length} saved habit actions in the last 30 days`,
          message: 'Your saved activity can help you notice patterns over time.',
          detail: 'The Growth page shows records from your own scheduled habits.',
        }
      : basePanel

  // Reset scroll position on route change.
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [location.pathname])

  useEffect(() => {
    if (!ready || location.pathname !== '/home' || openedPlanDate.current === todayKey) return
    openedPlanDate.current = todayKey
    void emitCompanionEvent({
      eventType: 'DAILY_PLAN_OPENED',
      entityId: todayKey,
      dedupeKey: `daily-plan-open:${todayKey}`,
    })
  }, [ready, location.pathname, todayKey, emitCompanionEvent])

  return (
    <div className="app-shell" data-panel={panelConfig ? 'true' : 'false'}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <MobileTopBar onOpenTheme={() => setThemeDialogOpen(true)} />
      <TabletRail onOpenTheme={() => setThemeDialogOpen(true)} />
      <Sidebar />

      <div className="app-shell__workspace">
        <main id="main-content" className="app-shell__main" tabIndex={-1}>
          {error && <div className="data-alert app-shell__data-alert" role="alert"><span>{error}</span><button type="button" onClick={() => setError(null)}>Dismiss</button></div>}
          <div className="app-shell__page" key={location.pathname}>
            <Suspense fallback={<div className="page" role="status">Loading this page…</div>}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>

      {panelConfig && <CompanionPanel config={panelConfig} />}

      <FloatingDock />
      <ThemeDialog open={themeDialogOpen} onClose={() => setThemeDialogOpen(false)} />
    </div>
  )
}
