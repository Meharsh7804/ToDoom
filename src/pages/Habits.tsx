import { useEffect, useMemo, useState } from 'react'
import { ArrowDownRight, Flame, Plus, Sparkles, Target } from 'lucide-react'
import { AddHabitModal } from '../components/AddHabitModal'
import { HabitCard } from '../components/HabitCard'
import { useApp } from '../context/AppContext'
import { getIdentityVotes, computeStreak, getIdentityVoteCount, sortHabitsByStack, sortHabitsForToday } from '../services/streakEngine'
import { makeSeedHabits } from '../services/storageService'
import type { Habit, HabitCategory } from '../types'
import { todayKey } from '../utils'

const CATEGORY_FILTERS: Array<{ value: HabitCategory | 'all'; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'health', label: 'Health' },
  { value: 'fitness', label: 'Fitness' },
  { value: 'mindfulness', label: 'Mind' },
  { value: 'study', label: 'Study' },
  { value: 'work', label: 'Work' },
  { value: 'personal', label: 'Personal' },
]

function HabitsPage({
  quickAddToken = 0,
  onQuickAddConsumed,
}: {
  quickAddToken?: number
  onQuickAddConsumed?: () => void
}) {
  const {
    habits,
    logs,
    saveHabit,
    deleteHabit,
    toggleHabitCompletion,
    completeHabitWithMode,
    freezeHabitDay,
    undoHabitCheckIn,
    setHabitValue,
  } = useApp()
  const today = todayKey()
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null)
  const [addingHabit, setAddingHabit] = useState(false)
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null)
  const [category, setCategory] = useState<HabitCategory | 'all'>('all')
  const [toast, setToast] = useState('')
  const activeHabits = useMemo(
    () => sortHabitsByStack(sortHabitsForToday(habits.filter((habit) => !habit.archived))),
    [habits],
  )
  const visibleHabits = activeHabits.filter((habit) => category === 'all' || habit.category === category)
  const selectedHabit = activeHabits.find((habit) => habit.id === selectedHabitId) ?? activeHabits[0]
  const templates = useMemo(() => makeSeedHabits(), [])
  const availableTemplates = templates.filter(
    (template) => !habits.some((habit) => habit.name.toLowerCase() === template.name.toLowerCase()),
  )
  const streak = selectedHabit ? computeStreak(selectedHabit, logs, today) : null
  const identity = selectedHabit?.identityStatement?.trim()
  const identityVotes = identity
    ? getIdentityVotes(habits, logs).find((group) => group.identityStatement === identity)?.votes ?? 0
    : selectedHabit ? getIdentityVoteCount(logs, selectedHabit.id) : 0
  const anchor = selectedHabit?.afterHabitId
    ? habits.find((habit) => habit.id === selectedHabit.afterHabitId)
    : undefined

  useEffect(() => {
    if (quickAddToken <= 0) return
    setAddingHabit(true)
    onQuickAddConsumed?.()
  }, [onQuickAddConsumed, quickAddToken])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])

  const run = async (action: () => Promise<void>, success = 'Change saved.'): Promise<boolean> => {
    try {
      await action()
      setToast(success)
      return true
    } catch (error) {
      console.error('[habits] action failed', error)
      setToast(error instanceof Error ? `Could not save: ${error.message}` : 'Could not save the change.')
      return false
    }
  }

  const saveEditedHabit = async (habit: Habit): Promise<boolean> => {
    try {
      await saveHabit(habit)
      setToast('Habit saved.')
      setSelectedHabitId(habit.id)
      return true
    } catch (error) {
      console.error('[habits] save failed', error)
      setToast(error instanceof Error ? `Could not save: ${error.message}` : 'Could not save the habit.')
      throw error
    }
  }

  return (
    <div className="habits-dashboard pb-8">
      <div className="habits-main-column space-y-6">
        <header className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--text-soft)]">Design your cues</p>
            <h1 className="mt-1 font-display text-3xl font-semibold text-[var(--text)]">Habits</h1>
            <p className="mt-2 max-w-[52ch] text-[13px] leading-relaxed text-[var(--text-muted)]">
              Shape a reliable rhythm with tiny starts and clear anchors.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddingHabit(true)}
            className="inline-flex flex-shrink-0 items-center gap-2 rounded-full border border-[var(--border)] px-3.5 py-2.5 font-mono text-[10px] tracking-[0.04em] text-[var(--text)] hover:border-[var(--accent-line)]"
          >
            <Plus size={16} /> New habit
          </button>
        </header>

        <section aria-label="Filter habits">
          <div className="habit-filter-rail">
            {CATEGORY_FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                aria-pressed={category === filter.value}
                onClick={() => setCategory(filter.value)}
                className={category === filter.value ? 'is-selected' : ''}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <div className="habit-master-grid mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {visibleHabits.map((habit) => (
              <HabitCard
                key={habit.id}
                habit={habit}
                habits={habits}
                logs={logs}
                date={today}
                onToggle={() => void run(() => toggleHabitCompletion(habit, today))}
                onCompleteMode={(mode, microWin) => void run(() => completeHabitWithMode(habit, today, mode, microWin))}
                onFreeze={() => void run(() => freezeHabitDay(habit, today))}
                onUndo={() => void run(() => undoHabitCheckIn(habit, today))}
                onIncrement={(delta) => {
                  const current = logs.find((log) => log.habitId === habit.id && log.date === today)?.value ?? 0
                  void run(() => setHabitValue(habit, today, Math.max(0, current + delta)))
                }}
                onInspect={() => setSelectedHabitId(habit.id)}
                onEdit={() => setEditingHabit(habit)}
              />
            ))}
            {visibleHabits.length === 0 && (
              <div className="col-span-full border-y border-dashed border-[var(--border)] px-5 py-10 text-center">
                <p className="font-display text-lg text-[var(--text)]">{activeHabits.length ? 'No habits in this category' : 'No habits yet'}</p>
                <p className="mt-1 text-[13px] text-[var(--text-muted)]">Create one small practice to start building your identity votes.</p>
                <button type="button" onClick={() => setAddingHabit(true)} className="mt-4 rounded-full border border-[var(--border)] px-4 py-2 font-mono text-[10px] text-[var(--text)]">Create habit</button>
              </div>
            )}
          </div>
        </section>

        <section className="suggested-templates">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[9px] tracking-[0.17em] text-[var(--text-soft)]">A SMALL START</p>
              <h2 className="mt-1 font-display text-[22px] text-[var(--text)]">Suggested templates</h2>
            </div>
            <span className="font-mono text-[10px] text-[var(--text-soft)]">{availableTemplates.length} to explore</span>
          </div>
          {availableTemplates.length > 0 ? (
            <div className="template-grid">
              {availableTemplates.map((template) => (
                <article key={template.id} className="habit-template">
                  <span className="habit-template-dot" style={{ backgroundColor: template.color }} />
                  <div className="min-w-0 flex-1">
                    <h3>{template.name}</h3>
                    <p>{template.twoMinuteVersion ?? template.description}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Add ${template.name}`}
                    onClick={() => void run(async () => {
                      await saveHabit(template)
                      setSelectedHabitId(template.id)
                    }, 'Template added.')}
                  >
                    <Plus size={14} />
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <p className="text-[12px] text-[var(--text-soft)]">You have explored all the starter templates.</p>
          )}
        </section>
      </div>

      <aside className="habit-inspector">
        <div className="mb-5 flex items-center gap-2">
          <Target size={15} className="text-[var(--accent)]" />
          <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.15em] text-[var(--text-soft)]">Habit inspector</p>
        </div>
        {selectedHabit && streak ? (
          <>
            <p className="text-[10px] capitalize text-[var(--text-soft)]">{selectedHabit.category} · {selectedHabit.timeOfDay}</p>
            <h2 className="mt-1 font-display text-[25px] leading-tight text-[var(--text)]">{selectedHabit.name}</h2>
            <div className="inspector-stat-row">
              <div><span>Current</span><strong><Flame size={13} /> {streak.currentStreak}d</strong></div>
              <div><span>Best</span><strong>{streak.bestStreak}d</strong></div>
              <div><span>Rate</span><strong>{streak.completionRate}%</strong></div>
            </div>
            <div className="inspector-detail">
              <span className="inspector-label">Identity votes</span>
              <strong className="font-mono text-[13px] tabular-nums text-[var(--text)]">{identityVotes}</strong>
              <p>{identity || 'Give this habit an identity statement to connect it to who you are becoming.'}</p>
            </div>
            <div className="inspector-detail">
              <span className="inspector-label">Two-minute gateway</span>
              <p>{selectedHabit.twoMinuteVersion || 'Add a small version for low-energy days.'}</p>
            </div>
            <div className="inspector-detail">
              <span className="inspector-label">Stacking cue</span>
              <p className="inline-flex items-start gap-1.5">
                <ArrowDownRight size={14} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                {anchor ? `After ${anchor.name}, I will ${selectedHabit.name}.` : selectedHabit.cueLocation || 'Choose an anchor habit or a clear place and time.'}
              </p>
            </div>
            {selectedHabit.prepNote && (
              <div className="inspector-detail">
                <span className="inspector-label">Prepare in five seconds</span>
                <p>{selectedHabit.prepNote}</p>
              </div>
            )}
            <button type="button" className="inspector-edit" onClick={() => setEditingHabit(selectedHabit)}>
              <Sparkles size={14} /> Edit this ritual
            </button>
          </>
        ) : (
          <p className="text-[12px] leading-relaxed text-[var(--text-muted)]">Create a habit to see its cue stack, identity votes, and streak rhythm here.</p>
        )}
      </aside>

      {toast && (
        <div role="status" className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[var(--border)] bg-[var(--bg-elev)] px-4 py-2.5 font-mono text-[10px] text-[var(--text)] md:bottom-6">
          {toast}
        </div>
      )}

      {(addingHabit || editingHabit) && (
        <AddHabitModal
          habit={editingHabit}
          onClose={() => { setAddingHabit(false); setEditingHabit(null) }}
          onSave={saveEditedHabit}
          onDelete={editingHabit ? async () => {
            if (await run(() => deleteHabit(editingHabit.id), 'Habit deleted.')) {
              setSelectedHabitId(null)
              setEditingHabit(null)
            }
          } : undefined}
        />
      )}
    </div>
  )
}

export default HabitsPage
