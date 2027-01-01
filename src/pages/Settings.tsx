import { useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Check,
  Clock3,
  Cloud,
  Download,
  LogOut,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Sun,
  Upload,
  User,
  Volume2,
  X,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import type { CircadianPhase, ThemeMode } from '../types'
import { parseImportFile } from '../services/storageService'
import { notificationPermission, requestNotificationPermission } from '../services/notificationService'
import { applyCircadianAtHour, circadianPhaseAtHour, previewCircadianHour } from '../themeEngine'

const THEMES: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Paper' },
  { value: 'dark', label: 'Ink' },
]

const PHASES: { value: CircadianPhase; label: string }[] = [
  { value: 'dawn', label: 'Dawn' },
  { value: 'daylight', label: 'Daylight' },
  { value: 'golden', label: 'Golden Hour' },
  { value: 'night', label: 'Night' },
]

const ACCENTS = [
  { name: 'ToDoom Gold', value: '#D4A359' },
  { name: 'Terracotta', value: '#C9785A' },
  { name: 'Sage', value: '#71886C' },
  { name: 'Slate Blue', value: '#637C9A' },
  { name: 'Plum', value: '#926F91' },
]

type Feedback = { kind: 'success' | 'error' | 'info'; text: string }

function SettingsPage({ onBack }: { onBack: () => void }) {
  const {
    user,
    settings,
    updateSettings,
    storageMode,
    firebaseConfigured,
    exportJson,
    exportCsv,
    importBackup,
    resetAllData,
    linkGoogle,
    signOutGoogle,
    habits,
    logs,
    tasks,
    journal,
    focusSessions,
  } = useApp()
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [switchPrompt, setSwitchPrompt] = useState(false)
  const [busy, setBusy] = useState(false)
  const [previewHour, setPreviewHour] = useState(() => {
    const now = new Date()
    return now.getHours() + now.getMinutes() / 60
  })
  const [notificationNote, setNotificationNote] = useState('')
  const [backupPreview, setBackupPreview] = useState<{
    file: File
    counts: { habits: number; logs: number; tasks: number; journal: number; focusSessions: number; highlights: number; quotes: number }
  } | null>(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [resetText, setResetText] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const save = async (patch: Partial<typeof settings>, successText = 'Preference saved.') => {
    try {
      await updateSettings(patch)
      setFeedback({ kind: 'success', text: successText })
    } catch (error) {
      console.error('[settings] preference update failed', error)
      setFeedback({ kind: 'error', text: error instanceof Error ? error.message : 'Could not save this preference.' })
    }
  }

  const restoreCircadianTheme = () => {
    applyCircadianAtHour(new Date().getHours() + new Date().getMinutes() / 60, settings)
  }

  const beginGoogleLink = async (allowSwitch = false) => {
    setBusy(true)
    setFeedback(null)
    try {
      const result = await linkGoogle(allowSwitch)
      if (result.error === 'ACCOUNT_EXISTS') {
        setSwitchPrompt(true)
        return
      }
      if (!result.ok) {
        setFeedback({ kind: 'error', text: result.error ?? 'Could not link Google. Please try again.' })
        return
      }
      setSwitchPrompt(false)
      setFeedback({ kind: 'success', text: 'Google account linked. Your data is ready to sync.' })
    } catch (error) {
      console.error('[settings] Google linking failed', error)
      setFeedback({ kind: 'error', text: error instanceof Error ? error.message : 'Could not link Google. Check your connection.' })
    } finally {
      setBusy(false)
    }
  }

  const onBackupSelected = async (file: File | undefined) => {
    if (!file) return
    try {
      const snapshot = parseImportFile(await file.text())
      setBackupPreview({
        file,
        counts: {
          habits: snapshot.habits.length,
          logs: snapshot.logs.length,
          tasks: snapshot.tasks.length,
          journal: snapshot.journal.length,
          focusSessions: snapshot.focusSessions.length,
          highlights: snapshot.highlights?.length ?? 0,
          quotes: snapshot.monthlyQuotes?.length ?? 0,
        },
      })
      setFeedback(null)
    } catch (error) {
      console.error('[settings] backup validation failed', error)
      setFeedback({ kind: 'error', text: error instanceof Error ? error.message : 'This backup file could not be validated.' })
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const confirmBackupRestore = async () => {
    if (!backupPreview) return
    setBusy(true)
    const result = await importBackup(backupPreview.file)
    setBusy(false)
    setBackupPreview(null)
    setFeedback(result.ok
      ? { kind: 'success', text: 'Backup restored. The selected file replaced the current habits, logs, and journal.' }
      : { kind: 'error', text: result.error ?? 'Could not restore this backup.' })
  }

  const confirmReset = async () => {
    if (resetText !== 'RESET') return
    setBusy(true)
    try {
      await resetAllData()
      setFeedback({ kind: 'success', text: 'Your ToDoom data has been reset.' })
      setResetOpen(false)
      setResetText('')
    } catch (error) {
      console.error('[settings] data reset failed', error)
      setFeedback({ kind: 'error', text: error instanceof Error ? error.message : 'Could not reset your data.' })
    } finally {
      setBusy(false)
    }
  }

  const toggleNotifications = async (enabled: boolean) => {
    setNotificationNote('')
    if (!enabled) {
      await save({ notificationsEnabled: false }, 'Reminders turned off.')
      return
    }
    const permission = await requestNotificationPermission()
    if (permission === 'unsupported') {
      setNotificationNote('Notifications are not supported by this browser. Your other settings are unchanged.')
      return
    }
    if (permission !== 'granted') {
      setNotificationNote(permission === 'denied'
        ? 'Notifications are blocked in browser settings. Allow them there, then try again.'
        : 'Notification permission was not granted.')
      return
    }
    await save({ notificationsEnabled: true }, 'Daily reminder enabled.')
    setNotificationNote('Reminder checks run while ToDoom is open; browsers may pause them in the background.')
  }

  const themePhase = circadianPhaseAtHour(previewHour)
  const phaseLabel = PHASES.find((phase) => phase.value === themePhase)?.label ?? 'Dawn'
  const linkedGoogle = Boolean(user && !user.isAnonymous)
  const reminderPermission = notificationPermission()

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-28 md:pb-10">
      <header className="mb-6">
        <button
          type="button"
          onClick={onBack}
          className="mb-3 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-[13px] font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
          aria-label="Back to previous page"
        >
          <ArrowLeft size={16} />
          Back
        </button>
        <p className="mb-1 font-mono text-[9px] tracking-[0.18em] text-[var(--text-soft)]">PREFERENCES</p>
        <h1 className="font-display text-[34px] leading-none text-[var(--text)]">Settings</h1>
        <p className="mt-2 text-[12px] text-[var(--text-muted)]">Shape a quieter space that works the way you do.</p>
      </header>

      {feedback && (
        <p
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-[12px] ${
            feedback.kind === 'error'
              ? 'border-[var(--danger)]/30 text-[var(--danger)]'
              : 'border-[var(--accent-line)] text-[var(--text-muted)]'
          }`}
        >
          {feedback.text}
        </p>
      )}

      <section className="editorial-panel">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="mb-1 font-mono text-[9px] tracking-[0.16em] text-[var(--text-soft)]">ACCOUNT & BACKUP</p>
            <h2 className="font-display text-[22px] text-[var(--text)]">Cloud sync</h2>
          </div>
          <Cloud size={19} className="mt-1 text-[var(--accent)]" aria-hidden="true" />
        </div>
        <div className="mt-4 flex flex-col gap-4 rounded-xl border border-[var(--border)] p-4 sm:flex-row sm:items-center">
          {linkedGoogle && user ? (
            <>
              {user.photoURL
                ? <img src={user.photoURL} alt="" className="h-11 w-11 rounded-full object-cover" />
                : <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent-soft)]"><User size={18} /></span>}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-[var(--text)]">{user.displayName || user.email || 'Google account'}</p>
                {user.email && <p className="truncate text-[11px] text-[var(--text-muted)]">{user.email}</p>}
                <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-[var(--success)]">
                  <Check size={12} /> Synced with Cloud
                </span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setBusy(true)
                  void signOutGoogle().then(() => {
                    setFeedback({ kind: 'success', text: 'Signed out. A local copy of this device’s data is preserved.' })
                  }).catch((error: unknown) => {
                    console.error('[settings] sign out failed', error)
                    setFeedback({ kind: 'error', text: error instanceof Error ? error.message : 'Could not sign out.' })
                  }).finally(() => setBusy(false))
                }}
                className="min-h-11 shrink-0"
              >
                <LogOut size={15} /> Sign out
              </button>
            </>
          ) : (
            <>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)]"><User size={18} /></span>
              <div className="min-w-0 flex-1">
                <span className="inline-flex min-h-7 items-center rounded-full border border-[var(--border)] px-2.5 text-[10px] font-medium text-[var(--text-muted)]">Local / Guest Account</span>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
                  {firebaseConfigured
                    ? 'Your data stays on this device until you link a Google account.'
                    : 'Firebase is not configured, so cloud linking is unavailable.'}
                </p>
              </div>
              <button
                type="button"
                disabled={!firebaseConfigured || busy}
                onClick={() => void beginGoogleLink()}
                className="min-h-11 shrink-0 border-[var(--accent-line)] bg-[var(--accent)] text-[var(--accent-contrast)] disabled:opacity-50"
              >
                {busy ? 'Connecting…' : 'Link Google Account'}
              </button>
            </>
          )}
        </div>
        {switchPrompt && (
          <div role="alertdialog" aria-labelledby="account-switch-title" className="mt-4 rounded-xl border border-[var(--warn)]/40 bg-[var(--surface)] p-4">
            <h3 id="account-switch-title" className="text-[13px] font-semibold text-[var(--text)]">This Google account is already in use</h3>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
              Continue to that account? ToDoom will combine its cloud records with this device’s records. You can cancel and export a backup first.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => void beginGoogleLink(true)} className="min-h-11 bg-[var(--accent)] text-[var(--accent-contrast)]">
                Continue to Google
              </button>
              <button type="button" onClick={() => setSwitchPrompt(false)} className="min-h-11">
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="editorial-panel">
        <div className="flex items-center gap-2">
          <Palette size={17} className="text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-[22px] text-[var(--text)]">Appearance</h2>
        </div>
        <p className="mt-1 text-[12px] text-[var(--text-muted)]">The circadian palette shifts gently through the day.</p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {THEMES.map((theme) => {
            const ThemeIcon = theme.value === 'system' ? Monitor : theme.value === 'light' ? Sun : Moon
            return (
              <button
                key={theme.value}
                type="button"
                aria-pressed={settings.theme === theme.value}
                onClick={() => void save({ theme: theme.value })}
                className={`aspect-square min-w-0 flex-col gap-2 rounded-xl border px-1.5 py-2 text-center ${
                  settings.theme === theme.value ? 'border-[var(--accent-line)] bg-[var(--accent-soft)]' : 'border-[var(--border)]'
                }`}
              >
                <ThemeIcon size={18} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span className="whitespace-nowrap text-[10px] font-medium text-[var(--text)]">{theme.label}</span>
              </button>
            )
          })}
        </div>

        <div className="mt-5 border-t border-[var(--border)] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[12px] font-semibold text-[var(--text)]">Circadian phase</h3>
              <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">Auto follows local time, or lock a phase.</p>
            </div>
            <select
              aria-label="Circadian phase mode"
              value={settings.circadianMode}
              onChange={(event) => void save({ circadianMode: event.target.value as 'auto' | 'locked' })}
              className="min-h-11 rounded-lg border border-[var(--control-border)] bg-[var(--control-bg)] px-3 text-[12px] text-[var(--text)]"
            >
              <option value="auto">Auto · time of day</option>
              <option value="locked">Manual phase lock</option>
            </select>
          </div>
          {settings.circadianMode === 'locked' && (
            <div className="mt-3 flex flex-wrap gap-2">
              {PHASES.map((phase) => (
                <button
                  key={phase.value}
                  type="button"
                  aria-pressed={settings.circadianPhase === phase.value}
                  onClick={() => void save({ circadianPhase: phase.value })}
                  className={`min-h-11 rounded-full px-3 text-[11px] ${
                    settings.circadianPhase === phase.value ? 'border-[var(--accent-line)] bg-[var(--accent-soft)]' : ''
                  }`}
                >
                  {phase.label}
                </button>
              ))}
            </div>
          )}
          <label className="mt-4 block">
            <span className="flex items-center justify-between gap-3 text-[11px] text-[var(--text-muted)]">
              <span>Preview time · {phaseLabel}</span>
              <span className="font-mono tabular-nums">{String(Math.floor(previewHour)).padStart(2, '0')}:{String(Math.round((previewHour % 1) * 60)).padStart(2, '0')}</span>
            </span>
            <input
              aria-label="Preview circadian tones by time"
              type="range"
              min="0"
              max="23.75"
              step="0.25"
              value={previewHour}
              onChange={(event) => {
                const value = Number(event.target.value)
                setPreviewHour(value)
                previewCircadianHour(value, settings)
              }}
              onPointerUp={restoreCircadianTheme}
              onBlur={restoreCircadianTheme}
              className="mt-2 min-h-11 w-full accent-[var(--accent)]"
            />
          </label>
        </div>

        <div className="mt-4 border-t border-[var(--border)] pt-4">
          <h3 className="text-[12px] font-semibold text-[var(--text)]">Accent color</h3>
          <div className="mt-3 flex flex-wrap gap-3">
            {ACCENTS.map((accent) => (
              <button
                key={accent.value}
                type="button"
                aria-label={`${accent.name} accent`}
                aria-pressed={settings.accentColor.toLowerCase() === accent.value.toLowerCase()}
                title={accent.name}
                onClick={() => void save({ accentColor: accent.value })}
                className={`h-11 w-11 rounded-full border-2 p-1 ${
                  settings.accentColor.toLowerCase() === accent.value.toLowerCase() ? 'border-[var(--text)]' : 'border-transparent'
                }`}
              >
                <span className="flex h-full w-full items-center justify-center rounded-full" style={{ backgroundColor: accent.value }}>
                  {settings.accentColor.toLowerCase() === accent.value.toLowerCase() && <Check size={15} color="#211a10" />}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="editorial-panel">
        <div className="flex items-center gap-2">
          <Sun size={17} className="text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-[22px] text-[var(--text)]">Rituals & display</h2>
        </div>
        <div className="flex min-w-0 items-center justify-between gap-3 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-medium text-[var(--text)]">Day starts at</p>
            <p className="mt-0.5 text-[10px] leading-relaxed text-[var(--text-muted)]">Late-night check-ins belong to the previous day.</p>
          </div>
          <select
            aria-label="Day start hour"
            value={settings.dayStartHour}
            onChange={(event) => void save({ dayStartHour: Number(event.target.value) })}
            className="min-h-11 shrink-0 whitespace-nowrap rounded-lg border border-[var(--control-border)] bg-[var(--control-bg)] px-2 text-[12px] text-[var(--text)]"
          >
            {[0, 3, 4, 5, 6].map((hour) => (
              <option key={hour} value={hour}>{hour === 0 ? '12:00 AM' : `${hour}:00 AM`}</option>
            ))}
          </select>
        </div>
        <PreferenceRow
          icon={<span className="text-[12px] font-semibold">Aa</span>}
          label="Compact habit rows"
          detail="Tighter spacing on the Habits screen."
          control={<Switch checked={settings.compactHabitRows} label="Compact habit rows" onChange={(checked) => void save({ compactHabitRows: checked })} />}
        />
        <PreferenceRow
          icon={<Moon size={16} />}
          label="Reduced motion"
          detail="Use calmer, minimal transitions."
          control={<Switch checked={settings.reduceMotion} label="Reduced motion" onChange={(checked) => void save({ reduceMotion: checked })} />}
        />
        <PreferenceRow
          icon={<Volume2 size={16} />}
          label="Check-off feedback"
          detail="A quiet chime and haptic pulse when supported."
          control={<Switch checked={settings.audioFeedback} label="Check-off audio and haptic feedback" onChange={(checked) => void save({ audioFeedback: checked })} />}
        />
      </section>

      <section className="editorial-panel">
        <div className="flex items-center gap-2">
          <Bell size={17} className="text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-[22px] text-[var(--text)]">Reminders</h2>
        </div>
        <div className="flex min-w-0 items-center justify-between gap-3 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-medium text-[var(--text)]">Daily check-in reminder</p>
            <p className="mt-0.5 text-[10px] leading-relaxed text-[var(--text-muted)]">
              {reminderPermission === 'unsupported' ? 'Notifications are unsupported here.' : `Permission: ${reminderPermission}`}
            </p>
          </div>
          <Switch checked={settings.notificationsEnabled} label="Daily check-in reminder" onChange={(checked) => void toggleNotifications(checked)} />
        </div>
        <PreferenceRow
          icon={<Clock3 size={16} />}
          label="Preferred time"
          detail="Reminder time uses your device’s local time."
          control={
            <input
              aria-label="Preferred reminder time"
              type="time"
              value={settings.reminderTime}
              onChange={(event) => void save({ reminderTime: event.target.value })}
              className="min-h-11 rounded-lg border border-[var(--control-border)] bg-[var(--control-bg)] px-2 text-[12px] text-[var(--text)]"
            />
          }
        />
        {notificationNote && <p role="status" className="mt-3 text-[11px] leading-relaxed text-[var(--text-muted)]">{notificationNote}</p>}
        <p className="mt-3 text-[10px] leading-relaxed text-[var(--text-soft)]">
          Reminders are checked while the app is open. For an installed PWA, your browser may pause background checks.
        </p>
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
        <div className="mt-4 divide-y divide-[var(--border)] border-y border-[var(--border)]">
          <PreferenceRow
            icon={<Download size={16} />}
            label="Export backup"
            detail={`JSON backup · ${habits.length} habits · ${logs.length} check-ins · ${journal.length} journal entries`}
            control={<button type="button" onClick={exportJson} className="min-h-11 w-fit min-w-0 max-w-full shrink-0 whitespace-nowrap px-3 py-2"><Download size={14} className="shrink-0" /> Export JSON</button>}
          />
          <PreferenceRow
            icon={<Upload size={16} />}
            label="Import backup"
            detail="Validate a backup, review its contents, then restore it."
            control={
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  aria-label="Choose JSON backup"
                  onChange={(event) => void onBackupSelected(event.target.files?.[0])}
                />
                <button type="button" onClick={() => fileInputRef.current?.click()} className="min-h-11 w-fit min-w-0 max-w-full shrink-0 whitespace-nowrap px-3 py-2"><Upload size={14} className="shrink-0" /> Choose file</button>
              </>
            }
          />
          <PreferenceRow
            icon={<Download size={16} />}
            label="Export check-ins"
            detail={`${tasks.length} tasks · ${focusSessions.length} focus sessions included where available.`}
            control={<button type="button" onClick={exportCsv} className="min-h-11 w-fit min-w-0 max-w-full shrink-0 whitespace-nowrap px-3 py-2">Export CSV</button>}
          />
        </div>
      </section>

      <section className="editorial-panel overflow-hidden border border-[var(--danger)]/30">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-3 px-3">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertTriangle size={18} className="mt-1 shrink-0 text-[var(--danger)]" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[9px] tracking-[0.16em] text-[var(--danger)]">DANGER ZONE</p>
              <h2 className="mt-1 font-display text-[22px] text-[var(--text)]">Reset all data</h2>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
                Permanently removes habits, check-ins, tasks, journal entries, highlights, and quotes.
                {storageMode === 'firebase' ? ' Synced records for this account will also be deleted.' : ''}
              </p>
            </div>
          </div>
          <button type="button" onClick={() => setResetOpen(true)} className="min-h-11 w-fit max-w-full shrink-0 whitespace-nowrap border-[var(--danger)]/40 px-3 py-2 text-[var(--danger)]">
            <RotateCcw size={14} className="shrink-0" /> Reset all data
          </button>
        </div>
      </section>

      {backupPreview && (
        <Modal title="Restore this backup?" onClose={() => setBackupPreview(null)}>
          <p className="text-[12px] leading-relaxed text-[var(--text-muted)]">
            This validated backup will replace the current habits, check-ins, tasks, journal, highlights, quotes, and settings.
          </p>
          <SummaryList items={[
            ['Habits', backupPreview.counts.habits],
            ['Check-ins', backupPreview.counts.logs],
            ['Tasks', backupPreview.counts.tasks],
            ['Journal entries', backupPreview.counts.journal],
            ['Focus sessions', backupPreview.counts.focusSessions],
            ['Highlights', backupPreview.counts.highlights],
            ['Monthly quotes', backupPreview.counts.quotes],
          ]} />
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" disabled={busy} onClick={() => setBackupPreview(null)} className="min-h-11">Cancel</button>
            <button type="button" disabled={busy} onClick={() => void confirmBackupRestore()} className="min-h-11 bg-[var(--accent)] text-[var(--accent-contrast)]">
              {busy ? 'Restoring…' : 'Replace with backup'}
            </button>
          </div>
        </Modal>
      )}

      {resetOpen && (
        <Modal title="Reset all ToDoom data?" onClose={() => { setResetOpen(false); setResetText('') }}>
          <p className="text-[12px] leading-relaxed text-[var(--text-muted)]">
            This cannot be undone. {storageMode === 'firebase'
              ? 'All synced records for this Google account will also be deleted.'
              : 'Your data on this device will be deleted.'}
          </p>
          <label className="mt-4 block text-[11px] text-[var(--text-muted)]">
            Type <strong className="font-mono text-[var(--danger)]">RESET</strong> to confirm.
            <input
              autoComplete="off"
              value={resetText}
              onChange={(event) => setResetText(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-lg border border-[var(--control-border)] bg-[var(--control-bg)] px-3 text-[13px] text-[var(--text)]"
            />
          </label>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" disabled={busy} onClick={() => { setResetOpen(false); setResetText('') }} className="min-h-11"><X size={14} /> Cancel</button>
            <button type="button" disabled={busy || resetText !== 'RESET'} onClick={() => void confirmReset()} className="min-h-11 border-[var(--danger)] bg-[var(--danger)] text-white disabled:opacity-40">
              {busy ? 'Resetting…' : 'Reset permanently'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function PreferenceRow({
  icon,
  label,
  detail,
  control,
}: {
  icon: React.ReactNode
  label: string
  detail: string
  control: React.ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-start justify-between gap-3 px-2 py-3">
      <div className="flex min-w-0 flex-1 items-start gap-2">
        <span className="hidden shrink-0 text-[var(--text-soft)] sm:block" aria-hidden="true">{icon}</span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-[12px] font-medium text-[var(--text)]">{label}</p>
          <p className="mt-0.5 break-words text-[10px] leading-relaxed text-[var(--text-muted)]">{detail}</p>
        </div>
      </div>
      <div className="flex min-h-11 min-w-0 max-w-full flex-wrap items-center justify-end gap-2">{control}</div>
    </div>
  )
}

function Switch({ checked, label, onChange }: { checked: boolean; label: string; onChange: (checked: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="relative h-11 min-h-11 w-11 min-w-11 shrink-0 !justify-center !border-0 !bg-transparent !p-0"
    >
      <span className={`absolute inset-x-0 top-1/2 h-6 w-11 -translate-y-1/2 rounded-full border transition-colors ${checked ? 'border-[var(--accent)] bg-[var(--accent)]' : 'border-[var(--control-border)] bg-[var(--control-bg)]'}`} />
      <span className={`absolute left-[3px] top-1/2 h-[18px] w-[18px] shrink-0 -translate-y-1/2 rounded-full transition-transform ${checked ? 'translate-x-5 bg-[var(--accent-contrast)]' : 'translate-x-0 bg-[var(--text-soft)]'}`} />
    </button>
  )
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 p-3 pb-[calc(env(safe-area-inset-bottom)+12px)] sm:items-center sm:pb-3">
      <section role="dialog" aria-modal="true" aria-labelledby="settings-modal-title" className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id="settings-modal-title" className="font-display text-[21px] text-[var(--text)]">{title}</h2>
          <button type="button" aria-label="Close dialog" onClick={onClose} className="min-h-11 min-w-11"><X size={17} /></button>
        </div>
        {children}
      </section>
    </div>
  )
}

function SummaryList({ items }: { items: [string, number][] }) {
  return (
    <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-2 rounded-xl bg-[var(--bg-elev-2)] p-4">
      {items.map(([label, count]) => (
        <div key={label} className="flex items-center justify-between gap-2 text-[11px]">
          <dt className="text-[var(--text-muted)]">{label}</dt>
          <dd className="font-mono tabular-nums text-[var(--text)]">{count}</dd>
        </div>
      ))}
    </dl>
  )
}

export default SettingsPage
