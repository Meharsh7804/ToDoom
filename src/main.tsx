import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { registerSW } from 'virtual:pwa-register'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)


// Register service worker (vite-plugin-pwa)
registerSW({
  immediate: true,
  onOfflineReady() {
    console.log('[pwa] app ready to work offline')
  },
})
