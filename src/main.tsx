import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// Self-hosted open-source fonts (SIL Open Font License) — no runtime network calls.
import '@fontsource-variable/manrope'
import '@fontsource-variable/inter'

// Styles are imported once in a deterministic cascade order.
import './styles/tokens.css'
import './styles/themes.css'
import './styles/base.css'
import './components/ui/ui.css'
import './components/ui/feature-notice.css'
import './components/theme/theme-selector.css'
import './components/companion/companion.css'
import './components/navigation/navigation.css'
import './components/habits/habits.css'
import './layouts/app-shell.css'
import './pages/pages.css'
import './pages/progression.css'
import './pages/world.css'
import './styles/mobile.css'
import './components/companion/presence.css'

import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
