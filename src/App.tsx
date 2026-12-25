import { BrowserRouter, Navigate, Route, Routes, useSearchParams } from 'react-router-dom'
import { ThemeProvider } from './theme'
import { PreviewDataProvider } from './state/PreviewDataProvider'
import { AppShell } from './layouts/AppShell'
import { HomePage } from './pages/HomePage'
import { HabitsPage } from './pages/HabitsPage'
import { GrowthPage } from './pages/GrowthPage'
import { ReviewsPage } from './pages/ReviewsPage'
import { CompanionStudioPage } from './pages/CompanionStudioPage'
import { RewardsPage } from './pages/RewardsPage'
import { WorldPage } from './pages/WorldPage'
import { ProfilePage } from './pages/ProfilePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { CalendarPage } from './pages/CalendarPage'
import { OnboardingPage } from './pages/OnboardingPage'
import { usePreviewData } from './state/preview-data'

function HomeEntry() {
  const { ready, profile } = usePreviewData()
  if (!ready) return null
  if (!profile?.onboardingCompletedAt) return <Navigate to="/onboarding" replace />
  return <HomePage />
}

function OnboardingEntry() {
  const { ready, profile } = usePreviewData()
  const [searchParams] = useSearchParams()
  if (!ready) return null
  if (profile?.onboardingCompletedAt && searchParams.get('edit') !== '1') return <Navigate to="/home" replace />
  return <OnboardingPage />
}

export default function App() {
  return (
    <ThemeProvider>
      <PreviewDataProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<Navigate to="/home" replace />} />
              <Route path="/home" element={<HomeEntry />} />
              <Route path="/habits" element={<HabitsPage />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/onboarding" element={<OnboardingEntry />} />
              <Route path="/growth" element={<GrowthPage />} />
              <Route path="/reviews" element={<ReviewsPage />} />
              <Route path="/companion" element={<CompanionStudioPage />} />
              <Route path="/rewards" element={<RewardsPage />} />
              <Route path="/world" element={<WorldPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </PreviewDataProvider>
    </ThemeProvider>
  )
}
