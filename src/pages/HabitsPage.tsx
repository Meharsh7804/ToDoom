import { useMemo, useState } from 'react'
import { Archive, BookOpen, Plus, Search } from 'lucide-react'
import { Button, ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { HabitCard } from '../components/habits/HabitCard'
import { HabitFormDialog } from '../components/habits/HabitFormDialog'
import { HABIT_LIBRARY, type HabitRecommendation } from '../data/habit-library'
import { HABIT_CATEGORIES, type Habit, type HabitCategory } from '../domain/habits/types'
import { addCalendarDays } from '../domain/habits/scheduling'
import { getHabitCompletionAction } from '../domain/habits/progress'
import { usePreviewData } from '../state/preview-data'
import { CompanionMoment } from '../components/companion/CompanionMoment'
import { TutorialCallout } from '../components/companion/TutorialCallout'

type HabitFilter = 'Active' | 'Paused' | 'Archived'

export function HabitsPage() {
  const {
    habits, completions, todayKey, profile, toggleHabit, recordHabit, undoHabit, saveHabit, archiveHabit,
    setError,
  } = usePreviewData()
  const [category, setCategory] = useState<'All' | HabitCategory>('All')
  const [status, setStatus] = useState<HabitFilter>('Active')
  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Habit | undefined>()
  const [recommendation, setRecommendation] = useState<HabitRecommendation | undefined>()

  const visibleHabits = useMemo(
    () => habits.filter((habit) =>
      habit.status === status.toLowerCase() &&
      (category === 'All' || habit.category === category) &&
      habit.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
    ),
    [habits, status, category, search],
  )

  const openCreate = (item?: HabitRecommendation) => {
    setEditing(undefined)
    setRecommendation(item)
    setDialogOpen(true)
  }
  const closeDialog = () => {
    setDialogOpen(false)
    setEditing(undefined)
    setRecommendation(undefined)
  }
  const edit = (habit: Habit) => {
    setEditing(habit)
    setRecommendation(undefined)
    setDialogOpen(true)
  }
  const toggleStatus = async (habit: Habit) => {
    const resume = habit.status === 'paused'
    const pausedPeriods = [...habit.pausedPeriods]
    if (resume) {
      const openIndex = pausedPeriods.findLastIndex((period) => !period.endDate)
      if (openIndex >= 0) {
        if (pausedPeriods[openIndex].startDate === todayKey) pausedPeriods.splice(openIndex, 1)
        else pausedPeriods[openIndex].endDate = addCalendarDays(todayKey, -1)
      }
    } else {
      pausedPeriods.push({ startDate: todayKey })
    }
    try {
      await saveHabit({ ...habit, status: resume ? 'active' : 'paused', pausedPeriods }, habit.id)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update this habit.')
    }
  }
  const archive = async (habit: Habit) => {
    if (!window.confirm(`Archive “${habit.name}”? Its history will be kept.`)) return
    try { await archiveHabit(habit.id) } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not archive this habit.')
    }
  }
  const complete = async (habit: Habit) => {
    try {
      const current = completions.find((item) => item.habitId === habit.id && item.scheduledDate === todayKey)
      if (getHabitCompletionAction(current?.status) === 'undo') {
        await toggleHabit(habit.id)
        return
      }
      if (habit.trackingType === 'binary') {
        await recordHabit(habit.id, 'completed')
        return
      }
      const rawValue = window.prompt(
        `${habit.name}: enter progress (${habit.unit || (habit.trackingType === 'duration' ? 'minutes' : 'units')}). Target ${habit.targetValue ?? 1}.`,
        String(current?.actualValue ?? habit.targetValue ?? 1),
      )
      if (rawValue === null) return
      const value = Number(rawValue)
      if (!Number.isFinite(value) || value < 0) {
        setError('Progress must be a non-negative number.')
        return
      }
      await recordHabit(habit.id, value >= (habit.targetValue ?? 1) ? 'completed' : 'partial', value)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update this habit.')
    }
  }
  const skip = async (habit: Habit) => {
    try {
      const record = completions.find((item) => item.habitId === habit.id && item.scheduledDate === todayKey)
      if (record?.status === 'skipped') await undoHabit(habit.id)
      else await recordHabit(habit.id, 'skipped')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not skip this habit.')
    }
  }
  const editNote = async (habit: Habit) => {
    const record = completions.find((item) => item.habitId === habit.id && item.scheduledDate === todayKey)
    const note = window.prompt('Add a note to today’s record (optional):', record?.notes ?? '')
    if (note === null) return
    try { await recordHabit(habit.id, record?.status ?? 'completed', record?.actualValue, note) } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the note.')
    }
  }

  const alreadyAdded = new Set(habits.map((habit) => habit.name.toLocaleLowerCase()))
  const suggestions = HABIT_LIBRARY.filter((item) =>
    !alreadyAdded.has(item.name.toLocaleLowerCase()) &&
    (category === 'All' || item.category === category) &&
    item.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  )

  return (
    <div className="page habits-page">
      <header className="page-head page-head--split">
        <div className="page-head__text">
          <p className="eyebrow">Habit studio</p>
          <h1 className="page-title" data-tutorial-target="habits-intro">Small promises, kept your way.</h1>
          <p className="page-head__sub">Design a clear cue, choose an easy first step, and connect each habit to something that matters to you.</p>
        </div>
        <Button data-tutorial-target="habit-create" variant="primary" iconLeft={<Plus size={16} />} onClick={() => openCreate()}>New habit</Button>
      </header>
      <CompanionMoment mood="curious" message="A useful routine starts with a cue and a first step small enough to repeat." detail="Your minimum action is a supportive fallback, not a lower standard." companionSize="sm" eventTypes={['HABIT_CREATED', 'HABIT_COMPLETED', 'HABIT_UNDONE', 'HABIT_MISSED', 'HABIT_RESUMED', 'HABIT_STREAK_MILESTONE', 'HABIT_TARGET_CHANGED']} />
      <TutorialCallout tutorialId="habit-basics" />

      <div className="habits-toolbar">
        <label className="habit-search">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">Search habits and recommendations</span>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search habits" />
        </label>
        <div className="filter-chips" role="group" aria-label="Filter habits by category">
          <button type="button" className="filter-chip" aria-pressed={category === 'All'} onClick={() => setCategory('All')}>All areas</button>
          {HABIT_CATEGORIES.map((item) => (
            <button key={item} type="button" className="filter-chip" aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>
          ))}
        </div>
        <div className="filter-chips" role="group" aria-label="Filter habits by status">
          {(['Active', 'Paused', 'Archived'] as const).map((item) => (
            <button key={item} type="button" className="filter-chip" aria-pressed={status === item} onClick={() => setStatus(item)}>{item}</button>
          ))}
        </div>
      </div>

      <section className="section-stack" aria-labelledby="habit-list-title">
        <div className="habits-section-title">
          <div><p className="eyebrow">{status}</p><h2 id="habit-list-title" className="section-title">{visibleHabits.length ? `${visibleHabits.length} ${visibleHabits.length === 1 ? 'habit' : 'habits'}` : 'A little room to grow'}</h2></div>
          <ButtonLink to="/calendar" variant="ghost" size="sm">View calendar</ButtonLink>
        </div>
        {visibleHabits.length ? (
          <div className="habit-grid habit-grid--full">
            {visibleHabits.map((habit) => (
              <HabitCard
                key={habit.id}
                habit={habit}
                onToggle={() => complete(habit)}
                completions={completions}
                todayKey={todayKey}
                timeZone={profile?.timezone}
                onEdit={edit}
                onStatusChange={toggleStatus}
                onArchive={status === 'Archived' ? undefined : archive}
                onSkip={skip}
                onNote={editNote}
              />
            ))}
          </div>
        ) : (
          <Card padding="lg" className="home-empty">
            <Archive size={24} aria-hidden="true" />
            <h3>{status === 'Archived' ? 'No archived habits' : status === 'Paused' ? 'No paused habits' : 'Your habit space is ready'}</h3>
            <p>{status === 'Active' ? 'Start with one tiny action you can repeat. You can change the schedule and details at any time.' : 'Habits in this section will appear here, and their past records remain saved.'}</p>
            {status === 'Active' && <Button variant="soft" size="sm" onClick={() => openCreate()}>Create a habit</Button>}
          </Card>
        )}
      </section>

      <section className="section-stack" aria-labelledby="library-title">
        <div className="habits-section-title">
          <div><p className="eyebrow">Thoughtful starting points</p><h2 id="library-title" className="section-title">Habit library</h2></div>
          <BookOpen size={20} aria-hidden="true" />
        </div>
        <div className="library-grid">
          {suggestions.map((item) => (
            <article className="library-card card" key={item.name}>
              <div className="library-card__body">
                <div className="library-card__heading"><h3>{item.name}</h3><span className="badge badge--neutral badge--sm">{item.category}</span></div>
                <p>{item.description}</p>
                <dl>
                  <div><dt>Start with</dt><dd>{item.minimumAction}</dd></div>
                  <div><dt>When</dt><dd>{item.trigger}</dd></div>
                  <div><dt>Why it may help</dt><dd>{item.reason}</dd></div>
                </dl>
              </div>
              <Button variant="secondary" size="sm" onClick={() => openCreate(item)}>Customize & add</Button>
            </article>
          ))}
        </div>
      </section>

      {dialogOpen && <HabitFormDialog key={editing?.id ?? recommendation?.name ?? 'new'} open onClose={closeDialog} onSave={saveHabit} todayKey={todayKey} habit={editing} recommendation={recommendation} />}
    </div>
  )
}
