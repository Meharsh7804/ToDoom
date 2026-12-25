import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { getCompanionPanel } from '../data/companion'
import { FloatingDock } from '../components/navigation/FloatingDock'
import { MobileTopBar } from '../components/navigation/MobileTopBar'
import { Sidebar } from '../components/navigation/Sidebar'
import { TabletRail } from '../components/navigation/TabletRail'
import { CompanionPanel } from '../components/companion/CompanionPanel'
import { ThemeDialog } from '../components/theme/ThemeDialog'

/**
 * Responsive application frame:
 *  - Mobile  (<768px):  top bar, single column, floating dock, inline companion moments
 *  - Tablet  (768–1199): compact icon rail, single workspace column, inline companion moments
 *  - Desktop (>=1200):  sidebar 240px, workspace, contextual companion panel on the right
 *                       for routes that declare one (Home, Growth)
 */
export function AppShell() {
  const location = useLocation()
  const [themeDialogOpen, setThemeDialogOpen] = useState(false)
  const panelConfig = getCompanionPanel(location.pathname)

  // Reset scroll position on route change.
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [location.pathname])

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
          <div className="app-shell__page" key={location.pathname}>
            <Outlet />
          </div>
        </main>
      </div>

      {panelConfig && <CompanionPanel config={panelConfig} />}

      <FloatingDock />
      <ThemeDialog open={themeDialogOpen} onClose={() => setThemeDialogOpen(false)} />
    </div>
  )
}
