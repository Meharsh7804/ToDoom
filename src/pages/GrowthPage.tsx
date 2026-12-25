import { useMemo, useState } from 'react'
import { ArrowRight, BarChart3, CheckCircle2, Flame, Minus, TrendingDown, TrendingUp } from 'lucide-react'
import { Badge } from '../components/ui/Badge'
import { ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { SectionHeader } from '../components/ui/SectionHeader'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { StatCard } from '../components/ui/StatCard'
import { CompanionMoment } from '../components/companion/CompanionMoment'
import { usePreviewData } from '../state/preview-data'
import { addCalendarDays, calculateStreak, isHabitScheduledOn } from '../domain/habits/scheduling'
import type { Habit } from '../domain/habits/types'

type ConsistencyRange = 'recent' | 'previous'

interface DayProgress {
  dateKey: string
  short: string
  long: string
  kept: number
  planned: number
  percent: number
}

function percent(kept: number, planned: number) {
  return planned ? Math.round((kept / planned) * 100) : 0
}

function progressForDates(
  dates: string[],
  habits: Habit[],
  completions: ReturnType<typeof usePreviewData>['completions'],
  timeZone?: string,
): DayProgress[] {
  return dates.map((dateKey) => {
    const scheduled = habits.filter((habit) => isHabitScheduledOn(habit, dateKey, timeZone))
    const kept = scheduled.filter((habit) =>
      completions.some((record) =>
        record.habitId === habit.id &&
        record.scheduledDate === dateKey &&
        (record.status === 'completed' || record.status === 'partial'),
      ),
    ).length
    const date = new Date(`${dateKey}T12:00:00Z`)
    return {
      dateKey,
      short: new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' }).format(date),
      long: new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date),
      kept,
      planned: scheduled.length,
      percent: percent(kept, scheduled.length),
    }
  })
}

export function GrowthPage() {
  const { habits, completions, todayKey, profile, ready } = usePreviewData()
  const [range, setRange] = useState<ConsistencyRange>('recent')
  const previousDates = useMemo(() => Array.from({ length: 7 }, (_, index) => addCalendarDays(todayKey, index - 13)), [todayKey])
  const recentDates = useMemo(() => Array.from({ length: 7 }, (_, index) => addCalendarDays(todayKey, index - 6)), [todayKey])
  const recent = useMemo(() => progressForDates(recentDates, habits, completions, profile?.timezone), [recentDates, habits, completions, profile?.timezone])
  const previous = useMemo(() => progressForDates(previousDates, habits, completions, profile?.timezone), [previousDates, habits, completions, profile?.timezone])
  const currentValues = range === 'recent' ? recent : previous
  const currentPlanned = currentValues.reduce((sum, day) => sum + day.planned, 0)
  const currentKept = currentValues.reduce((sum, day) => sum + day.kept, 0)
  const previousPlanned = previous.reduce((sum, day) => sum + day.planned, 0)
  const previousKept = previous.reduce((sum, day) => sum + day.kept, 0)
  const recentRate = percent(recent.reduce((sum, day) => sum + day.kept, 0), recent.reduce((sum, day) => sum + day.planned, 0))
  const previousRate = percent(previousKept, previousPlanned)
  const delta = recentRate - previousRate
  const deltaBadge = delta > 0
    ? { tone: 'success' as const, icon: <TrendingUp size={12} />, label: `+${delta} pts vs previous week` }
    : delta < 0
      ? { tone: 'warning' as const, icon: <TrendingDown size={12} />, label: `${delta} pts vs previous week` }
      : { tone: 'neutral' as const, icon: <Minus size={12} />, label: 'Level with previous week' }
  const labels = currentValues
  const chartAria = `${range === 'recent' ? 'Last 7 days' : 'Previous 7 days'}: ${labels.map((day) => `${day.long}, ${day.kept} of ${day.planned} scheduled habits`).join('; ')}`
  const activeHabits = habits.filter((habit) => habit.status === 'active')
  const bestStreak = Math.max(0, ...activeHabits.map((habit) => calculateStreak(habit, completions, todayKey, profile?.timezone)))
  const thirtyDayDates = Array.from({ length: 30 }, (_, index) => addCalendarDays(todayKey, index - 29))
  const categoryStats = new Map<string, { planned: number; kept: number }>()
  for (const dateKey of thirtyDayDates) {
    for (const habit of habits) {
      if (!isHabitScheduledOn(habit, dateKey, profile?.timezone)) continue
      const stats = categoryStats.get(habit.category) ?? { planned: 0, kept: 0 }
      stats.planned += 1
      if (completions.some((item) => item.habitId === habit.id && item.scheduledDate === dateKey && item.status !== 'skipped')) stats.kept += 1
      categoryStats.set(habit.category, stats)
    }
  }
  const strongestArea = [...categoryStats.entries()].filter(([, stats]) => stats.planned > 0 && stats.kept > 0).sort((a, b) => b[1].kept / b[1].planned - a[1].kept / a[1].planned)[0]
  const loggedCount = completions.filter((item) => item.scheduledDate >= addCalendarDays(todayKey, -29) && item.scheduledDate <= todayKey && item.status !== 'skipped').length
  const rangeLabel = range === 'recent' ? 'last 7 days' : 'previous 7 days'
  const overallRate = percent(currentKept, currentPlanned)

  if (!ready) return <div className="page"><Card padding="lg"><p role="status">Loading your progress…</p></Card></div>

  return (
    <div className="page growth-page">
      <header className="page-head">
        <p className="eyebrow">Growth</p>
        <h1 className="page-title">Notice the steps you’ve taken.</h1>
        <p className="page-head__sub">Progress is calculated from habits you scheduled and records you saved on this device. Quiet days are not treated as failure.</p>
      </header>

      <div className="growth-stats">
        <StatCard
          label="Consistency"
          tone="primary"
          icon={<TrendingUp size={15} />}
          value={<>{recentRate}<span className="stat-unit">%</span></>}
          trend={deltaBadge}
          hint={`Last 7 days · ${recent.reduce((sum, day) => sum + day.kept, 0)} of ${recent.reduce((sum, day) => sum + day.planned, 0)} scheduled habits kept`}
        />
        <StatCard
          label="Current streak"
          icon={<Flame size={15} />}
          value={<>{bestStreak}<span className="stat-unit"> days</span></>}
          hint="Longest active habit streak"
        />
        <StatCard
          label="Habit records"
          tone="accent"
          icon={<CheckCircle2 size={15} />}
          value={<>{loggedCount}<span className="stat-unit"> saved</span></>}
          hint="Completed or partial records in 30 days"
        />
      </div>

      <div className="growth-grid">
        <Card radius="lg" padding="lg" className="growth-chart">
          <div className="growth-chart__head">
            <div className="growth-chart__title"><p className="eyebrow">Your recent rhythm</p><h2 className="section-title">Scheduled habits kept</h2></div>
            <SegmentedControl
              ariaLabel="Choose a week to review"
              value={range}
              onChange={(value) => setRange(value as ConsistencyRange)}
              options={[{ value: 'recent', label: 'Last 7 days' }, { value: 'previous', label: 'Previous 7 days' }]}
            />
          </div>
          <div className="growth-chart__summary">
            <span className="growth-chart__avg tabular">{overallRate}%</span>
            <span className="growth-chart__avg-label">of scheduled habits · {rangeLabel}</span>
            {range === 'recent' && <Badge tone={deltaBadge.tone} icon={deltaBadge.icon} size="sm">{deltaBadge.label}</Badge>}
          </div>
          <div className="growth-chart__plot" role="img" aria-label={chartAria}>
            {currentValues.map((day) => (
              <div key={day.dateKey} className="growth-bar" data-highlight={day.dateKey === todayKey ? 'true' : 'false'} title={`${day.long}: ${day.kept} of ${day.planned}`}>
                <span className="growth-bar__value tabular">{day.planned ? `${day.percent}%` : '—'}</span>
                <span className="growth-bar__track"><span className="growth-bar__fill" style={{ height: `${day.percent}%` }} /></span>
                <span className="growth-bar__day">{day.short}</span>
              </div>
            ))}
          </div>
          <p className="growth-chart__note">{currentKept} of {currentPlanned} planned habit actions kept. Days with no scheduled habits are excluded.</p>
        </Card>
        <aside className="growth-side" aria-label="Calendar">
          <Card radius="lg" padding="lg" className="milestone-card">
            <div className="milestone-card__head"><span className="milestone-card__icon tile-tone tile-tone--primary"><BarChart3 size={19} /></span><div className="milestone-card__heading"><p className="eyebrow">Your history</p><h2 className="milestone-card__title">Small steps add up</h2></div></div>
            <p className="milestone-card__desc">Open your calendar to see which habits were scheduled, completed, skipped or left for another day.</p>
            <div className="milestone-card__action"><ButtonLink to="/calendar" variant="soft" size="sm" iconRight={<ArrowRight size={15} />}>Open calendar</ButtonLink></div>
          </Card>
        </aside>
      </div>

      <section className="section-stack" aria-labelledby="growth-insights-title">
        <SectionHeader id="growth-insights-title" eyebrow="Patterns · last 30 days" title="What your records show" description="These observations come only from saved activity. Add routines or history before drawing conclusions." />
        <CompanionMoment
          className="growth-companion"
          mood={loggedCount ? 'happy' : 'thinking'}
          message={loggedCount ? `${loggedCount} small actions have a place in your history.` : 'Your progress page is ready when you are.'}
          detail="There is no score to chase here."
          dismissLabel="Dismiss growth note from Momo"
          expandLabel="How is this calculated?"
        />
        <div className="insights-grid">
          <Card as="article" padding="md" className="insight-card">
            <div className="insight-card__top"><span className="insight-card__icon tile-tone tile-tone--success"><CheckCircle2 size={17} /></span><p className="eyebrow">Steady area</p></div>
            <h3 className="insight-card__value">{strongestArea?.[0] ?? 'Not enough history yet'}</h3>
            <p className="insight-card__detail">{strongestArea ? `${percent(strongestArea[1].kept, strongestArea[1].planned)}% of scheduled actions kept · ${strongestArea[1].kept}/${strongestArea[1].planned} in 30 days.` : 'Log a few scheduled habit actions and this space will reflect your own patterns.'}</p>
          </Card>
          <Card as="article" padding="md" className="insight-card">
            <div className="insight-card__top"><span className="insight-card__icon tile-tone tile-tone--info"><Flame size={17} /></span><p className="eyebrow">A small reminder</p></div>
            <h3 className="insight-card__value">{activeHabits.length ? `${activeHabits.length} active ${activeHabits.length === 1 ? 'habit' : 'habits'}` : 'Start with one'}</h3>
            <p className="insight-card__detail">A paused habit does not add missed days. Schedules should fit the life you have now.</p>
          </Card>
        </div>
      </section>
    </div>
  )
}
