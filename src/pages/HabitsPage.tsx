import { useState } from 'react'
import { ListChecks, Plus } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { FeatureNotice } from '../components/ui/FeatureNotice'
import { CompanionMoment } from '../components/companion/CompanionMoment'
import { HabitCard } from '../components/habits/HabitCard'
import { HABITS_MOMENT } from '../data/companion'
import { HABIT_CATEGORIES, type HabitCategoryFilter } from '../data/mock'
import { usePreviewData } from '../state/preview-data'

const ADD_HABIT_DETAILS = [
  'A name, a category, a time of day and a tiny two-minute version',
  'Cue-based reminders that follow your local time and your theme',
  'Everything saved to your own account — never sold, never shared',
] as const

function HomeShelfIllustration() {
  return (
    <svg viewBox="0 0 140 100" fill="none" xmlns="http://www.w3.org/2000/svg" focusable="false">
      <circle className="empty-art__halo" cx="70" cy="52" r="43" />
      <path className="empty-art__line" d="M44 80 V44 L70 25 L96 44 V80" />
      <path className="empty-art__line" d="M64 80 V60 Q64 55 69 55 H71 Q76 55 76 60 V80" />
      <rect className="empty-art__fill" x="52" y="49" width="10" height="10" rx="2.5" />
      <rect className="empty-art__fill" x="78" y="49" width="10" height="10" rx="2.5" />
      <path className="empty-art__stem" d="M108 80 V58" />
      <path className="empty-art__leaf" d="M108 66 C101 66 97 62 97 57 C103 57 107 60 108 66 Z" />
      <path className="empty-art__leaf" d="M108 61 C114 61 118 57 118 52 C112 52 108 55 108 61 Z" />
      <rect className="empty-art__ground" x="20" y="80" width="100" height="5" rx="2.5" />
    </svg>
  )
}

export function HabitsPage() {
  const { habits, toggleHabit } = usePreviewData()
  const [category, setCategory] = useState<HabitCategoryFilter>('All')
  const [noticeOpen, setNoticeOpen] = useState(false)

  const visibleHabits = category === 'All' ? habits : habits.filter((habit) => habit.category === category)
  const keptToday = habits.filter((habit) => habit.completed).length

  return (
    <div className="page habits-page">
      <header className="page-head page-head--split">
        <div className="page-head__text">
          <p className="eyebrow">Habits</p>
          <h1 className="page-title">Small promises, kept daily.</h1>
          <p className="page-head__sub">
            Six gentle habits across health, mind and craft. Tick one off to see your progress update on Home
            and here — this Phase 0 preview keeps changes in this tab only.
          </p>
        </div>
        <Button variant="primary" iconLeft={<Plus size={16} />} onClick={() => setNoticeOpen(true)}>
          New habit
        </Button>
      </header>

      <CompanionMoment
        className="habits-companion"
        mood={HABITS_MOMENT.mood}
        message={HABITS_MOMENT.message}
        detail={HABITS_MOMENT.detail}
        dismissLabel="Dismiss habit tip from Momo"
        expandLabel="How do I pair a habit?"
      />

      <div className="habits-toolbar">
        <div className="filter-chips" role="group" aria-label="Filter habits by category">
          {HABIT_CATEGORIES.map((item) => {
            const count =
              item === 'All' ? habits.length : habits.filter((habit) => habit.category === item).length
            return (
              <button
                key={item}
                type="button"
                className="filter-chip"
                aria-pressed={category === item}
                onClick={() => setCategory(item)}
              >
                <span>{item}</span>
                <span className="filter-chip__count tabular">{count}</span>
              </button>
            )
          })}
        </div>
        <p className="habits-count" role="status">
          {category === 'All'
            ? `Showing all ${habits.length} habits`
            : `Showing ${visibleHabits.length} of ${habits.length} in ${category}`}{' '}
          · <span className="tabular">{keptToday}</span> kept today
        </p>
      </div>

      {visibleHabits.length === 0 ? (
        <EmptyState
          illustration={<HomeShelfIllustration />}
          title="No home habits yet"
          description="Home habits are the tiny resets that make your space feel like yours — clearing the desk, watering the plants, making the bed. This shelf is ready when you are."
          action={
            <>
              <Button
                variant="secondary"
                size="sm"
                iconLeft={<Plus size={15} />}
                onClick={() => setNoticeOpen(true)}
              >
                Add a home habit
              </Button>
              <Button variant="ghost" size="sm" iconLeft={<ListChecks size={15} />} onClick={() => setCategory('All')}>
                Show all habits
              </Button>
            </>
          }
        />
      ) : (
        <div className="habit-grid habit-grid--full">
          {visibleHabits.map((habit) => (
            <HabitCard key={habit.id} habit={habit} onToggle={toggleHabit} />
          ))}
        </div>
      )}

      <FeatureNotice
        open={noticeOpen}
        onClose={() => setNoticeOpen(false)}
        title="Add a new habit"
        description="Habit creation arrives in Phase 1. For now, this preview shows the collection UI and lets you tick the sample habits already here."
        details={ADD_HABIT_DETAILS}
      />
    </div>
  )
}
