import { useEffect, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { AddHabitModal } from '../components/AddHabitModal'
import { HabitCard } from '../components/HabitCard'
import { useApp } from '../context/AppContext'
import { sortHabitsByStack, sortHabitsForToday } from '../services/streakEngine'
import type { Habit } from '../types'
import { todayKey } from '../utils'

function HabitsPage() {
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
  const [toast, setToast] = useState('')
  const activeHabits = useMemo(
    () => sortHabitsByStack(sortHabitsForToday(habits.filter((habit) => !habit.archived))),
    [habits],
  )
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

  const saveEditedHabit = async (habit: Habit) => {
    if (await run(() => saveHabit(habit), 'Habit saved.')) {
      setEditingHabit(null)
      setAddingHabit(false)
    }
  }

  return (
    <div className="space-y-5 pb-8">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--text-soft)]">Design your cues</p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-[var(--text)]">Habits</h1>
          <p className="mt-1 text-[13px] text-[var(--text-muted)]">Shape a reliable rhythm with tiny starts and clear anchors.</p>
        </div>
        <button
          type="button"
          onClick={() => setAddingHabit(true)}
          className="inline-flex flex-shrink-0 items-center gap-2 rounded-full border border-[var(--border)] px-3.5 py-2.5 font-mono text-[10px] tracking-[0.04em] text-[var(--text)] hover:border-[var(--accent-line)]"
        >
          <Plus size={16} /> New habit
        </button>
      </header>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-x-5">
        {activeHabits.map((habit) => (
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
            onEdit={() => setEditingHabit(habit)}
          />
        ))}
        {activeHabits.length === 0 && (
          <div className="col-span-full border-y border-dashed border-[var(--border)] px-5 py-10 text-center">
            <p className="font-display text-lg text-[var(--text)]">No habits yet</p>
            <p className="mt-1 text-[13px] text-[var(--text-muted)]">Create one small practice to start building your identity votes.</p>
            <button type="button" onClick={() => setAddingHabit(true)} className="mt-4 rounded-full border border-[var(--border)] px-4 py-2 font-mono text-[10px] text-[var(--text)]">Create habit</button>
          </div>
        )}
      </div>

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
            if (await run(() => deleteHabit(editingHabit.id), 'Habit deleted.')) setEditingHabit(null)
          } : undefined}
        />
      )}
    </div>
  )
}

export default HabitsPage
