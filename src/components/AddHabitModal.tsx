import { useState } from 'react'
import { Check, Target, Trash2, X } from 'lucide-react'
import type { Habit, HabitCategory, HabitFrequency, HabitTargetType, TimeOfDay } from '../types'
import { cn } from '../utils'
import { uid } from '../utils'
import { useApp } from '../context/AppContext'
import { sanitizeAfterHabitId } from '../services/migrations'
import { getHabitIcon } from './HabitCard'
import { CATEGORY_META, HABIT_CATEGORIES, TIME_OF_DAY_META, TIME_OF_DAY_ORDER } from '../utils/habitMeta'

const ICONS = [
  'Droplets', 'Dumbbell', 'Brain', 'BookOpen', 'Moon', 'Sun',
  'Heart', 'Leaf', 'Flame', 'Coffee', 'Pencil', 'Sparkles',
]
const COLORS = ['#D4A359', '#6F8F72', '#4A7FA8', '#B97480', '#8672B5', '#6FA89A']
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function contextualTimeOfDay(): TimeOfDay {
  const hour = new Date().getHours()
  if (hour < 12) return 'morning'
  if (hour < 17) return 'afternoon'
  return 'evening'
}

function defaultHabit(): Habit {
  const category = CATEGORY_META.personal
  return {
    id: uid('habit'),
    name: '',
    description: '',
    icon: category.defaultIcon,
    color: category.color,
    category: 'personal',
    frequency: { type: 'daily' },
    targetType: 'boolean',
    targetValue: 1,
    unit: '',
    timeOfDay: contextualTimeOfDay(),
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

function isDurationUnit(unit: string): boolean {
  return /^(m|min|mins|minute|minutes|h|hr|hrs|hour|hours)$/i.test(unit.trim())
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
  const [draft, setDraft] = useState<Habit>(() => (habit ? { ...habit } : defaultHabit()))
  const [visualTouched, setVisualTouched] = useState(Boolean(habit))
  const [freqType, setFreqType] = useState<'daily' | 'weekdays' | 'times_per_week'>(habit?.frequency.type ?? 'daily')
  const [weekdayDays, setWeekdayDays] = useState<number[]>(
    habit?.frequency.type === 'weekdays' ? habit.frequency.days : [1, 2, 3, 4, 5],
  )
  const [timesPerWeek, setTimesPerWeek] = useState<number>(
    habit?.frequency.type === 'times_per_week' ? habit.frequency.count : 3,
  )
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [moreOpen, setMoreOpen] = useState(() => Boolean(
    habit && (habit.frequency.type !== 'daily' || habit.paused || habit.graceDaysPerWeek !== 1),
  ))
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  const set = <K extends keyof Habit>(key: K, value: Habit[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const numeric = draft.targetType !== 'boolean'

  const selectCategory = (category: HabitCategory) => {
    const meta = CATEGORY_META[category]
    setDraft((d) => ({
      ...d,
      category,
      ...(visualTouched ? {} : { icon: meta.defaultIcon, color: meta.color }),
    }))
  }

  const selectGoal = (goal: 'check' | 'numeric') => {
    if (goal === 'check') {
      setDraft((d) => ({ ...d, targetType: 'boolean', targetValue: 1, unit: '' }))
      return
    }
    setDraft((d) => ({
      ...d,
      targetType: d.targetType === 'boolean' ? 'count' : d.targetType,
      targetValue: d.targetType === 'boolean' || d.targetValue <= 1 ? 10 : d.targetValue,
      unit: d.unit || '',
    }))
  }

  const buildFrequency = (): HabitFrequency => {
    if (freqType === 'weekdays') return { type: 'weekdays', days: weekdayDays.length ? weekdayDays : [1] }
    if (freqType === 'times_per_week') return { type: 'times_per_week', count: Math.min(7, Math.max(1, timesPerWeek)) }
    return { type: 'daily' }
  }

  const handleSave = async () => {
    const name = draft.name.trim()
    if (!name || saving) return
    const hasNumericGoal = draft.targetType !== 'boolean'
    const rawUnit = draft.unit?.trim() ?? ''
    const durationGoal = hasNumericGoal && (draft.targetType === 'duration' || isDurationUnit(rawUnit))
    const targetType: HabitTargetType = hasNumericGoal ? (durationGoal ? 'duration' : 'count') : 'boolean'
    const targetValue = hasNumericGoal ? Math.max(1, Math.round(Number(draft.targetValue) || 1)) : 1
    const unit = hasNumericGoal ? (rawUnit || (durationGoal ? 'mins' : 'times')) : ''
    setSaving(true)
    setSaveError('')
    try {
      const saved = await onSave({
        ...draft,
        name,
        description: draft.description?.trim() || '',
        category: draft.category,
        icon: draft.icon || CATEGORY_META[draft.category].defaultIcon,
        color: draft.color || CATEGORY_META[draft.category].color,
        timeOfDay: draft.timeOfDay,
        afterHabitId: sanitizeAfterHabitId(draft.id, draft.afterHabitId, habits),
        frequency: buildFrequency(),
        targetType,
        targetValue,
        unit,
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

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto overscroll-contain pt-[env(safe-area-inset-top)] sm:items-center sm:px-4 sm:py-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative z-10 my-auto flex max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom))] min-h-0 w-full min-w-0 flex-col overflow-hidden rounded-t-[22px] border border-[var(--border)] bg-[var(--bg-elev)] shadow-2xl sm:max-w-lg sm:rounded-[20px]">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <div>
            <h2 className="font-display text-[23px] leading-tight text-[var(--text)]">{habit ? 'Edit habit' : 'A new ritual'}</h2>
            <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
              {habit ? 'Adjust what no longer fits.' : 'A name is enough to begin.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault()
            void handleSave()
          }}
        >
          <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-x-hidden overflow-y-auto overscroll-contain px-5 py-4">
            <div>
              <label htmlFor="habit-name" className="add-field-label">Habit name</label>
              <input
                id="habit-name"
                value={draft.name}
                onChange={(event) => set('name', event.target.value)}
                placeholder="e.g. Morning walk"
                maxLength={60}
                autoFocus
                className="add-input"
              />
            </div>

            <div>
              <span className="add-field-label">Category <span className="add-field-hint">optional</span></span>
              <div className="choice-grid grid-cols-3">
                {HABIT_CATEGORIES.map((category) => (
                  <button
                    key={category.id}
                    type="button"
                    aria-pressed={draft.category === category.id}
                    onClick={() => selectCategory(category.id)}
                    className="choice-chip"
                  >
                    <category.Icon size={14} />
                    <span className="truncate">{category.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="add-field-label">Time of day</span>
              <div className="choice-grid grid-cols-4">
                {TIME_OF_DAY_ORDER.map((time) => {
                  const meta = TIME_OF_DAY_META[time]
                  return (
                    <button
                      key={time}
                      type="button"
                      aria-pressed={draft.timeOfDay === time}
                      onClick={() => set('timeOfDay', time)}
                      className="choice-chip choice-chip-center"
                    >
                      <meta.Icon size={14} />
                      <span className="truncate">{meta.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <span className="add-field-label">Goal type</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={!numeric}
                  onClick={() => selectGoal('check')}
                  className="choice-chip choice-chip-center"
                >
                  <Check size={14} />
                  <span>Yes/No check-off</span>
                </button>
                <button
                  type="button"
                  aria-pressed={numeric}
                  onClick={() => selectGoal('numeric')}
                  className="choice-chip choice-chip-center"
                >
                  <Target size={14} />
                  <span>Numeric target</span>
                </button>
              </div>
              {numeric && (
                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={9999}
                    value={draft.targetValue}
                    onChange={(event) => set('targetValue', Number(event.target.value))}
                    aria-label="Target value"
                    className="add-input add-input-compact"
                  />
                  <input
                    value={draft.unit || ''}
                    onChange={(event) => set('unit', event.target.value)}
                    placeholder="times, mins, pages…"
                    aria-label="Target unit"
                    className="add-input add-input-grow"
                  />
                </div>
              )}
            </div>

            <div>
              <label htmlFor="habit-note" className="add-field-label">Short note <span className="add-field-hint">optional</span></label>
              <input
                id="habit-note"
                value={draft.description || ''}
                onChange={(event) => set('description', event.target.value)}
                placeholder="A line to remember why it matters"
                maxLength={120}
                className="add-input"
              />
            </div>

            <div>
              <span className="add-field-label">Icon &amp; colour <span className="add-field-hint">optional</span></span>
              <div className="icon-scroll" role="group" aria-label="Habit icon">
                {ICONS.map((name) => {
                  const Icon = getHabitIcon(name)
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        setVisualTouched(true)
                        set('icon', name)
                      }}
                      className="icon-choice"
                      title={name}
                      aria-label={name}
                      aria-pressed={draft.icon === name}
                    >
                      <Icon size={16} />
                    </button>
                  )
                })}
              </div>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Habit colour">
                {COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => {
                      setVisualTouched(true)
                      set('color', color)
                    }}
                    className="color-choice"
                    style={{ backgroundColor: color }}
                    aria-label={`Choose color ${color}`}
                    aria-pressed={draft.color.toLowerCase() === color.toLowerCase()}
                  />
                ))}
              </div>
            </div>

            <details
              className="add-more"
              open={moreOpen}
              onToggle={(event) => setMoreOpen(event.currentTarget.open)}
            >
              <summary>More options</summary>
              <div className="mt-3 space-y-4">
                <div>
                  <span className="add-field-label">Frequency</span>
                  <div className="flex flex-wrap gap-2">
                    {([['daily', 'Every day'], ['weekdays', 'Specific days'], ['times_per_week', 'Times / week']] as const).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={freqType === id}
                        onClick={() => setFreqType(id)}
                        className="choice-chip choice-chip-pill"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {freqType === 'weekdays' && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {DAY_NAMES.map((name, index) => {
                        const active = weekdayDays.includes(index)
                        return (
                          <button
                            key={name}
                            type="button"
                            aria-pressed={active}
                            aria-label={name}
                            onClick={() => setWeekdayDays((prev) => (
                              active ? prev.filter((day) => day !== index) : [...prev, index].sort()
                            ))}
                            className="icon-choice"
                          >
                            {name.slice(0, 1)}
                          </button>
                        )
                      })}
                    </div>
                  )}
                  {freqType === 'times_per_week' && (
                    <div className="mt-2.5 flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={7}
                        value={timesPerWeek}
                        onChange={(event) => setTimesPerWeek(Number(event.target.value))}
                        aria-label="Times per week"
                        className="add-input add-input-compact"
                      />
                      <span className="text-[12px] text-[var(--text-muted)]">times per week</span>
                    </div>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="habit-grace" className="add-field-label">Grace days / week</label>
                    <select
                      id="habit-grace"
                      value={draft.graceDaysPerWeek}
                      onChange={(event) => set('graceDaysPerWeek', Number(event.target.value))}
                      className="add-input"
                    >
                      <option value={0}>0 (strict)</option>
                      <option value={1}>1 grace day</option>
                      <option value={2}>2 grace days</option>
                    </select>
                  </div>
                  <label className="checkbox-row self-end">
                    <input
                      type="checkbox"
                      checked={draft.paused}
                      onChange={(event) => set('paused', event.target.checked)}
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                    Pause this habit
                  </label>
                </div>
              </div>
            </details>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] px-5 py-3.5">
            <div className="min-w-0 flex-1">
              {onDelete && (
                confirmDelete ? (
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <span className="text-[12px] text-[var(--text-muted)]">Delete habit?</span>
                    <button
                      type="button"
                      onClick={() => void onDelete()}
                      className="rounded-lg bg-[#f28b82]/15 px-3 py-2 text-[12px] font-medium text-[#f28b82]"
                    >
                      Yes, delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-lg px-3 py-2 text-[12px] text-[var(--text-muted)]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-2 rounded-lg px-2 py-2 text-[13px] text-[#f28b82] hover:bg-[#f28b82]/10"
                  >
                    <Trash2 size={15} /> Delete
                  </button>
                )
              )}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-[14px] font-medium text-[var(--text-muted)] hover:text-[var(--text)]">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={!draft.name.trim() || saving}
                className={cn(
                  'rounded-full bg-[var(--accent)] px-5 py-2.5 text-[12px] font-semibold text-[var(--accent-contrast)]',
                  'disabled:cursor-not-allowed disabled:opacity-50',
                )}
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
        </form>
      </div>
    </div>
  )
}
