import { ArrowRight, CalendarDays, Flame, ListChecks } from 'lucide-react'
import { Badge } from '../components/ui/Badge'
import { ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { MilestoneCard } from '../components/ui/MilestoneCard'
import { ProgressRing } from '../components/ui/ProgressRing'
import { SectionHeader } from '../components/ui/SectionHeader'
import { CompanionMoment } from '../components/companion/CompanionMoment'
import { HabitCard } from '../components/habits/HabitCard'
import { TaskCard } from '../components/habits/TaskCard'
import { HOME_MOMENT } from '../data/companion'
import { GROWTH_STATS, USER } from '../data/mock'
import { useNow } from '../hooks/useNow'
import { usePreviewData } from '../state/preview-data'
import { formatToday, getGreeting } from '../theme/theme'

/** How many habits to preview on Home; the full list lives on /habits. */
const HOME_HABIT_PREVIEW = 4

export function HomePage() {
  const now = useNow()
  const {
    habits,
    tasks,
    completedHabits,
    totalHabits,
    completedTasks,
    totalTasks,
    toggleHabit,
    toggleTask,
  } = usePreviewData()

  const greeting = getGreeting(now)
  const heroTitle =
    greeting === 'Hello, night owl' ? `Still glowing, ${USER.firstName}?` : `${greeting}, ${USER.firstName}`

  const safeTotal = Math.max(totalHabits, 1)
  const percent = Math.round((completedHabits / safeTotal) * 100)
  const remaining = Math.max(totalHabits - completedHabits, 0)

  const statusCopy =
    remaining === 0
      ? 'Every habit kept today. Let that land before you ask anything more of yourself.'
      : completedHabits === 0
        ? 'A fresh page. Pick the smallest one and let it be enough.'
        : completedHabits * 2 >= totalHabits
          ? `${remaining} to go — you’re past halfway. Keep the pace gentle.`
          : `${remaining} to go. A steady start; the rest can wait its turn.`

  const previewHabits = habits.slice(0, HOME_HABIT_PREVIEW)

  return (
    <div className="page home-page">
      <header className="home-greeting">
        <div className="home-greeting__text">
          <p className="eyebrow">{formatToday(now)}</p>
          <h1 className="hero-title">{heroTitle}</h1>
          <p className="home-greeting__sub">
            Become someone you’re proud of — one small, steady step at a time.
          </p>
        </div>
        <div className="home-greeting__companion">
          <CompanionMoment
            mood={HOME_MOMENT.mood}
            message={HOME_MOMENT.message}
            detail={HOME_MOMENT.detail}
            dismissLabel="Dismiss greeting from Momo"
          />
        </div>
      </header>

      <Card variant="primary" radius="lg" padding="lg" className="home-overview">
        <ProgressRing
          value={completedHabits}
          max={safeTotal}
          size={108}
          stroke={10}
          label={`${completedHabits} of ${totalHabits} habits kept today`}
        >
          <span className="home-overview__ring-value tabular">{percent}%</span>
          <span className="home-overview__ring-label tabular">
            {completedHabits} of {totalHabits}
          </span>
        </ProgressRing>

        <div className="home-overview__body">
          <p className="eyebrow">Today’s rhythm</p>
          <h2 className="section-title">
            <span className="tabular">{completedHabits}</span> of {totalHabits} habits kept
          </h2>
          <p className="home-overview__note" aria-live="polite">
            {statusCopy}
          </p>
          <div className="home-overview__meta">
            <Badge tone="warning" icon={<Flame size={12} />}>
              <span className="tabular">{GROWTH_STATS.streak}-day streak</span>
            </Badge>
            <Badge tone="neutral" icon={<ListChecks size={12} />}>
              <span className="tabular">
                {completedTasks}/{totalTasks}
              </span>{' '}
              focus tasks
            </Badge>
            <Badge tone="info" icon={<CalendarDays size={12} />}>
              Day <span className="tabular">{USER.daysIn}</span>
            </Badge>
          </div>
          <div className="home-overview__actions">
            <ButtonLink to="/habits" variant="primary" size="md" iconRight={<ArrowRight size={16} />}>
              Open habits
            </ButtonLink>
          </div>
        </div>
      </Card>

      <div className="home-columns">
        <section className="home-col" aria-labelledby="home-habits-title">
          <SectionHeader
            id="home-habits-title"
            eyebrow="Today"
            title="Habits to keep"
            description="A light preview of today’s small promises. Tick one here and your progress follows you across ToDoom."
            action={
              <ButtonLink to="/habits" variant="ghost" size="sm" iconRight={<ArrowRight size={15} />}>
                All {totalHabits} habits
              </ButtonLink>
            }
          />
          <div className="habit-grid">
            {previewHabits.map((habit) => (
              <HabitCard key={habit.id} habit={habit} onToggle={toggleHabit} />
            ))}
          </div>
        </section>

        <div className="home-col home-col--side">
          <section className="home-col__block" aria-labelledby="home-tasks-title">
            <SectionHeader
              id="home-tasks-title"
              title="Focus tasks"
              description={`Small must-dos, kept deliberately short. ${completedTasks} of ${totalTasks} done.`}
            />
            <div className="task-list">
              {tasks.map((task) => (
                <TaskCard key={task.id} task={task} onToggle={toggleTask} />
              ))}
            </div>
          </section>

          <aside className="home-col__block" aria-label="Next milestone">
            <MilestoneCard
              action={
                <ButtonLink to="/growth" variant="soft" size="sm" iconRight={<ArrowRight size={15} />}>
                  See your growth
                </ButtonLink>
              }
            />
          </aside>
        </div>
      </div>
    </div>
  )
}
