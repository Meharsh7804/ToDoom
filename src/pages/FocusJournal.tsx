import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../context/AppContext'
import { Play, Pause, RotateCcw, Plus, Minus, CheckCircle2, TimerReset, BookHeart } from 'lucide-react'
import { cn, todayKey, uid, formatMinutes } from '../utils'
import type { FocusSession, JournalEntry, Mood, Energy } from '../types'

const PRESETS = [15, 25, 45, 60]

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
}

export function FocusJournalPage() {
  const { habits, focusSessions, saveFocusSession, setHabitValue, logs, journal, saveJournal, getJournalForDate, activeDate } = useApp()
  const [minutes, setMinutes] = useState(25)
  const [secondsLeft, setSecondsLeft] = useState(25 * 60)
  const [running, setRunning] = useState(false)
  const [label, setLabel] = useState('')
  const [habitId, setHabitId] = useState<string>('')
  const [mode, setMode] = useState<'pomodoro' | 'custom'>('pomodoro')
  const startedAtRef = useRef<string | null>(null)
  const initialSecondsRef = useRef(25 * 60)

  const timeHabits = useMemo(() => habits.filter((h) => !h.archived && h.targetType === 'duration'), [habits])
  const today = todayKey()
  const todayJournal = getJournalForDate(activeDate)

  // Timer tick
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          window.clearInterval(id)
          return 0
        }
        return s - 1
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [running])

  // When timer hits zero
  useEffect(() => {
    if (running && secondsLeft === 0) {
      setRunning(false)
      void completeSession(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, running])

  const setPreset = (m: number) => {
    setMinutes(m)
    setSecondsLeft(m * 60)
    initialSecondsRef.current = m * 60
    setRunning(false)
    startedAtRef.current = null
  }

  const start = () => {
    if (secondsLeft <= 0) setSecondsLeft(minutes * 60)
    if (!startedAtRef.current) startedAtRef.current = new Date().toISOString()
    initialSecondsRef.current = minutes * 60
    setRunning(true)
  }
  const pause = () => setRunning(false)
  const reset = () => {
    setRunning(false)
    setSecondsLeft(minutes * 60)
    startedAtRef.current = null
  }

  const completeSession = async (completed: boolean) => {
    const startedAt = startedAtRef.current || new Date().toISOString()
    const endedAt = new Date().toISOString()
    const elapsedSeconds = Math.max(0, initialSecondsRef.current - secondsLeft)
    const actualMinutes = Math.max(1, Math.round(elapsedSeconds / 60))
    const session: FocusSession = {
      id: uid('focus'),
      habitId: habitId || null,
      startedAt,
      endedAt,
      plannedMinutes: minutes,
      actualMinutes: completed ? minutes : actualMinutes,
      kind: mode,
      completed,
      label: label.trim() || undefined,
    }
    await saveFocusSession(session)

    // Log time to linked habit
    if (habitId) {
      const habit = habits.find((h) => h.id === habitId)
      if (habit) {
        const date = todayKey()
        const existing = logs.find((l) => l.habitId === habit.id && l.date === date)
        const current = existing?.value ?? 0
        const add = completed ? minutes : actualMinutes
        await setHabitValue(habit, date, current + add)
      }
    }

    startedAtRef.current = null
    setSecondsLeft(minutes * 60)
  }

  const total = minutes * 60
  const progress = total === 0 ? 0 : ((total - secondsLeft) / total) * 100
  const radius = 92
  const circumference = 2 * Math.PI * radius
  const dash = (progress / 100) * circumference

  const recentSessions = focusSessions
    .slice()
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .slice(0, 8)

  // Journal
  const [mood, setMood] = useState<Mood | undefined>(todayJournal?.mood)
  const [energy, setEnergy] = useState<Energy | undefined>(todayJournal?.energy)
  const [note, setNote] = useState(todayJournal?.freeform || '')
  const [gratitude, setGratitude] = useState(todayJournal?.gratitude || '')
  const [journalSaved, setJournalSaved] = useState(false)

  // sync journal when date changes
  const [journalDateKey, setJournalDateKey] = useState(activeDate)
  if (journalDateKey !== activeDate) {
    setJournalDateKey(activeDate)
    const j = getJournalForDate(activeDate)
    setMood(j?.mood)
    setEnergy(j?.energy)
    setNote(j?.freeform || '')
    setGratitude(j?.gratitude || '')
    setJournalSaved(false)
  }

  const saveJournalEntry = async () => {
    const now = new Date().toISOString()
    const existing = getJournalForDate(activeDate)
    const entry: JournalEntry = existing
      ? { ...existing, mood, energy, freeform: note, gratitude, updatedAt: now }
      : { id: uid('journal'), date: activeDate, mood, energy, freeform: note, gratitude, createdAt: now, updatedAt: now }
    await saveJournal(entry)
    setJournalSaved(true)
    window.setTimeout(() => setJournalSaved(false), 1500)
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[13px] font-medium text-[var(--accent)]">Focus & reflect</p>
        <h1 className="mt-1 font-display text-[32px] font-semibold tracking-tight text-[var(--text)]">Focus & Journal</h1>
        <p className="mt-1 text-[14px] text-[var(--text-muted)]">Do one thing with care. Then write a line about it.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        {/* Timer */}
        <div className="card-surface p-6">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="font-display text-[20px] font-semibold text-[var(--text)]">Focus timer</h2>
              <p className="text-[12px] text-[var(--text-muted)]">A small container for deep work.</p>
            </div>
            <div className="flex gap-2">
              {(['pomodoro', 'custom'] as const).map((m) => (
                <button key={m} onClick={() => { setMode(m); if (m === 'pomodoro') setPreset(25) }} className={cn('rounded-lg border px-3 py-1.5 text-[12px] font-medium capitalize', mode === m ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-[var(--border)] text-[var(--text-muted)]')}>
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-center">
            <div className="relative mb-5">
              <svg width="220" height="220" viewBox="0 0 220 220" className="-rotate-90">
                <circle cx="110" cy="110" r={radius} fill="none" stroke="var(--bg-elev-2)" strokeWidth="10" />
                <circle
                  cx="110" cy="110" r={radius} fill="none"
                  stroke="var(--accent)" strokeWidth="10" strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference - dash}
                  style={{ transition: 'stroke-dashoffset 0.4s ease' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-[44px] font-semibold tabular-nums text-[var(--text)]">{formatClock(secondsLeft)}</span>
                <span className="mt-1 text-[12px] text-[var(--text-muted)]">{running ? 'Focusing…' : 'Ready when you are'}</span>
              </div>
            </div>

            <div className="mb-5 flex flex-wrap items-center justify-center gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  onClick={() => setPreset(p)}
                  className={cn('rounded-xl border px-3 py-2 text-[13px] font-medium', minutes === p ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]')}
                >
                  {p}m
                </button>
              ))}
              <div className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-1">
                <button onClick={() => setPreset(Math.max(5, minutes - 5))} className="p-2 text-[var(--text-muted)] hover:text-[var(--text)]" aria-label="Minus 5 minutes"><Minus size={14} /></button>
                <span className="w-10 text-center text-[13px] tabular-nums text-[var(--text)]">{minutes}m</span>
                <button onClick={() => setPreset(Math.min(180, minutes + 5))} className="p-2 text-[var(--text-muted)] hover:text-[var(--text)]" aria-label="Plus 5 minutes"><Plus size={14} /></button>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {!running ? (
                <button onClick={start} className="inline-flex items-center gap-2 rounded-2xl bg-[var(--accent)] px-6 py-3 text-[14px] font-semibold text-[#0f1a14] hover:brightness-105 active:scale-[0.98]">
                  <Play size={16} fill="currentColor" /> Start
                </button>
              ) : (
                <button onClick={pause} className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-3 text-[14px] font-semibold text-[var(--text)] hover:bg-[var(--surface-hover)]">
                  <Pause size={16} /> Pause
                </button>
              )}
              <button onClick={reset} className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[14px] text-[var(--text-muted)] hover:text-[var(--text)]">
                <RotateCcw size={16} />
              </button>
              <button
                onClick={() => { setRunning(false); void completeSession(false) }}
                className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[14px] text-[var(--text-muted)] hover:text-[var(--text)]"
                title="Log elapsed time"
              >
                <CheckCircle2 size={16} /> Log
              </button>
            </div>
          </div>

          <div className="mt-6 space-y-3 border-t border-[var(--border)] pt-5">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-muted)]">What are you focusing on? (optional)</label>
              <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Write project outline" className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elev)] px-3 py-2.5 text-[14px] text-[var(--text)] placeholder:text-[var(--text-soft)]" />
            </div>
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-muted)]">Log time to a habit (optional)</label>
              <select value={habitId} onChange={(e) => setHabitId(e.target.value)} className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elev)] px-3 py-2.5 text-[14px] text-[var(--text)]">
                <option value="">Don't link to a habit</option>
                {timeHabits.map((h) => <option key={h.id} value={h.id}>{h.name} ({h.targetValue} {h.unit || 'mins'})</option>)}
              </select>
              <p className="mt-1.5 text-[11px] text-[var(--text-soft)]">When you finish or log, the time is added to that habit for today.</p>
            </div>
          </div>
        </div>

        {/* Journal */}
        <div className="card-surface p-6">
          <div className="flex items-center gap-2 mb-1">
            <BookHeart size={18} className="text-[var(--accent)]" />
            <h2 className="font-display text-[20px] font-semibold text-[var(--text)]">Daily reflection</h2>
          </div>
          <p className="text-[12px] text-[var(--text-muted)] mb-5">A gentle check-in for {activeDate === today ? 'today' : activeDate}.</p>

          <div className="space-y-5">
            <div>
              <p className="mb-2 text-[13px] font-medium text-[var(--text)]">Mood</p>
              <div className="flex flex-wrap gap-2">
                {([
                  ['great', '😄', 'Great'],
                  ['good', '🙂', 'Good'],
                  ['okay', '😐', 'Okay'],
                  ['low', '😔', 'Low'],
                  ['rough', '😞', 'Rough'],
                ] as const).map(([id, emoji, label]) => (
                  <button
                    key={id}
                    onClick={() => setMood(id)}
                    className={cn('inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-[13px]', mood === id ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text)]' : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]')}
                  >
                    <span>{emoji}</span><span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-[13px] font-medium text-[var(--text)]">Energy</p>
              <div className="flex flex-wrap gap-2">
                {(['high', 'medium', 'low'] as const).map((e) => (
                  <button
                    key={e}
                    onClick={() => setEnergy(e)}
                    className={cn('rounded-xl border px-3 py-2 text-[13px] capitalize', energy === e ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text)]' : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]')}
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-[var(--text)]">One thing you're grateful for</label>
              <input value={gratitude} onChange={(e) => setGratitude(e.target.value)} placeholder="Something small counts." className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elev)] px-3 py-2.5 text-[14px] text-[var(--text)] placeholder:text-[var(--text-soft)]" />
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-[var(--text)]">Reflection</label>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={5} placeholder="How did today feel? What mattered? What will you carry forward?" className="w-full resize-none rounded-xl border border-[var(--border)] bg-[var(--bg-elev)] px-3 py-3 text-[14px] leading-relaxed text-[var(--text)] placeholder:text-[var(--text-soft)]" />
            </div>

            <div className="flex items-center gap-3">
              <button onClick={saveJournalEntry} className="rounded-xl bg-[var(--accent)] px-5 py-2.5 text-[14px] font-semibold text-[#0f1a14] hover:brightness-105">Save reflection</button>
              {journalSaved && <span className="text-[13px] text-[var(--accent)]">Saved.</span>}
            </div>
          </div>
        </div>
      </div>

      {/* Recent sessions */}
      <div className="card-surface p-5">
        <h2 className="font-display text-[20px] font-semibold text-[var(--text)] mb-1">Recent focus sessions</h2>
        <p className="text-[12px] text-[var(--text-muted)] mb-4">A log of your focused time.</p>
        {recentSessions.length === 0 ? (
          <p className="text-[14px] text-[var(--text-muted)]">No sessions yet. Your next focused block will appear here.</p>
        ) : (
          <div className="space-y-2">
            {recentSessions.map((s) => {
              const habit = habits.find((h) => h.id === s.habitId)
              return (
                <div key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elev)] px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium text-[var(--text)]">{s.label || habit?.name || 'Focus session'}</p>
                    <p className="text-[12px] text-[var(--text-muted)]">{new Date(s.startedAt).toLocaleString()}{habit ? ` - ${habit.name}` : ''}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-[14px] font-semibold text-[var(--text)] tabular-nums">{formatMinutes(s.actualMinutes)}</p>
                    <p className="text-[11px] text-[var(--text-soft)]">{s.completed ? 'Completed' : 'Logged'}</p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
