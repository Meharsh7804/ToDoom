import { useMemo, useState, type FormEvent } from 'react'
import { ArrowRight, CalendarDays, Check, ListChecks, Plus } from 'lucide-react'
import { Badge } from '../components/ui/Badge'
import { Button, ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ProgressRing } from '../components/ui/ProgressRing'
import { SectionHeader } from '../components/ui/SectionHeader'
import { CompanionMoment } from '../components/companion/CompanionMoment'
import { HabitCard } from '../components/habits/HabitCard'
import { TaskCard } from '../components/habits/TaskCard'
import { HabitFormDialog } from '../components/habits/HabitFormDialog'
import { TaskFormDialog } from '../components/habits/TaskFormDialog'
import { usePreviewData } from '../state/preview-data'
import { useNow } from '../hooks/useNow'
import { isHabitScheduledOn } from '../domain/habits/scheduling'
import { getHabitCompletionAction } from '../domain/habits/progress'
import type { DailyReflection, Habit, Task } from '../domain/habits/types'
import type { ReflectionDraft } from '../state/preview-data'

function currentGreeting(now: Date, timeZone?: string) {
  const hour = Number(new Intl.DateTimeFormat('en', { hour: '2-digit', hourCycle: 'h23', timeZone }).format(now))
  if (hour >= 5 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 17) return 'Good afternoon'
  if (hour >= 17 && hour < 20) return 'Good evening'
  return 'Good night'
}

function DailyReflectionCard({
  existing,
  onSave,
}: {
  existing?: DailyReflection
  onSave: (draft: ReflectionDraft) => Promise<void>
}) {
  const [biggestWin, setBiggestWin] = useState(existing?.biggestWin ?? '')
  const [improvement, setImprovement] = useState(existing?.improvement ?? '')
  const [gratitude, setGratitude] = useState(existing?.gratitude ?? '')
  const [saved, setSaved] = useState(Boolean(existing))
  const [error, setError] = useState<string | null>(null)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    try {
      await onSave({ biggestWin, improvement, gratitude })
      setSaved(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this reflection.')
    }
  }

  return (
    <Card radius="lg" padding="lg" className="daily-reflection">
      <div><p className="eyebrow">A moment to notice</p><h2 className="section-title">Today’s plan is complete</h2></div>
      {saved ? <p role="status">Reflection saved on this device. You can update it below.</p> : <p className="form-hint">You showed up for the activities you planned. Reflection is optional; no perfect day required.</p>}
      <form className="data-form" onSubmit={submit}>
        <label className="data-field"><span>Biggest win <small>(optional)</small></span><textarea rows={2} value={biggestWin} onChange={(event) => setBiggestWin(event.target.value)} /></label>
        <div className="data-form__row">
          <label className="data-field"><span>Something to adjust <small>(optional)</small></span><textarea rows={2} value={improvement} onChange={(event) => setImprovement(event.target.value)} /></label>
          <label className="data-field"><span>Something you appreciated <small>(optional)</small></span><textarea rows={2} value={gratitude} onChange={(event) => setGratitude(event.target.value)} /></label>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button variant="secondary" size="sm" type="submit">{saved ? 'Update reflection' : 'Save reflection'}</Button>
      </form>
    </Card>
  )
}

export function HomePage() {
  const now = useNow()
  const {
    ready, setError, habits, tasks, todayTasks, completions, profile, todayKey,
    completedHabits, totalHabits, completedTasks, totalTasks,
    toggleHabit, toggleTask, saveHabit, saveTask, deleteTask, reorderTask,
    recordHabit, undoHabit, reflections, saveReflection,
  } = usePreviewData()
  const [habitDialog, setHabitDialog] = useState(false)
  const [taskDialog, setTaskDialog] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | undefined>()
  const [editingHabit, setEditingHabit] = useState<Habit | undefined>()

  const scheduledHabits = useMemo(
    () => habits.filter((habit) => isHabitScheduledOn(habit, todayKey, profile?.timezone)),
    [habits, todayKey, profile?.timezone],
  )
  const upcomingTasks = tasks.filter((task) => task.dueDate > todayKey).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const overdueTasks = tasks.filter((task) => task.dueDate < todayKey && task.status === 'active').sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const remaining = Math.max(totalHabits - completedHabits, 0) + Math.max(totalTasks - completedTasks, 0)
  const habitRate = totalHabits ? completedHabits / totalHabits : 0
  const taskRate = totalTasks ? completedTasks / totalTasks : 0
  const activeRates = [totalHabits ? habitRate : null, totalTasks ? taskRate : null].filter((value): value is number => value !== null)
  const overallProgress = activeRates.length ? Math.round(activeRates.reduce((sum, value) => sum + value, 0) / activeRates.length * 100) : 0
  const allDone = remaining === 0 && totalHabits + totalTasks > 0
  const greeting = currentGreeting(now, profile?.timezone)
  const name = profile?.displayName?.trim()
  const heroTitle = `${greeting}${name ? `, ${name}` : ''}.`
  const companionMessage =
    allDone ? 'Look at you! You have made today count.' :
      completedHabits + completedTasks === 0 ? 'Welcome. We can start small today.' :
        completedHabits + completedTasks === 1 ? 'First win of the day! Let’s keep the momentum gentle.' :
          'Another small win. You are building consistency.'
  const firstCompletedHabit = scheduledHabits.find((habit) =>
    completions.some((record) => record.habitId === habit.id && record.scheduledDate === todayKey && record.status === 'completed'),
  )
  const firstCompletedTask = todayTasks.find((task) => task.status === 'completed')
  const biggestWin = firstCompletedHabit
    ? `Kept ${firstCompletedHabit.name}`
    : firstCompletedTask
      ? `Finished ${firstCompletedTask.title}`
      : null

  const editHabit = (habit: Habit) => {
    setEditingHabit(habit)
    setHabitDialog(true)
  }
  const closeHabitDialog = () => {
    setHabitDialog(false)
    setEditingHabit(undefined)
  }
  const editTask = (task: Task) => {
    setEditingTask(task)
    setTaskDialog(true)
  }
  const closeTaskDialog = () => {
    setTaskDialog(false)
    setEditingTask(undefined)
  }
  const completeHabit = async (id: string) => {
    const habit = habits.find((item) => item.id === id)
    if (!habit) return
    const record = completions.find((item) => item.habitId === id && item.scheduledDate === todayKey)
    try {
      if (getHabitCompletionAction(record?.status) === 'undo') {
        await toggleHabit(id)
      } else if (habit.trackingType === 'binary') {
        await recordHabit(id, 'completed')
      } else {
        const raw = window.prompt(
          `Enter progress in ${habit.unit || 'units'} (target ${habit.targetValue ?? 1}).`,
          String(record?.actualValue ?? habit.targetValue ?? 1),
        )
        if (raw === null) return
        const value = Number(raw)
        if (!Number.isFinite(value) || value < 0) throw new Error('Progress must be a non-negative number.')
        await recordHabit(id, value >= (habit.targetValue ?? 1) ? 'completed' : 'partial', value)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update this habit.')
    }
  }
  const skipHabit = async (habit: Habit) => {
    try {
      const record = completions.find((item) => item.habitId === habit.id && item.scheduledDate === todayKey)
      if (record?.status === 'skipped') await undoHabit(habit.id)
      else await recordHabit(habit.id, 'skipped')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not skip this habit.')
    }
  }
  const editHabitNote = async (habit: Habit) => {
    const record = completions.find((item) => item.habitId === habit.id && item.scheduledDate === todayKey)
    const note = window.prompt('Add a note to today’s record (optional):', record?.notes ?? '')
    if (note === null) return
    try { await recordHabit(habit.id, record?.status ?? 'completed', record?.actualValue, note) } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the note.')
    }
  }
  const completeTask = async (id: string) => {
    try { await toggleTask(id) } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update this task.')
    }
  }
  const moveTask = async (id: string, direction: -1 | 1) => {
    try { await reorderTask(id, direction) } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not reorder your tasks.')
    }
  }
  const removeTask = async (task: Task) => {
    if (!window.confirm(`Delete “${task.title}”? This cannot be undone.`)) return
    try { await deleteTask(task.id) } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete this task.')
    }
  }

  if (!ready) {
    return <div className="page"><Card padding="lg"><p role="status">Opening your local ToDoom data…</p></Card></div>
  }

  return (
    <div className="page home-page">
      <header className="home-greeting">
        <div className="home-greeting__text">
          <p className="eyebrow">{new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', timeZone: profile?.timezone }).format(now)}</p>
          <h1 className="hero-title">{heroTitle}</h1>
          <p className="home-greeting__sub">Become someone you’re proud of — one small, steady step at a time.</p>
        </div>
        <div className="home-greeting__companion">
          <CompanionMoment mood={allDone ? 'celebrating' : completedHabits + completedTasks ? 'happy' : 'idle'} message={companionMessage} detail="A small step is enough to begin." dismissLabel="Dismiss greeting from Momo" />
        </div>
      </header>

      <Card variant="primary" radius="lg" padding="lg" className="home-overview">
        <ProgressRing value={overallProgress} max={100} size={108} stroke={10} label={`Overall daily progress ${overallProgress} percent`}>
          <span className="home-overview__ring-value tabular">{overallProgress}%</span>
          <span className="home-overview__ring-label">overall</span>
        </ProgressRing>
        <div className="home-overview__body">
          <p className="eyebrow">Today’s progress</p>
          <h2 className="section-title">{completedHabits} of {totalHabits} habits · {completedTasks} of {totalTasks} tasks</h2>
          <p className="home-overview__note" aria-live="polite">
            {allDone ? 'Your plan is complete. Take a moment to notice what you did.' : remaining ? `${remaining} planned ${remaining === 1 ? 'activity' : 'activities'} remain. You can choose what matters most.` : 'Your day is open. Pick one small thing that would make it feel good.'}
          </p>
          <p className="home-overview__note">Overall = the average of habit and task completion rates, with each group weighted equally. There are {totalHabits + totalTasks} planned activities today.</p>
          <div className="home-overview__meta">
            <Badge tone="success" icon={<Check size={12} />}>{completedHabits}/{totalHabits} habits</Badge>
            <Badge tone="info" icon={<ListChecks size={12} />}>{completedTasks}/{totalTasks} tasks</Badge>
            {biggestWin && <Badge tone="primary">{biggestWin}</Badge>}
          </div>
          <div className="home-overview__actions">
            <ButtonLink to="/habits" variant="primary" size="md" iconRight={<ArrowRight size={16} />}>Manage habits</ButtonLink>
            <ButtonLink to="/calendar" variant="ghost" size="md" iconLeft={<CalendarDays size={16} />}>Habit calendar</ButtonLink>
          </div>
        </div>
      </Card>

      <div className="home-quick-actions">
        <Button variant="secondary" iconLeft={<Plus size={16} />} onClick={() => setHabitDialog(true)}>Add habit</Button>
        <Button variant="secondary" iconLeft={<Plus size={16} />} onClick={() => setTaskDialog(true)}>Add task</Button>
      </div>

      <div className="home-columns">
        <section className="home-col" aria-labelledby="home-habits-title">
          <SectionHeader
            id="home-habits-title"
            eyebrow="Today"
            title="Habits to keep"
            description="Only routines scheduled for today appear here."
            action={<ButtonLink to="/habits" variant="ghost" size="sm" iconRight={<ArrowRight size={15} />}>All habits</ButtonLink>}
          />
          {scheduledHabits.length ? (
            <div className="habit-grid">
              {scheduledHabits.slice(0, 4).map((habit) => (
                <HabitCard key={habit.id} habit={habit} onToggle={completeHabit} completions={completions} todayKey={todayKey} timeZone={profile?.timezone} onEdit={editHabit} onSkip={skipHabit} onNote={editHabitNote} />
              ))}
            </div>
          ) : (
            <Card padding="lg" className="home-empty">
              <h3>{habits.length ? 'A lighter day by design' : 'Start with one small promise'}</h3>
              <p>{habits.length ? 'None of your active habits are scheduled today.' : 'Choose a tiny action that fits the person you want to become.'}</p>
              <Button variant="soft" size="sm" onClick={() => setHabitDialog(true)}>Create your first habit</Button>
            </Card>
          )}
        </section>

        <div className="home-col home-col--side">
          <section className="home-col__block" aria-labelledby="home-tasks-title">
            <SectionHeader
              id="home-tasks-title"
              title="Today’s tasks"
              description={`${completedTasks} of ${totalTasks} complete. One-time tasks stay separate from your habits.`}
              action={<Button variant="ghost" size="sm" iconLeft={<Plus size={15} />} onClick={() => setTaskDialog(true)}>Add task</Button>}
            />
            {todayTasks.length ? (
              <div className="task-list">
                {todayTasks.map((task) => <TaskCard key={task.id} task={task} onToggle={completeTask} onEdit={editTask} onDelete={removeTask} onMove={(item, direction) => void moveTask(item.id, direction)} />)}
              </div>
            ) : (
              <Card padding="md" className="home-empty"><p>No one-time tasks planned for today.</p><Button variant="soft" size="sm" onClick={() => setTaskDialog(true)}>Add a task</Button></Card>
            )}
          </section>
          {(overdueTasks.length > 0 || upcomingTasks.length > 0) && (
            <section className="home-col__block" aria-labelledby="upcoming-tasks-title">
              <SectionHeader id="upcoming-tasks-title" title="Coming up" description="One-time tasks you can reschedule whenever plans change." />
              <div className="task-list">
                {[...overdueTasks, ...upcomingTasks].slice(0, 5).map((task) => <TaskCard key={task.id} task={task} onToggle={completeTask} onEdit={editTask} onDelete={removeTask} onMove={(item, direction) => void moveTask(item.id, direction)} />)}
              </div>
            </section>
          )}
        </div>
      </div>

      {allDone && (
        <DailyReflectionCard
          existing={reflections.find((reflection) => reflection.date === todayKey)}
          onSave={(draft) => saveReflection(draft, todayKey)}
        />
      )}

      {habitDialog && <HabitFormDialog key={editingHabit?.id ?? 'new'} open onClose={closeHabitDialog} onSave={saveHabit} todayKey={todayKey} habit={editingHabit} />}
      {taskDialog && <TaskFormDialog key={editingTask?.id ?? 'new'} open onClose={closeTaskDialog} onSave={saveTask} todayKey={todayKey} task={editingTask} />}
    </div>
  )
}
