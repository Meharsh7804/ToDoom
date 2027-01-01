import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRight, Plus, Quote } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { AddHabitModal } from '../components/AddHabitModal'
import { HabitCard } from '../components/HabitCard'
import { TaskRow } from '../components/TaskRow'
import { useReflections } from '../hooks/useReflections'
import { saveHighlight as persistHighlight } from '../services/reflectionService'
import type { TimeOfDay } from '../types'
import {
  computeStreak,
  getTodayProgress,
  isHabitDueOnDate,
  isIdentityVote,
  isWeeklyHabit,
  sortHabitsByStack,
  sortHabitsForToday,
} from '../services/streakEngine'
import type { Habit, Task } from '../types'
import { addDays, formatLongDate, todayKey, uid } from '../utils'
import type { TabId } from '../components/Layout'

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

function TodayPage({ onNavigate }: { onNavigate: (tab: TabId) => void }) {
  const {
    habits,
    logs,
    tasks,
    settings,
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
  const reflections = useReflections(today)
  const savedHighlight = reflections.highlight?.text ?? ''
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null)
  const [addingHabit, setAddingHabit] = useState(false)
  const [highlightDraft, setHighlightDraft] = useState(savedHighlight)
  const highlightDirty = highlightDraft.trim() !== savedHighlight
  const [taskDraft, setTaskDraft] = useState('')
  const [addingTask, setAddingTask] = useState(false)
  const [toast, setToast] = useState('')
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
  const activeIds = new Set(ritualHabits.map((habit) => habit.id))
  const votesToday = logs.filter((log) => log.date === today && activeIds.has(log.habitId) && isIdentityVote(log)).length
  const bestActiveStreak = ritualHabits.reduce(
    (best, habit) => Math.max(best, computeStreak(habit, logs, today).currentStreak),
    0,
  )
  const todayTasks = tasks.filter((task) => task.date === today).sort((a, b) =>
    Number(b.pinned) - Number(a.pinned) || Number(a.completed) - Number(b.completed),
  )
  const displayName = settings.userName.trim()
  const greeting = getGreeting()
  const allRitualGroups: Array<{ time: TimeOfDay; label: string; habits: Habit[] }> = [
    { time: 'morning', label: 'Morning', habits: ritualHabits.filter((habit) => habit.timeOfDay === 'morning') },
    { time: 'afternoon', label: 'Afternoon', habits: ritualHabits.filter((habit) => habit.timeOfDay === 'afternoon') },
    { time: 'evening', label: 'Evening', habits: ritualHabits.filter((habit) => habit.timeOfDay === 'evening') },
    { time: 'anytime', label: 'Anytime', habits: ritualHabits.filter((habit) => habit.timeOfDay === 'anytime') },
  ]
  const ritualGroups = allRitualGroups.filter((group) => group.habits.length > 0)

  useEffect(() => {
    setHighlightDraft(savedHighlight)
  }, [savedHighlight])
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])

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
    const now = new Date().toISOString()
    const task: Task = {
      id: uid('task'),
      title,
      date: today,
      priority: 'medium',
      subtasks: [],
      completed: false,
      pinned: false,
      createdAt: now,
      updatedAt: now,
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

  const saveHighlight = useCallback(() => {
    persistHighlight(today, highlightDraft)
  }, [today, highlightDraft])

  useEffect(() => {
    if (!highlightDirty) return
    const timer = window.setTimeout(saveHighlight, 550)
    return () => window.clearTimeout(timer)
  }, [highlightDirty, saveHighlight])

  return (
    <div className="today-dashboard pb-28">
      <div className="today-main-column">
        <header className="today-greeting">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--text-soft)]">
            {greeting}{displayName ? `, ${displayName}` : ''}
          </p>
          <h1 className="font-display text-[34px] leading-[0.92] text-[var(--text)] sm:text-[40px]">
            Keep the<br />thread.
          </h1>
          <p className="mt-3 font-mono text-[10px] tracking-[0.02em] text-[var(--text-muted)]">{formatLongDate(today)}</p>
        </header>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <div>
            <p className="mb-1 font-mono text-[9px] tracking-[0.18em] text-[var(--text-soft)]">01 / DAILY PRACTICE</p>
            <h2 className="font-display text-[24px] text-[var(--text)]">Today's Rituals</h2>
          </div>
          <button type="button" onClick={() => onNavigate('habits')} className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]">
            All habits <ArrowRight size={12} />
          </button>
        </div>
        {ritualHabits.length > 0 ? (
          <div className="space-y-5">
            {ritualGroups.map((group) => (
              <div key={group.time} className="today-time-group">
                <h3>{group.label}<span>{String(group.habits.length).padStart(2, '0')}</span></h3>
                <div className="today-rituals -mx-5 px-5 sm:-mx-0 sm:px-0">
                  {group.habits.map((habit) => (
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
                        mode === 'two_minute' ? '2-minute vote recorded.' : 'Habit complete.',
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
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="today-ritual-empty">
            <p className="font-display text-[18px] text-[var(--text)]">Begin with one small ritual.</p>
            <button type="button" onClick={() => setAddingHabit(true)} className="mt-2 font-mono text-[10px] tracking-[0.08em] text-[var(--accent)]">+ CREATE A HABIT</button>
          </div>
        )}
      </section>

      <section className="min-w-0">
        <div className="mb-2 flex items-end justify-between">
          <div>
            <p className="mb-1 font-mono text-[9px] tracking-[0.18em] text-[var(--text-soft)]">02 / NEXT STEPS</p>
            <h2 className="font-display text-[24px] text-[var(--text)]">Today's Queue</h2>
          </div>
          {todayTasks.length > 0 && (
            <button type="button" onClick={() => setAddingTask(true)} className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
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
      <aside className="today-side-column">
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
              <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--text-soft)]">Current streak</p>
              <p className="mt-1 inline-flex items-baseline gap-1.5 whitespace-nowrap font-mono text-[19px] font-medium tabular-nums text-[var(--text)]">
                <span>{bestActiveStreak}</span><span className="text-[11px] font-normal text-[var(--text-muted)]">days</span>
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--text-soft)]">Votes today</p>
              <p className="mt-1 font-mono text-[19px] font-medium tabular-nums text-[var(--text)]">
                {votesToday}<span className="mx-1.5 text-[var(--text-soft)]">/</span>{progress.total}
              </p>
            </div>
          </div>
        </section>

      <section className="highlight-slip">
        <p className="mb-1 font-mono text-[9px] tracking-[0.16em] text-[var(--text-soft)]">03 / REFLECTION</p>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="font-display text-[20px] text-[var(--text)]">Highlight of the Day</h2>
          <span className="highlight-status font-mono text-[9px] text-[var(--text-muted)]" aria-live="polite">
            {highlightDirty ? 'UNSAVED' : savedHighlight ? 'SAVED' : 'READY'}
          </span>
        </div>
        <textarea
          value={highlightDraft}
          onChange={(event) => setHighlightDraft(event.target.value)}
          onBlur={saveHighlight}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              saveHighlight()
              event.currentTarget.blur()
            }
          }}
          placeholder="What is one moment worth keeping?"
          rows={2}
          className="w-full resize-none bg-transparent py-1 font-display text-[18px] italic leading-[30px] text-[var(--text)] placeholder:text-[var(--text-soft)]"
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          {highlightDirty ? (
            <button
              type="button"
              onClick={() => {
                saveHighlight()
                setToast('Highlight saved.')
              }}
              className="highlight-save rounded-full border border-[var(--accent-line)] px-3 py-1.5 text-[11px] font-semibold text-[var(--accent)]"
            >
              Save
            </button>
          ) : <span />}
          {(reflections.highlight || highlightDraft.trim()) && (
            <button
              type="button"
              onClick={() => {
                saveHighlight()
                setToast(reflections.pinHighlightToQuote() ? 'Pinned to Quote of the Month.' : 'Save a highlight first.')
              }}
              className="inline-flex items-center gap-1.5 text-[11px] text-[var(--accent)]"
            >
              <Quote size={12} /> Pin to Quote
            </button>
          )}
        </div>
      </section>
      </aside>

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
