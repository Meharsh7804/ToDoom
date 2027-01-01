import { useState } from 'react'
import { useApp } from '../context/AppContext'
import type { ThemeMode } from '../types'

const THEMES: { value: ThemeMode; label: string; note: string }[] = [
  { value: 'system', label: 'System', note: 'Follow your device' },
  { value: 'light', label: 'Paper', note: 'Warm daylight' },
  { value: 'dark', label: 'Ink', note: 'Quiet after dark' },
]

function SettingsPage() {
  const { settings, updateSettings, storageMode, firebaseConfigured } = useApp()
  const [error, setError] = useState('')

  const changeTheme = async (theme: ThemeMode) => {
    try {
      await updateSettings({ theme })
      setError('')
    } catch (reason) {
      console.error('[settings] theme update failed', reason)
      setError(reason instanceof Error ? reason.message : 'Could not save the appearance setting.')
    }
  }

  return (
    <div className="space-y-6 pb-6">
      <header>
        <p className="mb-1 font-mono text-[9px] tracking-[0.18em] text-[var(--text-soft)]">PREFERENCES</p>
        <h1 className="font-display text-[34px] leading-none text-[var(--text)]">Settings</h1>
      </header>

      <section className="editorial-panel">
        <h2 className="font-display text-[22px] text-[var(--text)]">Appearance</h2>
        <p className="mt-1 text-[12px] text-[var(--text-muted)]">The circadian phase adjusts the ink tone through the day.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {THEMES.map((theme) => (
            <button
              key={theme.value}
              type="button"
              aria-pressed={settings.theme === theme.value}
              onClick={() => void changeTheme(theme.value)}
              className={`min-w-[96px] rounded-full border px-3.5 py-2 text-left ${
                settings.theme === theme.value
                  ? 'border-[var(--accent-line)] text-[var(--text)]'
                  : 'border-[var(--border)] text-[var(--text-muted)]'
              }`}
            >
              <span className="block text-[11px] font-medium">{theme.label}</span>
              <span className="mt-0.5 block text-[9px] text-[var(--text-soft)]">{theme.note}</span>
            </button>
          ))}
        </div>
        {error && <p role="alert" className="mt-3 text-[11px] text-[var(--danger)]">{error}</p>}
      </section>

      <section className="editorial-panel">
        <h2 className="font-display text-[22px] text-[var(--text)]">Your data</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-muted)]">
          {storageMode === 'firebase' && firebaseConfigured
            ? 'Your changes are stored locally for offline use and synced with your account when connected.'
            : 'Your habits are stored on this device and remain available offline.'}
        </p>
        <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--text-soft)]">
          {storageMode === 'firebase' && firebaseConfigured ? 'LOCAL CACHE · CLOUD SYNC' : 'ON-DEVICE · OFFLINE FIRST'}
        </p>
      </section>
    </div>
  )
}

export default SettingsPage
