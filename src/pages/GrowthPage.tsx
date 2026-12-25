import { useMemo, useState } from 'react'
import { ArrowRight, Award, CheckCircle2, Flame, TrendingDown, TrendingUp } from 'lucide-react'
import { ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { SectionHeader } from '../components/ui/SectionHeader'
import { StatCard } from '../components/ui/StatCard'
import { addCalendarDays, calculateStreak, isHabitScheduledOn, localDateKey } from '../domain/habits/scheduling'
import {
  calculateBestStreak,
  calculateHabitAdherence,
  calculateTaskProgress,
  detectMilestones,
  enumerateDateKeys,
  generateGrowthInsights,
  getDateRange,
  LIFE_AREAS,
  lifeAreaForCategory,
  summarizeLifeAreas,
  type AnalyticsRange,
  type DateRange,
} from '../domain/analytics/analytics'
import type { Habit } from '../domain/habits/types'
import { usePreviewData } from '../state/preview-data'
import { CompanionMoment } from '../components/companion/CompanionMoment'
import { TutorialCallout } from '../components/companion/TutorialCallout'

const RANGE_OPTIONS: { value: AnalyticsRange; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'this-week', label: 'This week' },
  { value: 'last-7', label: 'Last 7 days' },
  { value: 'this-month', label: 'This month' },
  { value: 'last-30', label: 'Last 30 days' },
  { value: 'last-90', label: 'Last 90 days' },
  { value: 'custom', label: 'Custom' },
]

function percent(value: number, total: number) {
  return total ? Math.round(value / total * 100) : 0
}

function localDateLabel(date: string, options: Intl.DateTimeFormatOptions, timeZone?: string) {
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone }).format(new Date(`${date}T12:00:00Z`))
}

function ConsistencyChart({ days }: { days: { date: string; kept: number; planned: number }[] }) {
  const plotted = days.filter((day) => day.planned > 0)
  const points = plotted.map((day, index) => ({
    ...day,
    rate: percent(day.kept, day.planned),
    x: plotted.length < 2 ? 350 : 24 + index * 652 / (plotted.length - 1),
  }))
  const line = points.map((point) => `${point.x},${210 - point.rate * 1.7}`).join(' ')
  const label = points.length
    ? points.map((point) => `${point.date}: ${point.kept} of ${point.planned}, ${point.rate}%`).join('; ')
    : 'No scheduled habit occurrences in this period.'

  return (
    <div className="analytics-line-chart">
      {points.length ? (
        <svg viewBox="0 0 700 240" role="img" aria-label={`Habit consistency trend. ${label}`}>
          <line x1="24" y1="210" x2="676" y2="210" className="analytics-chart__axis" />
          <line x1="24" y1="125" x2="676" y2="125" className="analytics-chart__grid" />
          <line x1="24" y1="40" x2="676" y2="40" className="analytics-chart__grid" />
          <text x="2" y="214" className="analytics-chart__label">0%</text>
          <text x="2" y="129" className="analytics-chart__label">50%</text>
          <text x="2" y="44" className="analytics-chart__label">100%</text>
          {points.length > 1 && <polyline points={line} className="analytics-chart__line" />}
          {points.map((point) => (
            <circle key={point.date} cx={point.x} cy={210 - point.rate * 1.7} r="5" className="analytics-chart__point">
              <title>{`${point.date}: ${point.kept}/${point.planned} · ${point.rate}%`}</title>
            </circle>
          ))}
          {points.length > 0 && <>
            <text x="24" y="235" className="analytics-chart__label">{points[0].date}</text>
            <text x="676" y="235" textAnchor="end" className="analytics-chart__label">{points[points.length - 1].date}</text>
          </>}
        </svg>
      ) : <p className="analytics-empty">No habits were scheduled in this period, so there is no trend to chart.</p>}
    </div>
  )
}

function HabitPerformance({
  habit,
  stat,
  streak,
  bestStreak,
  completions,
  range,
  timeZone,
}: {
  habit: Habit
  stat: ReturnType<typeof calculateHabitAdherence>[number]
  streak: number
  bestStreak: number
  completions: ReturnType<typeof usePreviewData>['completions']
  range: DateRange
  timeZone?: string
}) {
  const records = completions
    .filter((item) => item.habitId === habit.id && item.scheduledDate >= range.start && item.scheduledDate <= range.end)
    .sort((left, right) => left.scheduledDate.localeCompare(right.scheduledDate))
  const numeric = records.filter((item) => item.actualValue !== undefined)
  const valuesLabel = numeric.length
    ? numeric.map((item) => `${item.scheduledDate}: ${item.actualValue} ${item.unit ?? habit.unit ?? ''}`).join('; ')
    : 'No numeric or duration values were recorded for this habit in the selected period.'
  const maxValue = Math.max(1, ...numeric.map((item) => item.actualValue ?? 0))

  return (
    <Card radius="lg" padding="lg" className="analytics-habit-detail">
      <div className="analytics-habit-detail__head">
        <div>
          <p className="eyebrow">Individual habit analytics · {habit.category}</p>
          <h3 className="section-title">{habit.name}</h3>
          <p className="page-footnote">Created {localDateLabel(localDateKey(new Date(habit.createdAt), timeZone), { dateStyle: 'medium' }, timeZone)} · {habit.status}</p>
        </div>
        <span className="analytics-habit-detail__adherence">{stat.adherence}%<small>adherence</small></span>
      </div>
      <div className="analytics-habit-detail__stats">
        <span><strong>{stat.completed}</strong> completed</span>
        <span><strong>{stat.partial}</strong> partial</span>
        <span><strong>{stat.skipped}</strong> skipped</span>
        <span><strong>{streak}</strong> current streak</span>
        <span><strong>{bestStreak}</strong> best streak</span>
      </div>
      {numeric.length > 0 ? (
        <div className="analytics-value-chart" role="img" aria-label={`Recorded numeric progress for ${habit.name}. ${valuesLabel}`}>
          {numeric.map((item) => (
            <div className="analytics-value-chart__item" key={item.id} title={`${item.scheduledDate}: ${item.actualValue} ${item.unit ?? habit.unit ?? ''}`}>
              <span className="analytics-value-chart__bar" style={{ height: `${Math.max(6, (item.actualValue ?? 0) / maxValue * 100)}%` }} />
              <span>{localDateLabel(item.scheduledDate, { month: 'numeric', day: 'numeric' }, timeZone)}</span>
            </div>
          ))}
        </div>
      ) : <p className="analytics-empty">No numeric progress values were recorded. Your saved completion history is still shown above.</p>}
      <div className="analytics-habit-detail__history">
        <strong>Recent records</strong>
        {records.length ? (
          <ul>{records.slice(-5).reverse().map((item) => (
            <li key={item.id}>
              <span>{localDateLabel(item.scheduledDate, { dateStyle: 'medium' }, timeZone)}</span>
              <span>{item.status.replace('-', ' ')}{item.actualValue !== undefined ? ` · ${item.actualValue} ${item.unit ?? habit.unit ?? ''}` : ''}</span>
            </li>
          ))}</ul>
        ) : <p className="page-footnote">No saved records for this habit in the selected period.</p>}
      </div>
    </Card>
  )
}

export function GrowthPage() {
  const { habits, completions, tasks, todayKey, profile, milestones, ready } = usePreviewData()
  const [preset, setPreset] = useState<AnalyticsRange>('last-30')
  const [customStart, setCustomStart] = useState(todayKey)
  const [customEnd, setCustomEnd] = useState(todayKey)
  const [selectedHabitId, setSelectedHabitId] = useState('all')
  const [selectedArea, setSelectedArea] = useState('all')
  const [compareAreaId, setCompareAreaId] = useState('all')

  const range = useMemo(
    () => getDateRange(preset, todayKey, { start: customStart || todayKey, end: customEnd || todayKey }),
    [preset, todayKey, customStart, customEnd],
  )
  const adherence = useMemo(
    () => calculateHabitAdherence(habits, completions, range, todayKey, profile?.timezone),
    [habits, completions, range, todayKey, profile?.timezone],
  )
  const habitStats = useMemo(() => new Map(adherence.map((item) => [item.habitId, item])), [adherence])
  const rangeHabits = useMemo(() => selectedArea === 'all'
    ? habits
    : habits.filter((habit) => lifeAreaForCategory(habit.category) === selectedArea), [habits, selectedArea])
  const selectedHabit = habits.find((habit) => habit.id === selectedHabitId)
  const selectedHabitStat = selectedHabit ? habitStats.get(selectedHabit.id) : undefined
  const dailyTrend = useMemo(() => {
    const dates = enumerateDateKeys(range)
    const visible = dates.length > 31 ? dates.slice(-31) : dates
    const completionsByDate = new Map(completions.map((record) => [`${record.habitId}:${record.scheduledDate}`, record]))
    return visible.map((date) => {
      const planned = habits.filter((habit) => {
        return isHabitScheduledOn(habit, date, profile?.timezone)
      })
      const kept = planned.filter((habit) => {
        const record = completionsByDate.get(`${habit.id}:${date}`)
        return record?.status === 'completed' && localDateKey(new Date(record.completedAt), profile?.timezone) <= date
      }).length
      return { date, kept, planned: planned.length }
    })
  }, [range, habits, completions, profile?.timezone])
  const tasksInRange = useMemo(() => calculateTaskProgress(tasks, range), [tasks, range])
  const areaSummary = useMemo(() => summarizeLifeAreas(habits, adherence), [habits, adherence])
  const activeHabits = useMemo(() => habits.filter((habit) => habit.status === 'active'), [habits])
  const successfulCount = adherence.reduce((sum, item) => sum + item.completed, 0)
  const partialCount = adherence.reduce((sum, item) => sum + item.partial, 0)
  const totalTime = habits.reduce((sum, habit) => sum + (habitStats.get(habit.id)?.completed ?? 0) * habit.expectedDuration, 0)
  const strongest = areaSummary.filter((area) => area.scheduled > 0).sort((left, right) => right.adherence - left.adherence)[0]
  const mostConsistentHabit = habits
    .map((habit) => ({ habit, stats: habitStats.get(habit.id) }))
    .filter((item) => item.stats && item.stats.scheduled > 0)
    .sort((left, right) => (right.stats?.adherence ?? 0) - (left.stats?.adherence ?? 0))[0]
  const streaks = useMemo(() => habits.map((habit) => ({
    id: habit.id,
    current: calculateStreak(habit, completions, todayKey, profile?.timezone),
    best: calculateBestStreak(habit, completions, todayKey, profile?.timezone),
  })), [habits, completions, todayKey, profile?.timezone])
  const bestCurrentStreak = Math.max(0, ...streaks.filter((item) => activeHabits.some((habit) => habit.id === item.id)).map((item) => item.current))
  const bestHistoricalStreak = Math.max(0, ...streaks.map((item) => item.best))
  const weeklyRange = useMemo(() => getDateRange('this-week', todayKey), [todayKey])
  const previousWeekRange = useMemo(() => ({
    start: addCalendarDays(weeklyRange.start, -7),
    end: addCalendarDays(weeklyRange.start, -1),
  }), [weeklyRange.start])
  const monthlyRange = useMemo(() => getDateRange('this-month', todayKey), [todayKey])
  const weeklyAdherence = useMemo(() => calculateHabitAdherence(habits, completions, weeklyRange, todayKey, profile?.timezone), [habits, completions, weeklyRange, todayKey, profile?.timezone])
  const previousWeeklyAdherence = useMemo(() => calculateHabitAdherence(habits, completions, previousWeekRange, todayKey, profile?.timezone), [habits, completions, previousWeekRange, todayKey, profile?.timezone])
  const monthlyAdherence = useMemo(() => calculateHabitAdherence(habits, completions, monthlyRange, todayKey, profile?.timezone), [habits, completions, monthlyRange, todayKey, profile?.timezone])
  const weeklyRate = percent(weeklyAdherence.reduce((sum, item) => sum + item.completed, 0), weeklyAdherence.reduce((sum, item) => sum + item.scheduled, 0))
  const previousWeeklyRate = percent(previousWeeklyAdherence.reduce((sum, item) => sum + item.completed, 0), previousWeeklyAdherence.reduce((sum, item) => sum + item.scheduled, 0))
  const weeklyChange = weeklyRate - previousWeeklyRate
  const monthlyRate = percent(monthlyAdherence.reduce((sum, item) => sum + item.completed, 0), monthlyAdherence.reduce((sum, item) => sum + item.scheduled, 0))
  const insights = useMemo(
    () => generateGrowthInsights(habits, completions, todayKey, profile?.timezone),
    [habits, completions, todayKey, profile?.timezone],
  )
  const detectedMilestones = useMemo(
    () => milestones.length ? milestones : detectMilestones(habits, completions, todayKey, profile?.timezone),
    [milestones, habits, completions, todayKey, profile?.timezone],
  )
  const rangeLabel = `${localDateLabel(range.start, { dateStyle: 'medium' }, profile?.timezone)} – ${localDateLabel(range.end, { dateStyle: 'medium' }, profile?.timezone)}`
  const selectedAreaStats = areaSummary.find((item) => item.area === selectedArea)
  const comparedAreaStats = areaSummary.find((item) => item.area === compareAreaId)
  const attentionTotal = areaSummary.reduce((sum, item) => sum + item.scheduled, 0)

  if (!ready) return <div className="page"><Card padding="lg"><p role="status">Loading your saved growth history…</p></Card></div>

  return (
    <div className="page growth-page">
      <header className="page-head">
        <p className="eyebrow">Your growth, in context</p>
        <h1 className="page-title">Notice who you’re becoming.</h1>
        <p className="page-head__sub">Every measure comes from your saved routines. Consistency means on-time completed scheduled occurrences divided by eligible scheduled occurrences; skipped and partial records are shown separately.</p>
      </header>
      <CompanionMoment mood="thinking" message="Your saved activity can help you notice patterns over time." detail="The Growth page reflects records from your scheduled routines, not a score of who you are." companionSize="sm" eventTypes={['CONSISTENCY_IMPROVED', 'CONSISTENCY_DECLINED', 'PERSONAL_RECORD_ACHIEVED', 'HABIT_STREAK_MILESTONE']} />
      <TutorialCallout tutorialId="growth-basics" />

      <Card padding="md" className="analytics-filter">
        <label className="data-field">
          <span>Review period</span>
          <select value={preset} onChange={(event) => setPreset(event.target.value as AnalyticsRange)}>
            {RANGE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        {preset === 'custom' && <div className="analytics-filter__dates">
          <label className="data-field"><span>From</span><input type="date" value={customStart} max={todayKey} onChange={(event) => setCustomStart(event.target.value)} /></label>
          <label className="data-field"><span>Through</span><input type="date" value={customEnd} max={todayKey} onChange={(event) => setCustomEnd(event.target.value)} /></label>
        </div>}
        <p className="page-footnote">{rangeLabel} · Future dates are excluded. Today remains eligible but is not marked missed.</p>
      </Card>

      <section className="growth-stats" aria-label="Growth overview" data-tutorial-target="growth-overview">
        <StatCard label="Adherence" tone="primary" icon={<TrendingUp size={15} />} value={<>{percent(successfulCount, adherence.reduce((sum, item) => sum + item.scheduled, 0))}<span className="stat-unit">%</span></>} hint={`${successfulCount} of ${adherence.reduce((sum, item) => sum + item.scheduled, 0)} eligible scheduled occurrences`} />
        <StatCard label="Successful sessions" icon={<CheckCircle2 size={15} />} value={<>{successfulCount}<span className="stat-unit"> habits</span></>} hint={`${partialCount} partial records are kept separate`} />
        <StatCard label="Active habits" tone="accent" icon={<Flame size={15} />} value={activeHabits.length} hint={`${bestCurrentStreak} days · longest current habit streak`} />
        <StatCard label="Time invested" icon={<TrendingUp size={15} />} value={<>{Math.floor(totalTime / 60)}<span className="stat-unit">h {totalTime % 60}m</span></>} hint="Estimated from completed sessions and habit duration" />
      </section>

      <div className="analytics-period-summary">
        <span>This week <strong>{weeklyRate}%</strong></span>
        <span>This month <strong>{monthlyRate}%</strong></span>
        <span>Best historical streak <strong>{bestHistoricalStreak} days</strong></span>
        <span>Tasks <strong>{tasksInRange.completed}/{tasksInRange.planned}</strong></span>
      </div>

      <section className="section-stack" aria-labelledby="growth-summary-title">
        <SectionHeader id="growth-summary-title" eyebrow="Growth summary" title="What stands out right now" description="These highlights are based on scheduled records in the selected period and current history." />
        <div className="analytics-summary-grid">
          <Card padding="md"><p className="eyebrow">Most consistent</p><h3>{mostConsistentHabit?.habit.name ?? 'Not enough scheduled history'}</h3><p>{mostConsistentHabit ? `${mostConsistentHabit.stats?.adherence}% of ${mostConsistentHabit.stats?.scheduled} eligible occurrences completed.` : 'A routine needs at least one scheduled occurrence to appear here.'}</p></Card>
          <Card padding="md"><p className="eyebrow">Strongest area</p><h3>{strongest?.area ?? 'Not enough history yet'}</h3><p>{strongest ? `${strongest.adherence}% adherence across ${strongest.scheduled} scheduled occurrences.` : 'No eligible area records in this period.'}</p></Card>
          <Card padding="md"><p className="eyebrow">Week-over-week</p><h3>{weeklyAdherence.some((item) => item.scheduled) && previousWeeklyAdherence.some((item) => item.scheduled) ? `${weeklyChange > 0 ? '+' : ''}${weeklyChange} points` : 'Comparison needs more history'}</h3><p>{weeklyAdherence.some((item) => item.scheduled) && previousWeeklyAdherence.some((item) => item.scheduled) ? `${weeklyRate}% this week to date · ${previousWeeklyRate}% the previous full week.` : 'Both periods need scheduled occurrences before a comparison is meaningful.'}</p></Card>
          <Card padding="md"><p className="eyebrow">Room to simplify</p><h3>{adherence.find((item) => item.scheduled >= 7 && item.adherence < 50) ? habits.find((habit) => habit.id === adherence.find((item) => item.scheduled >= 7 && item.adherence < 50)?.habitId)?.name : 'No clear pattern yet'}</h3><p>{adherence.some((item) => item.scheduled >= 7 && item.adherence < 50) ? 'This routine has a lower recent completion rate. Its minimum action may be a useful restart.' : 'No habit has enough low-adherence history to single out.'}</p></Card>
        </div>
      </section>

      <section className="section-stack" aria-labelledby="consistency-title">
        <SectionHeader id="consistency-title" eyebrow="Consistency trend" title="How your rhythm changes" description={`${rangeLabel}. A day without scheduled habits is omitted rather than shown as zero.`} />
        <Card radius="lg" padding="lg">
          <ConsistencyChart days={dailyTrend} />
          <div className="analytics-chart-legend"><span><i /> On-time completed scheduled habits</span><span>{dailyTrend.length > 0 ? `Showing ${dailyTrend.length} day${dailyTrend.length === 1 ? '' : 's'}` : 'No activity'}</span></div>
        </Card>
      </section>

      <section className="section-stack" aria-labelledby="areas-title">
        <SectionHeader id="areas-title" eyebrow="Life areas · attention, not a score" title="Where your time went" description="This view reflects the categories of habits you scheduled; it does not imply every area needs equal attention." />
        <div className="analytics-area-controls">
          <label className="data-field">
            <span>Filter life area</span>
            <select value={selectedArea} onChange={(event) => setSelectedArea(event.target.value)}>
              <option value="all">All areas</option>
              {LIFE_AREAS.map((area) => <option key={area} value={area}>{area}</option>)}
            </select>
          </label>
          <label className="data-field">
            <span>Compare with</span>
            <select value={compareAreaId} onChange={(event) => setCompareAreaId(event.target.value)}>
              <option value="all">No comparison</option>
              {LIFE_AREAS.filter((area) => area !== selectedArea).map((area) => <option key={area} value={area}>{area}</option>)}
            </select>
          </label>
        </div>
        {attentionTotal ? (
          <div className="analytics-area-grid">
            {areaSummary.filter((area) => selectedArea === 'all' || area.area === selectedArea).map((area) => (
              <Card key={area.area} padding="md" className="analytics-area-card">
                <div className="analytics-area-card__head"><h3>{area.area}</h3><strong>{area.adherence}%</strong></div>
                <p>{area.scheduled} scheduled · {area.completed} completed · {area.partial} partial</p>
                <div className="analytics-area-card__track" role="progressbar" aria-label={`${area.area} adherence`} aria-valuenow={area.adherence} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${area.adherence}%` }} /></div>
                <p className="page-footnote">{area.habits} active {area.habits === 1 ? 'habit' : 'habits'} · about {area.estimatedMinutes} invested minutes</p>
                <button type="button" className="analytics-text-button" onClick={() => setSelectedArea(area.area)}>View this area’s habits</button>
              </Card>
            ))}
          </div>
        ) : <Card padding="lg"><p className="analytics-empty">No eligible scheduled occurrences in this period yet. Choose a different period or keep your routines as they are.</p></Card>}
        {selectedAreaStats && comparedAreaStats && <Card padding="md" className="analytics-comparison">
          <strong>{selectedAreaStats.area} and {comparedAreaStats.area}</strong>
          <span>{selectedAreaStats.scheduled} vs {comparedAreaStats.scheduled} scheduled occurrences · {selectedAreaStats.adherence}% vs {comparedAreaStats.adherence}% adherence</span>
        </Card>}
      </section>

      <section className="section-stack" aria-labelledby="habit-analytics-title">
        <SectionHeader id="habit-analytics-title" eyebrow="Individual habit analytics" title="A closer look at a routine" description="Review adherence, streaks and saved progress for one habit. Historical values are not inferred." />
        <label className="data-field analytics-habit-select">
          <span>Habit</span>
          <select value={selectedHabitId} onChange={(event) => setSelectedHabitId(event.target.value)}>
            <option value="all">Choose a habit</option>
            {habits.map((habit) => <option key={habit.id} value={habit.id}>{habit.name}{habit.status !== 'active' ? ` · ${habit.status}` : ''}</option>)}
          </select>
        </label>
        {selectedHabit && selectedHabitStat && <HabitPerformance
          habit={selectedHabit}
          stat={selectedHabitStat}
          streak={calculateStreak(selectedHabit, completions, todayKey, profile?.timezone)}
          bestStreak={calculateBestStreak(selectedHabit, completions, todayKey, profile?.timezone)}
          completions={completions}
          range={range}
          timeZone={profile?.timezone}
        />}
        <div className="analytics-habit-list">
          {rangeHabits.filter((habit) => habit.status !== 'archived').map((habit) => {
            const stat = habitStats.get(habit.id)
            return (
              <button type="button" key={habit.id} className="analytics-habit-row" onClick={() => setSelectedHabitId(habit.id)}>
                <span><strong>{habit.name}</strong><small>{habit.category} · {stat?.scheduled ?? 0} scheduled</small></span>
                <span>{stat?.completed ?? 0}/{stat?.scheduled ?? 0} · {stat?.adherence ?? 0}%</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            )
          })}
        </div>
      </section>

      <section className="section-stack" aria-labelledby="insights-title" data-tutorial-target="growth-insights">
        <SectionHeader id="insights-title" eyebrow="Local, deterministic observations" title="What your saved patterns suggest" description="These notes describe associations and changes in your records; they do not claim to explain why they happened." />
        {insights.length ? <div className="analytics-insights">
          {insights.map((insight) => (
            <Card as="article" key={insight.id} padding="md" className="analytics-insight">
              <p className="eyebrow">{insight.kind.replace('-', ' ')} · {insight.period.start} to {insight.period.end}</p>
              <h3>{insight.title}</h3>
              <p>{insight.description}</p>
              <strong>{insight.evidence}</strong>
              {insight.suggestion && <p className="analytics-insight__suggestion">{insight.suggestion}</p>}
            </Card>
          ))}
        </div> : <Card padding="lg"><p className="analytics-empty">More history is needed before useful patterns can be shown. Your activity stays private on this device.</p></Card>}
      </section>

      <section className="section-stack" aria-labelledby="milestones-title">
        <SectionHeader id="milestones-title" eyebrow="Personal records" title="Milestones you actually reached" description="No points or invented achievements—just saved completions and scheduled-day streaks." />
        {detectedMilestones.length ? <div className="analytics-milestones">
          {detectedMilestones.slice().sort((a, b) => b.achievedAt.localeCompare(a.achievedAt)).map((item) => (
            <Card key={item.id} padding="md" className="analytics-milestone">
              <Award size={19} aria-hidden="true" />
              <div><h3>{item.title}</h3><p>{item.description}</p><small>{localDateLabel(item.achievedAt.slice(0, 10), { dateStyle: 'medium' }, profile?.timezone)}</small></div>
            </Card>
          ))}
        </div> : <Card padding="lg"><p className="analytics-empty">Your first milestone will appear after a real habit completion.</p></Card>}
      </section>

      <Card radius="lg" padding="lg" className="analytics-review-cta">
        <div><p className="eyebrow">Make space to reflect</p><h2 className="section-title">Turn patterns into a next step.</h2><p>Review your week or month and keep a private journal of what you are learning.</p></div>
        <ButtonLink to="/reviews" variant="primary" size="md" iconRight={<ArrowRight size={16} />}>Open reviews & journal</ButtonLink>
      </Card>

      {weeklyRate < previousWeeklyRate && weeklyAdherence.some((item) => item.scheduled) && previousWeeklyAdherence.some((item) => item.scheduled) && <p className="analytics-period-note"><TrendingDown size={15} aria-hidden="true" /> This week-to-date adherence is lower than last week’s. That is a comparison, not a judgment.</p>}
      {weeklyRate > previousWeeklyRate && weeklyAdherence.some((item) => item.scheduled) && previousWeeklyAdherence.some((item) => item.scheduled) && <p className="analytics-period-note"><TrendingUp size={15} aria-hidden="true" /> This week-to-date adherence is higher than last week’s.</p>}
      {selectedArea === 'all' && compareAreaId !== 'all' && <span className="sr-only">Choose a primary area to compare with {compareAreaId}.</span>}
    </div>
  )
}
