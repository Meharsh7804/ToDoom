import { lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useSearchParams } from 'react-router-dom'
import { ThemeProvider } from './theme'
import { PreviewDataProvider } from './state/PreviewDataProvider'
import { AppShell } from './layouts/AppShell'
import { usePreviewData } from './state/preview-data'

const HomePage = lazy(() => import('./pages/HomePage').then(({ HomePage }) => ({ default: HomePage })))
const HabitsPage = lazy(() => import('./pages/HabitsPage').then(({ HabitsPage }) => ({ default: HabitsPage })))
const GrowthPage = lazy(() => import('./pages/GrowthPage').then(({ GrowthPage }) => ({ default: GrowthPage })))
const ReviewsPage = lazy(() => import('./pages/ReviewsPage').then(({ ReviewsPage }) => ({ default: ReviewsPage })))
const CompanionStudioPage = lazy(() => import('./pages/CompanionStudioPage').then(({ CompanionStudioPage }) => ({ default: CompanionStudioPage })))
const RewardsPage = lazy(() => import('./pages/RewardsPage').then(({ RewardsPage }) => ({ default: RewardsPage })))
const WorldPage = lazy(() => import('./pages/WorldPage').then(({ WorldPage }) => ({ default: WorldPage })))
const ProfilePage = lazy(() => import('./pages/ProfilePage').then(({ ProfilePage }) => ({ default: ProfilePage })))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then(({ NotFoundPage }) => ({ default: NotFoundPage })))
const CalendarPage = lazy(() => import('./pages/CalendarPage').then(({ CalendarPage }) => ({ default: CalendarPage })))
const OnboardingPage = lazy(() => import('./pages/OnboardingPage').then(({ OnboardingPage }) => ({ default: OnboardingPage })))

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
