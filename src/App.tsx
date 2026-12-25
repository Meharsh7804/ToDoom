import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from './theme'
import { PreviewDataProvider } from './state/PreviewDataProvider'
import { AppShell } from './layouts/AppShell'
import { HomePage } from './pages/HomePage'
import { HabitsPage } from './pages/HabitsPage'
import { GrowthPage } from './pages/GrowthPage'
import { RewardsPage } from './pages/RewardsPage'
import { ProfilePage } from './pages/ProfilePage'
import { NotFoundPage } from './pages/NotFoundPage'

export default function App() {
  return (
    <ThemeProvider>
      <PreviewDataProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<Navigate to="/home" replace />} />
              <Route path="/home" element={<HomePage />} />
              <Route path="/habits" element={<HabitsPage />} />
              <Route path="/growth" element={<GrowthPage />} />
              <Route path="/rewards" element={<RewardsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </PreviewDataProvider>
    </ThemeProvider>
  )
}
