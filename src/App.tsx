import { useState } from "react"
import { AppProvider, useApp } from "./context/AppContext"
import { AppShell, type TabId } from "./components/Layout"
import TodayPage from "./pages/Today"
import HabitsPage from "./pages/Habits"
import AnalyticsPage from "./pages/Analytics"
import JournalPage from "./pages/JournalPage"
import SettingsPage from "./pages/Settings"
import { Onboarding } from "./components/Onboarding"
import { useCircadianTheme } from "./themeEngine"

function AppInner() {
  const { ready, settings } = useApp()
  const { phaseLabel } = useCircadianTheme(settings)
  const [tab, setTab] = useState<TabId>("today")
  const [returnTab, setReturnTab] = useState<TabId>("today")
  const [quickAddToken, setQuickAddToken] = useState(0)
  const changeTab = (nextTab: TabId) => {
    if (nextTab === "settings" && tab !== "settings") setReturnTab(tab)
    setTab(nextTab)
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-[var(--text)]">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--accent)]" />
          <p className="text-sm text-[var(--text-muted)]">Preparing your space.</p>
        </div>
      </div>
    )
  }

  if (!settings.onboardingComplete) {
    return <Onboarding />
  }

  return (
    <AppShell
      active={tab}
      onChange={changeTab}
      phaseLabel={phaseLabel}
      onQuickAdd={() => {
        changeTab("habits")
        setQuickAddToken((token) => token + 1)
      }}
    >
      {tab === "today" && <TodayPage onNavigate={setTab} />}
      {tab === "habits" && (
        <HabitsPage
          quickAddToken={quickAddToken}
          onQuickAddConsumed={() => setQuickAddToken(0)}
        />
      )}
      {tab === "analytics" && <AnalyticsPage />}
      {tab === "journal" && <JournalPage />}
      {tab === "settings" && <SettingsPage onBack={() => changeTab(returnTab)} />}
    </AppShell>
  )
}

export default function App() {
  return (
    <AppProvider>
      <AppInner />
    </AppProvider>
  )
}