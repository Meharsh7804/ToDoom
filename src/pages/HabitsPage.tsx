import { useMemo, useState } from 'react'
import { Archive, BookOpen, Clock3, Plus, Search } from 'lucide-react'
import { Button, ButtonLink } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Card } from '../components/ui/Card'
import { HabitCard } from '../components/habits/HabitCard'
import { HabitFormDialog } from '../components/habits/HabitFormDialog'
import { HABIT_LIBRARY, type HabitRecommendation } from '../data/habit-library'
import { HABIT_CATEGORIES, type Habit, type HabitCategory } from '../domain/habits/types'
import { HABIT_CATEGORY_TONES } from '../domain/habits/category-visuals'
import { addCalendarDays } from '../domain/habits/scheduling'
import { getHabitCompletionAction } from '../domain/habits/progress'
import { usePreviewData } from '../state/preview-data'
import { CompanionMoment } from '../components/companion/CompanionMoment'
import { TutorialCallout } from '../components/companion/TutorialCallout'
import { HabitNoteSheet, HabitProgressSheet } from '../components/habits/HabitSheets'
import { ConfirmSheet } from '../components/ui/ConfirmSheet'
import { useMediaQuery } from '../hooks/useMediaQuery'

type HabitFilter = 'Active' | 'Paused' | 'Archived'

interface LibraryHabitCardProps {
  item: HabitRecommendation
  onCustomize: (item: HabitRecommendation) => void
}

/** Curated habit library card: icon tile, category badge, compact details and an explicit customize action. */
function LibraryHabitCard({ item, onCustomize }: LibraryHabitCardProps) {
  const Icon = item.icon
  const tone = HABIT_CATEGORY_TONES[item.category]
  return (
    <article className="library-card card">
      <div className="library-card__head">
        <span className={`library-card__icon tile-tone tile-tone--${tone}`} aria-hidden="true">
          <Icon size={20} strokeWidth={2} />
        </span>
        <div className="library-card__text">
          <h3 className="library-card__title">{item.name}</h3>
          <Badge tone={tone} size="sm">{item.category}</Badge>
        </div>
      </div>
      <p className="library-card__desc">{item.description}</p>
      <dl className="library-card__details">
        <div><dt>Start with</dt><dd>{item.minimumAction}</dd></div>
        <div><dt>When</dt><dd>{item.trigger}</dd></div>
        <div><dt>Why it may help</dt><dd>{item.reason}</dd></div>
      </dl>
      <div className="library-card__foot">
        <span className="library-card__meta-item">
          <Clock3 size={12} aria-hidden="true" />
          ~{item.expectedDuration} min
        </span>
        <Button variant="secondary" size="sm" onClick={() => onCustomize(item)}>Customize & add</Button>
      </div>
    </article>
  )
}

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
  const [progressHabit, setProgressHabit] = useState<Habit | undefined>()
  const [noteHabit, setNoteHabit] = useState<Habit | undefined>()
  const [archivingHabit, setArchivingHabit] = useState<Habit | undefined>()
  const [showAllLibrary, setShowAllLibrary] = useState(false)
  const isMobile = useMediaQuery('(max-width: 767px)')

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
  const archive = (habit: Habit) => setArchivingHabit(habit)
  const confirmArchive = async () => {
    if (!archivingHabit) return
    try { await archiveHabit(archivingHabit.id) } catch (cause) {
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
      setProgressHabit(habit)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update this habit.')
    }
  }
  const saveProgress = async (habit: Habit, value: number) => {
    setProgressHabit(undefined)
    if (!Number.isFinite(value) || value < 0) {
      setError('Progress must be a non-negative number.')
      return
    }
    try {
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
  const editNote = (habit: Habit) => setNoteHabit(habit)
  const saveNote = async (habit: Habit, note: string) => {
    setNoteHabit(undefined)
    const record = completions.find((item) => item.habitId === habit.id && item.scheduledDate === todayKey)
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
  const visibleSuggestions = isMobile && !showAllLibrary ? suggestions.slice(0, 3) : suggestions

  return (
    <div className="page habits-page">
      <header className="page-head page-head--split">
        <div className="page-head__text">
          <p className="eyebrow">Habit studio</p>
          <h1 className="page-title" data-tutorial-target="habits-intro">Small promises, kept your way.</h1>
          <p className="page-head__sub m-hide">A clear cue and an easy first step.</p>
        </div>
        <Button data-tutorial-target="habit-create" variant="primary" iconLeft={<Plus size={16} />} onClick={() => openCreate()}>New habit</Button>
      </header>
      <CompanionMoment mood="curious" message="A small first step, tied to a cue." detail="Your minimum action is a fallback, not a lower standard." companionSize="sm" eventTypes={['HABIT_CREATED', 'HABIT_COMPLETED', 'HABIT_UNDONE', 'HABIT_MISSED', 'HABIT_RESUMED', 'HABIT_STREAK_MILESTONE', 'HABIT_TARGET_CHANGED']} />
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
          <div className="habit-grid">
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
          <span className="habits-section-title__icon tile-tone tile-tone--info" aria-hidden="true"><BookOpen size={18} /></span>
        </div>
        <div className="library-grid">
          {visibleSuggestions.map((item) => (
            <LibraryHabitCard key={item.name} item={item} onCustomize={openCreate} />
          ))}
        </div>
        {isMobile && suggestions.length > 3 && (
          <Button variant="secondary" size="sm" className="library-more-btn" onClick={() => setShowAllLibrary((value) => !value)}>
            {showAllLibrary ? 'Show fewer ideas' : `Show ${suggestions.length - 3} more ideas`}
          </Button>
        )}
      </section>

      {progressHabit && (
        <HabitProgressSheet
          habit={progressHabit}
          currentValue={completions.find((item) => item.habitId === progressHabit.id && item.scheduledDate === todayKey)?.actualValue}
          onClose={() => setProgressHabit(undefined)}
          onSave={(value) => void saveProgress(progressHabit, value)}
        />
      )}
      {noteHabit && (
        <HabitNoteSheet
          habit={noteHabit}
          initialNote={completions.find((item) => item.habitId === noteHabit.id && item.scheduledDate === todayKey)?.notes ?? ''}
          onClose={() => setNoteHabit(undefined)}
          onSave={(note) => void saveNote(noteHabit, note)}
        />
      )}
      <ConfirmSheet
        open={Boolean(archivingHabit)}
        title="Archive this habit?"
        message={archivingHabit ? `“${archivingHabit.name}” will leave your active list. Its history stays saved.` : ''}
        confirmLabel="Archive"
        onClose={() => setArchivingHabit(undefined)}
        onConfirm={() => void confirmArchive()}
      />
      {dialogOpen && <HabitFormDialog key={editing?.id ?? recommendation?.name ?? 'new'} open onClose={closeDialog} onSave={saveHabit} todayKey={todayKey} habit={editing} recommendation={recommendation} />}
    </div>
  )
}
