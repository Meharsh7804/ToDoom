import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Pencil, Plus, Sparkles, X } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { AddHabitModal } from '../components/AddHabitModal'
import { HabitCard } from '../components/HabitCard'
import { TaskRow } from '../components/TaskRow'
import { useReflections } from '../hooks/useReflections'
import { saveHighlight as persistHighlight } from '../services/reflectionService'
import {
  computeStreak,
  getLogForDate,
  getTodayProgress,
  isHabitDueOnDate,
  isLogComplete,
  isWeeklyHabit,
  sortHabitsByStack,
  sortHabitsForToday,
} from '../services/streakEngine'
import type { Habit, HabitQuickFilter, Task, TimeOfDay } from '../types'
import { addDays, formatLongDate, todayKey, uid } from '../utils'
import { TIME_OF_DAY_META, TIME_OF_DAY_ORDER, QUICK_FILTERS } from '../utils/habitMeta'
import { useCircadianTheme } from '../themeEngine'
import type { TabId } from '../components/Layout'

function greetingForHour(hour: number): string {
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

type DayBucket = 'morning' | 'afternoon' | 'evening'

function bucketForHour(hour: number): DayBucket {
  if (hour < 12) return 'morning'
  if (hour < 17) return 'afternoon'
  return 'evening'
}

const SUBTITLES: Record<DayBucket, string[]> = {
  morning: [
    'Small beginnings keep the thread alive.',
    'One quiet check-in is enough to start.',
    'Begin gently — momentum follows attention.',
  ],
  afternoon: [
    'A mid-day pause is still progress.',
    'Return to the thread, however briefly.',
    'Steady beats perfect. Keep it light.',
  ],
  evening: [
    'Close the day with one small win.',
    'What you repeat, you become.',
    'Wrap the thread loosely — tomorrow continues it.',
  ],
}

type HighlightStatus = 'idle' | 'typing' | 'saving' | 'saved'

const HIGHLIGHT_AUTOSAVE_MS = 5000

function TodayPage({ onNavigate }: { onNavigate: (tab: TabId) => void }) {
  const {
    habits,
    logs,
    tasks,
    settings,
    updateSettings,
    saveHabit,
    deleteHabit,
    toggleHabitCompletion,
    completeHabitWithMode,
    freezeHabitDay,
    undoHabitCheckIn,
    setHabitValue,
    saveTask,
    deleteTask,
    toggleTask,
  } = useApp()
  const today = todayKey()
  const { phaseLabel } = useCircadianTheme(settings)
  const reflections = useReflections(today)
  const savedHighlight = reflections.highlight?.text ?? ''

  const [now, setNow] = useState(() => new Date())
  const [subtitleIndex, setSubtitleIndex] = useState(0)
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null)
  const [addingHabit, setAddingHabit] = useState(false)
  const [taskDraft, setTaskDraft] = useState('')
  const [addingTask, setAddingTask] = useState(false)
  const [toast, setToast] = useState('')
  const [editingName, setEditingName] = useState(false)
  const [nameDraft, setNameDraft] = useState(() => settings.userName)
  const [savingName, setSavingName] = useState(false)
  const nameInputRef = useRef<HTMLInputElement>(null)

  const [highlightDraft, setHighlightDraft] = useState(savedHighlight)
  const [highlightStatus, setHighlightStatus] = useState<HighlightStatus>(savedHighlight ? 'saved' : 'idle')
  const highlightSavedRef = useRef(savedHighlight)
  const highlightDateRef = useRef(today)
  const highlightDraftDateRef = useRef(today)
  const highlightDraftRef = useRef(highlightDraft)
  const highlightFocusedRef = useRef(false)
  const highlightStatusRef = useRef<HighlightStatus>(highlightStatus)
  const highlightStatusTimerRef = useRef<number | null>(null)

  const applyHighlightStatus = useCallback((next: HighlightStatus) => {
    highlightStatusRef.current = next
    setHighlightStatus(next)
  }, [])

  const [quickFilter, setQuickFilter] = useState<HabitQuickFilter>(() =>
    QUICK_FILTERS.some((filter) => filter.id === settings.defaultHabitFilter)
      ? settings.defaultHabitFilter
      : 'all',
  )

  useEffect(() => {
    highlightDraftRef.current = highlightDraft
  }, [highlightDraft])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!editingName) return
    const input = nameInputRef.current
    if (!input) return
    input.focus()
    input.select()
  }, [editingName])

  useEffect(() => {
    const timer = window.setInterval(() => setSubtitleIndex((index) => index + 1), 8000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])

  // Keep the controlled highlight draft in sync only when the day changes or
  // when an external change arrives while the field is not being edited.
  useEffect(() => {
    const dateChanged = highlightDateRef.current !== today
    if (dateChanged) {
      highlightDateRef.current = today
      highlightDraftDateRef.current = today
      highlightSavedRef.current = savedHighlight
      if (highlightStatusTimerRef.current) {
        window.clearTimeout(highlightStatusTimerRef.current)
        highlightStatusTimerRef.current = null
      }
      setHighlightDraft(savedHighlight)
      applyHighlightStatus(savedHighlight ? 'saved' : 'idle')
      return
    }
    if (savedHighlight === highlightSavedRef.current) return
    const status = highlightStatusRef.current
    if (!highlightFocusedRef.current && status !== 'typing' && status !== 'saving') {
      highlightSavedRef.current = savedHighlight
      setHighlightDraft(savedHighlight)
      applyHighlightStatus(savedHighlight ? 'saved' : 'idle')
    }
  }, [applyHighlightStatus, savedHighlight, today])

  useEffect(() => () => {
    if (highlightStatusTimerRef.current) window.clearTimeout(highlightStatusTimerRef.current)
    // Flush an in-progress draft if the page unmounts before the 5s debounce.
    const pendingDraft = highlightDraftRef.current
    if (
      highlightDraftDateRef.current === highlightDateRef.current &&
      highlightStatusRef.current === 'typing' &&
      pendingDraft.trim() !== highlightSavedRef.current
    ) {
      persistHighlight(highlightDateRef.current, pendingDraft)
    }
  }, [])

  const persistHighlightDraft = useCallback((value: string) => {
    const trimmed = value.trim()
    applyHighlightStatus('saving')
    persistHighlight(today, value)
    highlightSavedRef.current = trimmed
    if (highlightStatusTimerRef.current) window.clearTimeout(highlightStatusTimerRef.current)
    highlightStatusTimerRef.current = window.setTimeout(() => {
      highlightStatusTimerRef.current = null
      applyHighlightStatus('saved')
    }, 320)
  }, [applyHighlightStatus, today])

  // Autosave five seconds after the last keystroke.
  useEffect(() => {
    if (highlightStatus !== 'typing' || highlightDraftDateRef.current !== today) return
    const timer = window.setTimeout(() => {
      if (highlightDraft.trim() !== highlightSavedRef.current) {
        persistHighlightDraft(highlightDraft)
      } else {
        applyHighlightStatus(highlightDraft.trim() ? 'saved' : 'idle')
      }
    }, HIGHLIGHT_AUTOSAVE_MS)
    return () => window.clearTimeout(timer)
  }, [applyHighlightStatus, highlightDraft, highlightStatus, persistHighlightDraft, today])

  const handleHighlightChange = (value: string) => {
    highlightDraftDateRef.current = today
    setHighlightDraft(value)
    if (highlightStatusTimerRef.current) {
      window.clearTimeout(highlightStatusTimerRef.current)
      highlightStatusTimerRef.current = null
    }
    if (value.trim() === highlightSavedRef.current) {
      applyHighlightStatus(highlightSavedRef.current ? 'saved' : 'idle')
    } else {
      applyHighlightStatus('typing')
    }
  }

  const flushHighlight = () => {
    highlightFocusedRef.current = false
    if (
      highlightDraftDateRef.current === today &&
      highlightStatusRef.current === 'typing' &&
      highlightDraft.trim() !== highlightSavedRef.current
    ) {
      persistHighlightDraft(highlightDraft)
    }
  }

  const progress = getTodayProgress(habits, logs, today)
  const ritualHabits = useMemo(
    () => sortHabitsByStack(
      sortHabitsForToday(habits.filter((habit) =>
        !habit.archived &&
        !habit.paused &&
        (isWeeklyHabit(habit) || isHabitDueOnDate(habit, today)),
      )),
    ),
    [habits, today],
  )
  const doneHabitIds = useMemo(
    () => new Set(
      ritualHabits
        .filter((habit) => isLogComplete(habit, getLogForDate(logs, habit.id, today)))
        .map((habit) => habit.id),
    ),
    [ritualHabits, logs, today],
  )
  const bestActiveStreak = ritualHabits.reduce(
    (best, habit) => Math.max(best, computeStreak(habit, logs, today).currentStreak),
    0,
  )
  const todayTasks = tasks.filter((task) => task.date === today).sort((a, b) =>
    Number(b.pinned) - Number(a.pinned) || Number(a.completed) - Number(b.completed),
  )

  const displayName = settings.userName.trim()
  const hour = now.getHours()
  const greeting = greetingForHour(hour)
  const bucket = bucketForHour(hour)
  const subtitles = SUBTITLES[bucket]
  const subtitle = subtitles[subtitleIndex % subtitles.length]
  const clockLabel = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

  const openNameEditor = () => {
    setNameDraft(settings.userName)
    setEditingName(true)
  }

  const closeNameEditor = () => {
    if (savingName) return
    setEditingName(false)
    setNameDraft(settings.userName)
  }

  const saveDisplayName = async () => {
    if (savingName) return
    const nextName = nameDraft.trim()
    if (nextName === settings.userName.trim()) {
      setNameDraft(nextName)
      setEditingName(false)
      return
    }
    setSavingName(true)
    try {
      await updateSettings({ userName: nextName })
      setNameDraft(nextName)
      setEditingName(false)
      setToast(nextName ? 'Name updated.' : 'Name cleared.')
    } catch (error) {
      console.error('[today] name update failed', error)
      setToast(error instanceof Error ? `Could not save name: ${error.message}` : 'Could not save your name.')
    } finally {
      setSavingName(false)
    }
  }

  const filterCounts: Record<HabitQuickFilter, number> = {
    all: ritualHabits.length,
    morning: ritualHabits.filter((habit) => habit.timeOfDay === 'morning').length,
    evening: ritualHabits.filter((habit) => habit.timeOfDay === 'evening').length,
    done: doneHabitIds.size,
    pending: ritualHabits.length - doneHabitIds.size,
  }

  const filteredHabits = useMemo(() => {
    switch (quickFilter) {
      case 'morning':
        return ritualHabits.filter((habit) => habit.timeOfDay === 'morning')
      case 'evening':
        return ritualHabits.filter((habit) => habit.timeOfDay === 'evening')
      case 'done':
        return ritualHabits.filter((habit) => doneHabitIds.has(habit.id))
      case 'pending':
        return ritualHabits.filter((habit) => !doneHabitIds.has(habit.id))
      default:
        return ritualHabits
    }
  }, [doneHabitIds, quickFilter, ritualHabits])

  const showGroups = settings.groupByTimeOfDay
  const ritualGroups: Array<{ time: TimeOfDay; label: string; habits: Habit[] }> = TIME_OF_DAY_ORDER
    .map((time) => ({
      time,
      label: TIME_OF_DAY_META[time].label,
      habits: filteredHabits.filter((habit) => habit.timeOfDay === time),
    }))
    .filter((group) => group.habits.length > 0)

  const runAction = async (action: () => Promise<void>, success: string): Promise<boolean> => {
    try {
      await action()
      setToast(success)
      return true
    } catch (error) {
      console.error('[today] action failed', error)
      setToast(error instanceof Error ? `Could not save: ${error.message}` : 'Could not save your change.')
      return false
    }
  }

  const addTask = async () => {
    const title = taskDraft.trim()
    if (!title) return
    const nowIso = new Date().toISOString()
    const task: Task = {
      id: uid('task'),
      title,
      date: today,
      priority: 'medium',
      subtasks: [],
      completed: false,
      pinned: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    }
    if (await runAction(() => saveTask(task), 'Added to your queue.')) {
      setTaskDraft('')
      setAddingTask(false)
    }
  }

  const saveEditedHabit = async (habit: Habit): Promise<boolean> => {
    try {
      await saveHabit(habit)
      setToast('Habit saved.')
      return true
    } catch (error) {
      console.error('[today] habit save failed', error)
      setToast(error instanceof Error ? `Could not save: ${error.message}` : 'Could not save the habit.')
      throw error
    }
  }

  const renderHabit = (habit: Habit) => (
    <HabitCard
      key={habit.id}
      compact
      habit={habit}
      habits={habits}
      logs={logs}
      date={today}
      onToggle={() => void runAction(() => toggleHabitCompletion(habit, today), 'Check-in updated.')}
      onCompleteMode={(mode, microWin) => void runAction(
        () => completeHabitWithMode(habit, today, mode, microWin),
        mode === 'two_minute' ? 'Quick check-in saved.' : 'Habit complete.',
      )}
      onFreeze={() => void runAction(() => freezeHabitDay(habit, today), 'Day frozen gently.')}
      onUndo={() => void runAction(() => undoHabitCheckIn(habit, today), 'Check-in undone.')}
      onIncrement={(delta) => {
        const current = logs.find((log) => log.habitId === habit.id && log.date === today)?.value ?? 0
        void runAction(
          () => setHabitValue(habit, today, Math.max(0, current + delta)),
          delta > 0 ? 'Progress updated.' : 'Progress adjusted.',
        )
      }}
      onEdit={() => setEditingHabit(habit)}
    />
  )

  const highlightStatusLabel = highlightStatus === 'typing'
    ? 'Typing…'
    : highlightStatus === 'saving'
      ? 'Saving…'
      : highlightStatus === 'saved'
        ? 'Saved'
        : ''

  const filterEmptyCopy = quickFilter === 'done'
    ? 'Nothing checked off yet today.'
    : quickFilter === 'pending'
      ? 'All done for today — nicely kept.'
      : quickFilter === 'morning'
        ? 'No morning habits today.'
        : 'No evening habits today.'

  const showRail = settings.showTodayMeasure || settings.showHighlight

  return (
    <div className={['today-dashboard pb-28', !showRail && 'today-dashboard--solo'].filter(Boolean).join(' ')}>
      <div className="today-main-column">
        <header className="today-greeting">
          <p className="today-greeting-kicker">
            <Sparkles size={12} aria-hidden="true" />
            Today&apos;s practice
          </p>
          <div className="today-greeting-title-row">
            <h1 className="today-greeting-title">
              {greeting}
              {displayName ? (
                <>
                  , <span className="today-greeting-name">{displayName}</span>.
                </>
              ) : (
                '.'
              )}
            </h1>
            {displayName && !editingName && (
              <button
                type="button"
                onClick={openNameEditor}
                className="today-name-edit"
                aria-label="Edit display name"
                title="Edit name"
              >
                <Pencil size={13} strokeWidth={1.8} aria-hidden="true" />
              </button>
            )}
          </div>
          {editingName ? (
            <form
              className="today-name-form"
              onSubmit={(event) => {
                event.preventDefault()
                void saveDisplayName()
              }}
            >
              <label htmlFor="today-display-name" className="sr-only">
                What should we call you?
              </label>
              <input
                ref={nameInputRef}
                id="today-display-name"
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault()
                    closeNameEditor()
                  }
                }}
                placeholder="Enter your name or nickname"
                maxLength={40}
                autoComplete="nickname"
                enterKeyHint="done"
                disabled={savingName}
                className="today-name-input"
              />
              <button type="submit" disabled={savingName} className="today-name-save">
                {savingName ? 'Saving…' : 'Save'}
              </button>
              <button
                type="button"
                onClick={closeNameEditor}
                disabled={savingName}
                className="today-name-cancel"
                aria-label="Cancel name edit"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </form>
          ) : !displayName ? (
            <button type="button" onClick={openNameEditor} className="today-name-add">
              <Plus size={11} aria-hidden="true" /> Add your name
            </button>
          ) : null}
          <p key={`${bucket}-${subtitleIndex % subtitles.length}`} className="today-subtitle">
            {subtitle}
          </p>
          <div className="today-greeting-meta">
            <span className="today-date">{formatLongDate(today)}</span>
            <span className="today-phase-pill">
              <span className="today-phase-dot" aria-hidden="true" />
              {phaseLabel}
              <span className="today-phase-time">{clockLabel}</span>
            </span>
          </div>
        </header>

        <section className="today-rituals-section">
          <div className="today-section-head">
            <div>
              <p className="today-section-eyebrow">01 / Daily practice</p>
              <h2 className="today-section-title">Today&apos;s Rituals</h2>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setAddingHabit(true)}
                aria-label="Quick add habit"
                className="today-add-button"
              >
                <Plus size={13} /> Add
              </button>
              <button
                type="button"
                onClick={() => onNavigate('habits')}
                className="today-link-button"
              >
                All habits <ArrowRight size={12} />
              </button>
            </div>
          </div>

          {ritualHabits.length > 0 && (
            <div className="today-quickbar">
              <div className="today-momentum">
                <div className="today-momentum-head">
                  <span>Today&apos;s momentum</span>
                  <strong>{progress.done}/{progress.total} complete</strong>
                </div>
                <div
                  className="today-momentum-bar"
                  role="progressbar"
                  aria-label="Today's habit progress"
                  aria-valuemin={0}
                  aria-valuemax={Math.max(1, progress.total)}
                  aria-valuenow={progress.done}
                >
                  <span style={{ width: `${progress.percent}%` }} />
                </div>
              </div>
              <div className="today-filter-pills" role="group" aria-label="Filter today's habits">
                {QUICK_FILTERS.map((filter) => (
                  <button
                    key={filter.id}
                    type="button"
                    aria-label={filter.label}
                    aria-pressed={quickFilter === filter.id}
                    onClick={() => setQuickFilter(filter.id)}
                    className="today-filter-pill"
                  >
                    {filter.label}
                    <small>{filterCounts[filter.id]}</small>
                  </button>
                ))}
              </div>
            </div>
          )}

          {ritualHabits.length > 0 ? (
            filteredHabits.length > 0 ? (
              showGroups ? (
                <div className="space-y-5">
                  {ritualGroups.map((group) => (
                    <div key={group.time} className="today-time-group">
                      <h3>{group.label}<span>{String(group.habits.length).padStart(2, '0')}</span></h3>
                      <div className="today-rituals">
                        {group.habits.map(renderHabit)}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="today-rituals today-rituals--flat">
                  {filteredHabits.map(renderHabit)}
                </div>
              )
            ) : (
              <div className="today-filter-empty">
                <p className="font-display text-[17px] text-[var(--text)]">{filterEmptyCopy}</p>
                <button
                  type="button"
                  onClick={() => setQuickFilter('all')}
                  className="mt-2 font-mono text-[10px] tracking-[0.06em] text-[var(--accent)]"
                >
                  Show all habits
                </button>
              </div>
            )
          ) : (
            <div className="today-ritual-empty">
              <p className="font-display text-[18px] text-[var(--text)]">Begin with one small ritual.</p>
              <button type="button" onClick={() => setAddingHabit(true)} className="mt-2 font-mono text-[10px] tracking-[0.08em] text-[var(--accent)]">
                + CREATE A HABIT
              </button>
            </div>
          )}
        </section>

        <section className="min-w-0">
          <div className="today-section-head today-section-head--queue">
            <div>
              <p className="today-section-eyebrow">02 / Next steps</p>
              <h2 className="today-section-title">Today&apos;s Queue</h2>
            </div>
            {todayTasks.length > 0 && (
              <button type="button" onClick={() => setAddingTask(true)} className="today-link-button">
                <Plus size={13} /> Add task
              </button>
            )}
          </div>
          {todayTasks.length === 0 && !addingTask ? (
            <div className="queue-empty flex flex-col items-start gap-3 border-y border-[var(--border)] py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-display text-[17px] italic text-[var(--text-muted)]">Leave room for what matters.</p>
              <button
                type="button"
                onClick={() => setAddingTask(true)}
                className="shrink-0 rounded-full border border-[var(--border)] px-4 py-2 font-mono text-[10px] font-semibold tracking-[0.04em] text-[var(--text)] transition-colors hover:border-[var(--accent-line)] hover:bg-[var(--accent-soft)]"
              >
                + Add Your First Task
              </button>
            </div>
          ) : (
            <div className="queue-list min-w-0">
              {todayTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  onToggle={() => void toggleTask(task)}
                  onDelete={() => void deleteTask(task.id)}
                  onDefer={() => void saveTask({ ...task, date: addDays(today, 1), updatedAt: new Date().toISOString() })}
                  onUpdate={saveTask}
                />
              ))}
            </div>
          )}
          {addingTask && (
            <form
              className="mt-3 flex items-center gap-2 border-b border-[var(--border)] py-2"
              onSubmit={(event) => { event.preventDefault(); void addTask() }}
            >
              <input
                autoFocus
                value={taskDraft}
                onChange={(event) => setTaskDraft(event.target.value)}
                placeholder="A clear next step…"
                aria-label="New task"
                className="min-w-0 flex-1 bg-transparent py-2 text-[13px] text-[var(--text)]"
              />
              <button type="submit" className="font-mono text-[9px] tracking-[0.1em] text-[var(--accent)]">ADD</button>
              <button type="button" onClick={() => { setAddingTask(false); setTaskDraft('') }} className="font-mono text-[9px] text-[var(--text-soft)]">CANCEL</button>
            </form>
          )}
        </section>
      </div>

      {showRail && (
        <aside className="today-side-column">
          {settings.showTodayMeasure && (
            <section className="today-overview">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.17em] text-[var(--text-soft)]">At a glance</p>
                  <h2 className="mt-1 font-display text-[22px] text-[var(--text)]">Today&apos;s measure</h2>
                </div>
                <div className="relative grid h-[68px] w-[68px] shrink-0 place-items-center">
                  <svg viewBox="0 0 44 44" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
                    <circle cx="22" cy="22" r="19" fill="none" stroke="var(--border)" strokeWidth="3" />
                    <circle
                      cx="22"
                      cy="22"
                      r="19"
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={`${(progress.percent / 100) * 119.38} 119.38`}
                      className="transition-[stroke-dasharray] duration-500"
                    />
                  </svg>
                  <span className="font-mono text-[12px] font-medium tabular-nums text-[var(--text)]">{progress.percent}%</span>
                </div>
              </div>
              <div className="today-stats grid grid-cols-2 gap-5">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--text-soft)]">Top streak</p>
                  <p className="mt-1 inline-flex items-baseline gap-1.5 whitespace-nowrap font-mono text-[19px] font-medium tabular-nums text-[var(--text)]">
                    <span>{bestActiveStreak}</span><span className="text-[11px] font-normal text-[var(--text-muted)]">days</span>
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--text-soft)]">Completed today</p>
                  <p className="mt-1 font-mono text-[19px] font-medium tabular-nums text-[var(--text)]">
                    {progress.done}<span className="mx-1.5 text-[var(--text-soft)]">/</span>{progress.total}
                  </p>
                </div>
              </div>
            </section>
          )}

          {settings.showHighlight && (
            <section className="highlight-slip">
              <p className="mb-1 font-mono text-[9px] tracking-[0.16em] text-[var(--text-soft)]">03 / Reflection</p>
              <div className="mb-2 flex items-center justify-between gap-3">
                <h2 className="font-display text-[20px] text-[var(--text)]">Highlight of the Day</h2>
                <span
                  className="highlight-status font-mono text-[9px]"
                  data-state={highlightStatus}
                  aria-live="polite"
                >
                  {highlightStatusLabel || '\u00A0'}
                </span>
              </div>
              <textarea
                value={highlightDraft}
                onChange={(event) => handleHighlightChange(event.target.value)}
                onFocus={() => { highlightFocusedRef.current = true }}
                onBlur={flushHighlight}
                placeholder="What is one moment worth keeping?"
                rows={3}
                aria-label="Highlight of the Day"
                className="highlight-input"
              />
              <div className="highlight-foot">
                <span>Autosaves a few seconds after you pause.</span>
                {highlightDraft.trim() && <span className="tabular-nums">{highlightDraft.trim().length} chars</span>}
              </div>
            </section>
          )}
        </aside>
      )}

      {toast && (
        <div role="status" className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[var(--border)] bg-[var(--bg-elev)] px-4 py-2.5 font-mono text-[10px] text-[var(--text)] lg:bottom-6">
          {toast}
        </div>
      )}

      {(addingHabit || editingHabit) && (
        <AddHabitModal
          habit={editingHabit}
          onClose={() => { setAddingHabit(false); setEditingHabit(null) }}
          onSave={saveEditedHabit}
          onDelete={editingHabit ? async () => {
            if (await runAction(() => deleteHabit(editingHabit.id), 'Habit deleted.')) setEditingHabit(null)
          } : undefined}
        />
      )}
    </div>
  )
}

export default TodayPage
