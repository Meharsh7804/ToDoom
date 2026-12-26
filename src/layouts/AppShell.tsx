import { Suspense, useEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { FloatingDock } from '../components/navigation/FloatingDock'
import { MobileTopBar } from '../components/navigation/MobileTopBar'
import { Sidebar } from '../components/navigation/Sidebar'
import { TabletRail } from '../components/navigation/TabletRail'
import { ThemeDialog } from '../components/theme/ThemeDialog'
import { usePreviewData } from '../state/preview-data'

/**
 * Responsive application frame:
 *  - Mobile  (<768px):  top bar, single column, floating dock
 *  - Tablet  (768–1199): compact icon rail, single workspace column
 *  - Desktop (>=1200):  sidebar 240px and the page workspace
 *
 * Momo lives inside each page's own layout as a contextual, non-verbal
 * presence rather than in a global panel or floating overlay.
 */
export function AppShell() {
  const location = useLocation()
  const { error, setError, todayKey, ready, emitCompanionEvent } = usePreviewData()
  const [themeDialogOpen, setThemeDialogOpen] = useState(false)
  const openedPlanDate = useRef<string | null>(null)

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
    <div className="app-shell">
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

      <FloatingDock />
      <ThemeDialog open={themeDialogOpen} onClose={() => setThemeDialogOpen(false)} />
    </div>
  )
}
