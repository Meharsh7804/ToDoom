import { useState } from 'react'
import { X, Trash2 } from 'lucide-react'
import type { Habit, HabitCategory, HabitFrequency, HabitTargetType, TimeOfDay } from '../types'
import { uid } from '../utils'
import { cn } from '../utils'
import { useApp } from '../context/AppContext'
import { sanitizeAfterHabitId } from '../services/migrations'
import { getHabitIcon } from './HabitCard'

const ICONS = ['Droplets','Dumbbell','Brain','BookOpen','Moon','Sun','Heart','Leaf','Flame','Footprints','Coffee','Apple','Bike','Flower2','Pencil','Code','Music','Smile','Star','Target','Clock','BedDouble','Salad','Sparkles']
const COLORS = ['#70806b','#647b88','#9a775d','#8a7b98','#ad8959','#946b75','#628078','#6d8290','#956d64','#8a7d65']
const CATEGORIES: { id: HabitCategory; label: string }[] = [
  { id: 'health', label: 'Health' },
  { id: 'fitness', label: 'Fitness' },
  { id: 'mindfulness', label: 'Mindfulness' },
  { id: 'study', label: 'Study / Work' },
  { id: 'work', label: 'Work' },
  { id: 'personal', label: 'Personal' },
]
const DAY_NAMES = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']

function defaultHabit(): Habit {
  return {
    id: uid('habit'),
    name: '',
    description: '',
    icon: 'Star',
    color: '#7dd9a8',
    category: 'health',
    frequency: { type: 'daily' },
    targetType: 'boolean',
    targetValue: 1,
    unit: '',
    timeOfDay: 'morning',
    createdAt: new Date().toISOString(),
    archived: false,
    paused: false,
    vacationStart: null,
    vacationEnd: null,
    order: Date.now(),
    freezeDaysUsed: [],
    graceDaysPerWeek: 1,
  }
}

export function AddHabitModal({
  habit,
  onClose,
  onSave,
  onDelete,
}: {
  habit: Habit | null
  onClose: () => void
  onSave: (habit: Habit) => void | boolean | Promise<void | boolean>
  onDelete?: () => void | Promise<void>
}) {
  const { habits } = useApp()
  const [draft, setDraft] = useState<Habit>(habit ? { ...habit } : defaultHabit())
  const [freqType, setFreqType] = useState<'daily' | 'weekdays' | 'times_per_week'>(habit?.frequency.type ?? 'daily')
  const [weekdayDays, setWeekdayDays] = useState<number[]>(
    habit?.frequency.type === 'weekdays' ? habit.frequency.days : [1,2,3,4,5]
  )
  const [timesPerWeek, setTimesPerWeek] = useState<number>(
    habit?.frequency.type === 'times_per_week' ? habit.frequency.count : 3
  )
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  const set = <K extends keyof Habit>(key: K, value: Habit[K]) => setDraft((d) => ({ ...d, [key]: value }))

  const buildFrequency = (): HabitFrequency => {
    if (freqType === 'weekdays') return { type: 'weekdays', days: weekdayDays.length ? weekdayDays : [1] }
    if (freqType === 'times_per_week') return { type: 'times_per_week', count: Math.min(7, Math.max(1, timesPerWeek)) }
    return { type: 'daily' }
  }

  const handleSave = async () => {
    const name = draft.name.trim()
    if (!name || saving) return
    const frequency = buildFrequency()
    const targetValue = draft.targetType === 'boolean' ? 1 : Math.max(1, Number(draft.targetValue) || 1)
    setSaving(true)
    setSaveError('')
    try {
      const saved = await onSave({
        ...draft,
        name,
        description: draft.description?.trim() || '',
        afterHabitId: sanitizeAfterHabitId(draft.id, draft.afterHabitId, habits),
        frequency,
        targetValue,
        unit: draft.targetType === 'boolean' ? '' : (draft.unit?.trim() || (draft.targetType === 'duration' ? 'mins' : 'times')),
      })
      if (saved === false) {
        setSaveError('Could not save this habit. Check your connection and try again.')
        return
      }
      onClose()
    } catch (error) {
      console.error('[habits] modal save failed', error)
      setSaveError(error instanceof Error ? error.message : 'Could not save this habit. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const stackChoices = habits.filter((candidate) =>
    candidate.id !== draft.id &&
    sanitizeAfterHabitId(draft.id, candidate.id, habits) !== undefined,
  )

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto overscroll-contain pt-[env(safe-area-inset-top)] sm:items-center sm:px-4 sm:py-4">
      <div className="absolute inset-0 bg-black/35" onClick={onClose} />
      <div className="relative z-10 my-auto flex max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom))] min-h-0 w-full min-w-0 flex-col overflow-hidden rounded-t-[22px] border border-[var(--border)] bg-[var(--bg-elev)] sm:max-w-xl sm:rounded-[18px]">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <div>
            <h2 className="font-display text-[25px] text-[var(--text)]">{habit ? 'Edit ritual' : 'A new ritual'}</h2>
            <p className="text-[12px] text-[var(--text-muted)]">Make it small enough to show up for.</p>
          </div>
          <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-5 py-5 space-y-5">
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-muted)]">Name</label>
            <input
              value={draft.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="e.g. Morning walk"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-[15px] text-[var(--text)] placeholder:text-[var(--text-soft)]"
              autoFocus
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-muted)]">Description (optional)</label>
            <input
              value={draft.description || ''}
              onChange={(e) => set('description', e.target.value)}
              placeholder="A tiny note to your future self"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-[14px] text-[var(--text)] placeholder:text-[var(--text-soft)]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-muted)]">Category</label>
            <select
              value={draft.category}
              onChange={(e) => set('category', e.target.value as HabitCategory)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-[14px] text-[var(--text)]"
            >
              {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>

          <details open className="border-y border-[var(--border)] py-3">
            <summary className="cursor-pointer font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">Identity & cues</summary>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Identity statement" placeholder="I am someone who ships daily" value={draft.identityStatement ?? ''} onChange={(v) => set('identityStatement', v)} />
              <Field label="Implementation intention" placeholder="At my desk after morning chai" value={draft.cueLocation ?? ''} onChange={(v) => set('cueLocation', v)} />
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-muted)]">Time block</label>
                <select
                  value={draft.timeOfDay}
                  onChange={(e) => set('timeOfDay', e.target.value as TimeOfDay)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-[14px] text-[var(--text)]"
                >
                  <option value="morning">Morning</option>
                  <option value="afternoon">Afternoon</option>
                  <option value="evening">Evening</option>
                  <option value="anytime">Anytime</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-muted)]">Habit stacking</label>
                <select
                  value={draft.afterHabitId ?? ''}
                  onChange={(e) => set('afterHabitId', e.target.value || undefined)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-[14px] text-[var(--text)]"
                >
                  <option value="">No anchor habit</option>
                  {stackChoices.map((candidate) => <option key={candidate.id} value={candidate.id}>After {candidate.name}</option>)}
                </select>
              </div>
              <Field label="5-second prep note" placeholder="Put the book on my pillow" value={draft.prepNote ?? ''} onChange={(v) => set('prepNote', v)} />
              <Field label="2-minute gateway" placeholder="Read one page" value={draft.twoMinuteVersion ?? ''} onChange={(v) => set('twoMinuteVersion', v)} />
              <Field label="Temptation bundling" placeholder="Listen to a favorite podcast" value={draft.rewardCue ?? ''} onChange={(v) => set('rewardCue', v)} />
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-muted)]">Habit scorecard</label>
                <div className="flex gap-2">
                  {([
                    ['positive', '+', 'Keep / add'],
                    ['neutral', '=', 'Neutral'],
                    ['negative', '-', 'Reduce / redesign'],
                  ] as const).map(([rating, symbol, title]) => (
                    <button
                      key={rating}
                      type="button"
                      title={title}
                      aria-pressed={(draft.auditRating ?? 'neutral') === rating}
                      onClick={() => set('auditRating', rating)}
                      className={cn(
                        'h-10 w-10 rounded-xl border text-[15px] font-semibold',
                        (draft.auditRating ?? 'neutral') === rating
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border)] text-[var(--text-muted)]',
                      )}
                    >
                      {symbol}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </details>

          <div>
            <label className="mb-2 block text-[12px] font-medium text-[var(--text-muted)]">Frequency</label>
            <div className="flex flex-wrap gap-2">
              {([['daily','Every day'],['weekdays','Specific days'],['times_per_week','X times / week']] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFreqType(id)}
                  className={cn('rounded-xl border px-3 py-2 text-[13px] font-medium transition-colors', freqType === id ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]')}
                >
                  {label}
                </button>
              ))}
            </div>
            {freqType === 'weekdays' && (
              <div className="mt-3 flex flex-wrap gap-2">
                {DAY_NAMES.map((name, i) => {
                  const active = weekdayDays.includes(i)
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setWeekdayDays((prev) => active ? prev.filter((d) => d !== i) : [...prev, i].sort())}
                      className={cn('h-10 w-10 rounded-full border text-[12px] font-medium transition-colors', active ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]')}
                    >
                      {name.slice(0, 1)}
                    </button>
                  )
                })}
              </div>
            )}
            {freqType === 'times_per_week' && (
              <div className="mt-3 flex items-center gap-3">
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={timesPerWeek}
                  onChange={(e) => setTimesPerWeek(Number(e.target.value))}
                  className="w-24 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-[14px] text-[var(--text)]"
                />
                <span className="text-[13px] text-[var(--text-muted)]">times per week</span>
              </div>
            )}
          </div>

          <div>
            <label className="mb-2 block text-[12px] font-medium text-[var(--text-muted)]">Target</label>
            <div className="flex flex-wrap gap-2 mb-3">
              {([['boolean','Simple check-in'],['count','Count'],['duration','Duration (mins)']] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    set('targetType', id as HabitTargetType)
                    if (id === 'boolean') set('targetValue', 1)
                    if (id === 'count' && draft.targetValue === 1) set('targetValue', 8)
                    if (id === 'duration' && draft.targetValue === 1) set('targetValue', 30)
                  }}
                  className={cn('rounded-xl border px-3 py-2 text-[13px] font-medium transition-colors', draft.targetType === id ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]')}
                >
                  {label}
                </button>
              ))}
            </div>
            {draft.targetType !== 'boolean' && (
              <div className="flex min-w-0 flex-wrap items-center gap-3">
                <input
                  type="number"
                  min={1}
                  value={draft.targetValue}
                  onChange={(e) => set('targetValue', Number(e.target.value))}
                  className="w-28 max-w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-[14px] text-[var(--text)]"
                />
                <input
                  value={draft.unit || ''}
                  onChange={(e) => set('unit', e.target.value)}
                  placeholder={draft.targetType === 'duration' ? 'mins' : 'glasses / pages'}
                  className="w-40 max-w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-[14px] text-[var(--text)] placeholder:text-[var(--text-soft)]"
                />
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-[12px] font-medium text-[var(--text-muted)]">Icon</label>
              <div className="flex flex-wrap gap-2">
                {ICONS.map((name) => {
                  const Icon = getHabitIcon(name)
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => set('icon', name)}
                      className={cn('flex h-10 w-10 items-center justify-center rounded-xl border transition-colors', draft.icon === name ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]')}
                      title={name}
                      aria-label={name}
                      aria-pressed={draft.icon === name}
                    >
                      <Icon size={18} />
                    </button>
                  )
                })}
              </div>
              <p className="mt-2 text-[11px] text-[var(--text-soft)]">Selected: {draft.icon}</p>
            </div>
            <div>
              <label className="mb-2 block text-[12px] font-medium text-[var(--text-muted)]">Color</label>
              <div className="flex flex-wrap gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => set('color', c)}
                    className={cn('h-9 w-9 rounded-full border-2 transition-transform hover:scale-105', draft.color === c ? 'border-[var(--text)]' : 'border-transparent')}
                    style={{ backgroundColor: c }}
                    aria-label={`Choose color ${c}`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-muted)]">Grace days / week</label>
              <select
                value={draft.graceDaysPerWeek}
                onChange={(e) => set('graceDaysPerWeek', Number(e.target.value))}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-[14px] text-[var(--text)]"
              >
                <option value={0}>0 (strict)</option>
                <option value={1}>1 grace day</option>
                <option value={2}>2 grace days</option>
              </select>
              <p className="mt-1.5 text-[11px] text-[var(--text-soft)]">Grace days keep your streak alive when life happens.</p>
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-[14px] text-[var(--text)] w-full">
                <input
                  type="checkbox"
                  checked={draft.paused}
                  onChange={(e) => set('paused', e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                Pause this habit (vacation mode)
              </label>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] px-5 py-4">
          <div className="min-w-0 flex-1">
            {onDelete && (
              confirmDelete ? (
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-[12px] text-[var(--text-muted)]">Delete habit?</span>
                  <button onClick={() => onDelete()} className="rounded-lg bg-[#f28b82]/15 px-3 py-2 text-[12px] font-medium text-[#f28b82]">Yes, delete</button>
                  <button onClick={() => setConfirmDelete(false)} className="rounded-lg px-3 py-2 text-[12px] text-[var(--text-muted)]">Cancel</button>
                </div>
              ) : (
                <button onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-2 rounded-lg px-2 py-2 text-[13px] text-[#f28b82] hover:bg-[#f28b82]/10">
                  <Trash2 size={15} /> Delete
                </button>
              )
            )}
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="rounded-xl px-4 py-2.5 text-[14px] font-medium text-[var(--text-muted)] hover:text-[var(--text)]">Cancel</button>
            <button
              onClick={handleSave}
              disabled={!draft.name.trim() || saving}
              className="rounded-full bg-[var(--accent)] px-5 py-2.5 text-[12px] font-semibold text-[var(--accent-contrast)] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? 'Saving...' : habit ? 'Save changes' : 'Create habit'}
            </button>
          </div>
        </div>
        {saveError && (
          <p role="alert" className="border-t border-[var(--danger)]/30 px-5 py-3 text-[12px] text-[var(--danger)]">
            {saveError}
          </p>
        )}
      </div>
    </div>
  )
}

function Field({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div>
      <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-muted)]">{label}</label>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2.5 text-[13px] text-[var(--text)] placeholder:text-[var(--text-soft)]"
      />
    </div>
  )
}
