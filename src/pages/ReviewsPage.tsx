import { useMemo, useState, type FormEvent } from 'react'
import { Download, Search, Trash2 } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { SectionHeader } from '../components/ui/SectionHeader'
import { addCalendarDays, localDateKey } from '../domain/habits/scheduling'
import {
  calculateHabitAdherence,
  calculateTaskProgress,
  detectMilestones,
  formatReviewMonth,
  formatReviewWeek,
  generateGrowthInsights,
  monthRange,
  startOfWeek,
  summarizeLifeAreas,
} from '../domain/analytics/analytics'
import type { DailyReflection, MonthlyReflection, WeeklyReflection } from '../domain/habits/types'
import { usePreviewData } from '../state/preview-data'
import { CompanionMoment } from '../components/companion/CompanionMoment'
import { TutorialCallout } from '../components/companion/TutorialCallout'
import { ConfirmSheet } from '../components/ui/ConfirmSheet'
import { useMediaQuery } from '../hooks/useMediaQuery'

type ReviewTab = 'weekly' | 'monthly' | 'journal'
type JournalType = 'daily' | 'weekly' | 'monthly'
type JournalEntry = { id: string; type: JournalType; date: string; dateEnd?: string; title: string; body: string }

function localLabel(date: string, timeZone?: string, options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }) {
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone }).format(new Date(`${date}T12:00:00Z`))
}

function Field({
  label,
  value,
  onChange,
  rows = 3,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  rows?: number
}) {
  return (
    <label className="data-field">
      <span>{label}</span>
      <textarea rows={rows} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  )
}

function ReviewTabs({ value, onChange }: { value: ReviewTab; onChange: (tab: ReviewTab) => void }) {
  return (
    <div className="review-tabs" role="tablist" aria-label="Growth reflections">
      {([
        ['weekly', 'Weekly review'],
        ['monthly', 'Monthly review'],
        ['journal', 'Reflection journal'],
      ] as const).map(([tab, label]) => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={value === tab}
          className="review-tabs__button"
          onClick={() => onChange(tab)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function WeeklyEditor({
  range,
  existing,
  onSave,
}: {
  range: { start: string; end: string }
  existing?: WeeklyReflection
  onSave: (draft: Omit<WeeklyReflection, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>
}) {
  const isMobile = useMediaQuery('(max-width: 767px)')
  const [showMore, setShowMore] = useState(false)
  const [biggestWin, setBiggestWin] = useState(existing?.biggestWin ?? '')
  const [challenges, setChallenges] = useState(existing?.challenges ?? '')
  const [lessons, setLessons] = useState(existing?.lessons ?? '')
  const [nextWeekFocus, setNextWeekFocus] = useState(existing?.nextWeekFocus ?? '')
  const [saved, setSaved] = useState(Boolean(existing))
  const [saveError, setSaveError] = useState<string | null>(null)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaveError(null)
    try {
      await onSave({ periodStart: range.start, periodEnd: range.end, biggestWin, challenges, lessons, nextWeekFocus })
      setSaved(true)
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'Could not save this weekly reflection.')
    }
  }

  return (
    <Card radius="lg" padding="lg" className="review-editor" data-tutorial-target="review-editor">
      <div><p className="eyebrow">Optional weekly reflection</p><h2 className="section-title">What did this week teach you?</h2></div>
      <form className="data-form" onSubmit={(event) => void submit(event)}>
        <Field label="Biggest win" value={biggestWin} onChange={setBiggestWin} />
        {(!isMobile || showMore) && (
          <>
            <Field label="What challenged you?" value={challenges} onChange={setChallenges} />
            <Field label="What did you learn?" value={lessons} onChange={setLessons} />
            <Field label="Next week’s focus" value={nextWeekFocus} onChange={setNextWeekFocus} />
          </>
        )}
        {isMobile && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowMore((value) => !value)}>
            {showMore ? 'Show less' : 'Add a little more'}
          </Button>
        )}
        {saveError && <p className="form-error" role="alert">{saveError}</p>}
        <div className="review-editor__actions">
          <Button type="submit" variant="primary">{saved ? 'Update weekly reflection' : 'Save weekly reflection'}</Button>
          {saved && <span role="status">Saved on this device.</span>}
        </div>
      </form>
    </Card>
  )
}

function MonthlyEditor({
  month,
  existing,
  onSave,
}: {
  month: string
  existing?: MonthlyReflection
  onSave: (draft: Omit<MonthlyReflection, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>
}) {
  const isMobile = useMediaQuery('(max-width: 767px)')
  const [showMore, setShowMore] = useState(false)
  const [achievements, setAchievements] = useState(existing?.achievements ?? '')
  const [challenges, setChallenges] = useState(existing?.challenges ?? '')
  const [lessons, setLessons] = useState(existing?.lessons ?? '')
  const [nextMonthFocus, setNextMonthFocus] = useState(existing?.nextMonthFocus ?? '')
  const [saved, setSaved] = useState(Boolean(existing))
  const [saveError, setSaveError] = useState<string | null>(null)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaveError(null)
    try {
      await onSave({ month, achievements, challenges, lessons, nextMonthFocus })
      setSaved(true)
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'Could not save this monthly reflection.')
    }
  }

  return (
    <Card radius="lg" padding="lg" className="review-editor">
      <div><p className="eyebrow">Optional monthly reflection</p><h2 className="section-title">Notice what changed.</h2></div>
      <form className="data-form" onSubmit={(event) => void submit(event)}>
        <Field label="Proud of this month" value={achievements} onChange={setAchievements} />
        {(!isMobile || showMore) && (
          <>
            <Field label="What was hard?" value={challenges} onChange={setChallenges} />
            <Field label="Lessons to carry forward" value={lessons} onChange={setLessons} />
            <Field label="Next month’s focus" value={nextMonthFocus} onChange={setNextMonthFocus} />
          </>
        )}
        {isMobile && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowMore((value) => !value)}>
            {showMore ? 'Show less' : 'Add a little more'}
          </Button>
        )}
        {saveError && <p className="form-error" role="alert">{saveError}</p>}
        <div className="review-editor__actions">
          <Button type="submit" variant="primary">{saved ? 'Update monthly reflection' : 'Save monthly reflection'}</Button>
          {saved && <span role="status">Saved on this device.</span>}
        </div>
      </form>
    </Card>
  )
}

function DailyEditor({
  date,
  timeZone,
  existing,
  onSave,
}: {
  date: string
  timeZone?: string
  existing?: DailyReflection
  onSave: (draft: Pick<DailyReflection, 'biggestWin' | 'improvement' | 'gratitude' | 'learning' | 'notes'>, date: string) => Promise<void>
}) {
  const isMobile = useMediaQuery('(max-width: 767px)')
  const [showMore, setShowMore] = useState(false)
  const [biggestWin, setBiggestWin] = useState(existing?.biggestWin ?? '')
  const [learning, setLearning] = useState(existing?.learning ?? '')
  const [improvement, setImprovement] = useState(existing?.improvement ?? '')
  const [gratitude, setGratitude] = useState(existing?.gratitude ?? '')
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const [saved, setSaved] = useState(Boolean(existing))
  const [saveError, setSaveError] = useState<string | null>(null)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaveError(null)
    try {
      await onSave({ biggestWin, learning, improvement, gratitude, notes }, date)
      setSaved(true)
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'Could not save this journal entry.')
    }
  }

  return (
    <Card radius="lg" padding="lg" className="review-editor">
      <div><p className="eyebrow">Daily journal · {localLabel(date, timeZone)}</p><h2 className="section-title">A small moment to reflect</h2></div>
      <form className="data-form" onSubmit={(event) => void submit(event)}>
        <Field label="Biggest win" value={biggestWin} onChange={setBiggestWin} rows={2} />
        {(!isMobile || showMore) && (
          <>
            <Field label="Something I learned" value={learning} onChange={setLearning} rows={2} />
            <Field label="Something to improve" value={improvement} onChange={setImprovement} rows={2} />
            <Field label="Something I appreciated" value={gratitude} onChange={setGratitude} rows={2} />
            <Field label="Free-form thoughts" value={notes} onChange={setNotes} rows={4} />
          </>
        )}
        {isMobile && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowMore((value) => !value)}>
            {showMore ? 'Show less' : 'Add a little more'}
          </Button>
        )}
        {saveError && <p className="form-error" role="alert">{saveError}</p>}
        <div className="review-editor__actions">
          <Button type="submit" variant="primary">{saved ? 'Update journal entry' : 'Save journal entry'}</Button>
          {saved && <span role="status">Saved on this device.</span>}
        </div>
      </form>
    </Card>
  )
}

export function ReviewsPage() {
  const {
    habits, completions, tasks, todayKey, profile, reflections, weeklyReflections, monthlyReflections, milestones, ready,
    saveReflection, saveWeeklyReflection, saveMonthlyReflection, deleteReflection, setError,
  } = usePreviewData()
  const initialWeek = formatReviewWeek(todayKey)
  const initialMonth = formatReviewMonth(todayKey).month
  const [tab, setTab] = useState<ReviewTab>('weekly')
  const [weekStart, setWeekStart] = useState(initialWeek.periodStart)
  const [month, setMonth] = useState(initialMonth)
  const [journalDate, setJournalDate] = useState(todayKey)
  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState<'all' | JournalType>('all')
  const [filterStart, setFilterStart] = useState('')
  const [filterEnd, setFilterEnd] = useState('')
  const [showJournalFilters, setShowJournalFilters] = useState(false)
  const [deletingEntry, setDeletingEntry] = useState<JournalEntry | undefined>()

  const weekRange = useMemo(() => ({ start: weekStart, end: addCalendarDays(weekStart, 6) }), [weekStart])
  const monthPeriod = useMemo(() => monthRange(month), [month])
  const weekAdherence = useMemo(
    () => calculateHabitAdherence(habits, completions, weekRange, todayKey, profile?.timezone),
    [habits, completions, weekRange, todayKey, profile?.timezone],
  )
  const weekTasks = useMemo(() => calculateTaskProgress(tasks, weekRange), [tasks, weekRange])
  const weekScheduled = weekAdherence.reduce((sum, item) => sum + item.scheduled, 0)
  const weekCompleted = weekAdherence.reduce((sum, item) => sum + item.completed, 0)
  const weekRate = weekScheduled ? Math.round(weekCompleted / weekScheduled * 100) : 0
  const weekMissed = weekAdherence.reduce((sum, item) => sum + item.missed + item.skipped, 0)
  const mostConsistent = weekAdherence.filter((item) => item.scheduled > 0).sort((a, b) => b.adherence - a.adherence)[0]
  const mostConsistentHabit = mostConsistent ? habits.find((habit) => habit.id === mostConsistent.habitId) : undefined
  const completedByDay = useMemo(() => {
    const byDay = new Map<string, number>()
    for (const completion of completions) {
      if (completion.scheduledDate >= weekRange.start && completion.scheduledDate <= weekRange.end &&
        completion.status === 'completed' && localDateKey(new Date(completion.completedAt), profile?.timezone) <= completion.scheduledDate) {
        byDay.set(completion.scheduledDate, (byDay.get(completion.scheduledDate) ?? 0) + 1)
      }
    }
    for (const task of tasks) {
      if (task.dueDate >= weekRange.start && task.dueDate <= weekRange.end && task.status === 'completed') {
        byDay.set(task.dueDate, (byDay.get(task.dueDate) ?? 0) + 1)
      }
    }
    return byDay
  }, [completions, tasks, weekRange, profile?.timezone])
  const mostProductiveDay = [...completedByDay.entries()].sort((a, b) => b[1] - a[1])[0]
  const dailyHighlights = reflections
    .filter((item) => item.date >= weekRange.start && item.date <= weekRange.end && item.biggestWin.trim())
    .sort((left, right) => right.date.localeCompare(left.date))
  const weeklyInsight = useMemo(
    () => generateGrowthInsights(habits, completions, todayKey, profile?.timezone, weekRange.end)
      .find((item) => item.kind === 'habit-trend' || item.kind === 'habit-support'),
    [habits, completions, todayKey, profile?.timezone, weekRange.end],
  )

  const monthStats = useMemo(
    () => calculateHabitAdherence(habits, completions, monthPeriod, todayKey, profile?.timezone),
    [habits, completions, monthPeriod, todayKey, profile?.timezone],
  )
  const monthCompleted = monthStats.reduce((sum, item) => sum + item.completed, 0)
  const monthScheduled = monthStats.reduce((sum, item) => sum + item.scheduled, 0)
  const monthRate = monthScheduled ? Math.round(monthCompleted / monthScheduled * 100) : 0
  const previousMonth = useMemo(() => addCalendarDays(`${month}-01`, -1).slice(0, 7), [month])
  const previousMonthRange = useMemo(() => monthRange(previousMonth), [previousMonth])
  const previousMonthStats = useMemo(
    () => calculateHabitAdherence(habits, completions, previousMonthRange, todayKey, profile?.timezone),
    [habits, completions, previousMonthRange, todayKey, profile?.timezone],
  )
  const previousMonthRate = previousMonthStats.reduce((sum, item) => sum + item.scheduled, 0)
    ? Math.round(previousMonthStats.reduce((sum, item) => sum + item.completed, 0) / previousMonthStats.reduce((sum, item) => sum + item.scheduled, 0) * 100)
    : 0
  const monthTasks = useMemo(() => calculateTaskProgress(tasks, monthPeriod), [tasks, monthPeriod])
  const monthAreas = useMemo(() => summarizeLifeAreas(habits, monthStats).filter((item) => item.scheduled > 0), [habits, monthStats])
  const monthBestHabit = monthStats.filter((item) => item.scheduled > 0).sort((a, b) => b.adherence - a.adherence)[0]
  const monthBestName = monthBestHabit ? habits.find((habit) => habit.id === monthBestHabit.habitId)?.name : undefined
  const monthMilestones = useMemo(
    () => (milestones.length ? milestones : detectMilestones(habits, completions, todayKey, profile?.timezone))
      .filter((item) => {
        const achievedDate = localDateKey(new Date(item.achievedAt), profile?.timezone)
        return achievedDate >= monthPeriod.start && achievedDate <= monthPeriod.end
      }),
    [milestones, habits, completions, todayKey, profile?.timezone, monthPeriod],
  )

  const entries = useMemo<JournalEntry[]>(() => [
    ...reflections.map((item) => ({
      id: item.id, type: 'daily' as const, date: item.date, title: item.biggestWin || 'Daily reflection',
      body: [item.learning, item.improvement, item.gratitude, item.notes].filter(Boolean).join(' '),
    })),
    ...weeklyReflections.map((item) => ({
      id: item.id, type: 'weekly' as const, date: item.periodStart, dateEnd: item.periodEnd,
      title: item.biggestWin || 'Weekly reflection',
      body: [item.challenges, item.lessons, item.nextWeekFocus].filter(Boolean).join(' '),
    })),
    ...monthlyReflections.map((item) => ({
      id: item.id, type: 'monthly' as const, date: `${item.month}-01`,
      title: item.achievements || `Monthly reflection · ${item.month}`,
      body: [item.challenges, item.lessons, item.nextMonthFocus].filter(Boolean).join(' '),
    })),
  ].sort((a, b) => b.date.localeCompare(a.date)), [reflections, weeklyReflections, monthlyReflections])

  const filteredEntries = entries.filter((entry) =>
    (filterType === 'all' || entry.type === filterType) &&
    (!filterStart || (entry.dateEnd ?? entry.date) >= filterStart) &&
    (!filterEnd || entry.date <= filterEnd) &&
    `${entry.title} ${entry.body}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  )
  const existingDaily = reflections.find((item) => item.date === journalDate)
  const existingWeekly = weeklyReflections.find((item) => item.periodStart === weekRange.start && item.periodEnd === weekRange.end)
  const existingMonthly = monthlyReflections.find((item) => item.month === month)
  const latestSelectableMonth = addCalendarDays(`${todayKey.slice(0, 7)}-01`, -1).slice(0, 7)

  const handleError = (cause: unknown, message: string) => setError(cause instanceof Error ? cause.message : message)
  const saveDaily = async (draft: Parameters<typeof saveReflection>[0], date: string) => {
    try { await saveReflection(draft, date) } catch (cause) { handleError(cause, 'Could not save this journal entry.'); throw cause }
  }
  const saveWeek = async (draft: Parameters<typeof saveWeeklyReflection>[0]) => {
    try { await saveWeeklyReflection(draft) } catch (cause) { handleError(cause, 'Could not save this weekly reflection.'); throw cause }
  }
  const saveMonth = async (draft: Parameters<typeof saveMonthlyReflection>[0]) => {
    try { await saveMonthlyReflection(draft) } catch (cause) { handleError(cause, 'Could not save this monthly reflection.'); throw cause }
  }
  const removeEntry = (entry: JournalEntry) => setDeletingEntry(entry)
  const confirmRemoveEntry = async () => {
    if (!deletingEntry) return
    try { await deleteReflection(deletingEntry.type, deletingEntry.id) } catch (cause) { handleError(cause, 'Could not delete this reflection.') }
  }

  const exportMonthReport = () => {
    const report = {
      month,
      generatedAt: new Date().toISOString(),
      habitAdherence: { completed: monthCompleted, scheduled: monthScheduled, percent: monthRate },
      tasks: monthTasks,
      lifeAreas: monthAreas,
      bestHabit: monthBestName ?? null,
      milestones: monthMilestones,
      reflection: existingMonthly ?? null,
    }
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `todoom-monthly-review-${month}.json`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="page reviews-page">
      <header className="page-head">
        <p className="eyebrow">Personal review</p>
        <h1 className="page-title">Make meaning from the small steps.</h1>
        <p className="page-head__sub m-hide">Private, on this device. Built from your saved records only.</p>
      </header>
      <CompanionMoment mood="supportive" message="Your reflection stays yours." detail="Brief is fine — one practical next step is enough." companionSize="sm" eventTypes={['WEEKLY_REVIEW_COMPLETED', 'MONTHLY_REVIEW_COMPLETED']} />
      <TutorialCallout tutorialId="review-basics" />

      <ReviewTabs value={tab} onChange={setTab} />

      {!ready && <Card padding="lg"><p role="status">Loading your saved reflections…</p></Card>}

      {ready && tab === 'weekly' && <>
        <section className="section-stack" aria-labelledby="weekly-title">
          <SectionHeader id="weekly-title" eyebrow="Previous seven complete days" title="Your weekly review" description={`${localLabel(weekRange.start, profile?.timezone)} – ${localLabel(weekRange.end, profile?.timezone)} · The current unfinished day is not included.`} />
          <label className="data-field review-period-input"><span>Seven-day period starts</span><input type="date" value={weekStart} max={addCalendarDays(todayKey, -6)} onChange={(event) => setWeekStart(event.target.value ? startOfWeek(event.target.value) : initialWeek.periodStart)} /></label>
          <div className="analytics-period-summary" data-tutorial-target="review-summary">
            <span>Habit completions <strong>{weekCompleted}/{weekScheduled}</strong></span>
            <span>Adherence <strong>{weekRate}%</strong></span>
            <span>Tasks <strong>{weekTasks.completed}/{weekTasks.planned}</strong></span>
            <span>Incomplete or skipped <strong>{weekMissed}</strong></span>
          </div>
          <div className="review-highlights">
            <Card padding="md"><p className="eyebrow">Most consistent</p><h3>{mostConsistentHabit?.name ?? 'Not enough scheduled activity'}</h3><p>{mostConsistent ? `${mostConsistent.completed} of ${mostConsistent.scheduled} occurrences completed (${mostConsistent.adherence}%).` : 'Scheduled habits will appear here when there is history to review.'}</p></Card>
            <Card padding="md"><p className="eyebrow">Most productive day</p><h3>{mostProductiveDay ? localLabel(mostProductiveDay[0], profile?.timezone, { weekday: 'long', month: 'short', day: 'numeric' }) : 'No completed activities yet'}</h3><p>{mostProductiveDay ? `${mostProductiveDay[1]} completed activities were recorded.` : 'No completion records in this period.'}</p></Card>
            <Card padding="md"><p className="eyebrow">Biggest win</p><h3>{dailyHighlights[0]?.biggestWin ?? 'A win worth noticing'}</h3><p>{dailyHighlights[0] ? `From your reflection on ${localLabel(dailyHighlights[0].date, profile?.timezone)}.` : 'You can add a highlight in the reflection journal.'}</p></Card>
          </div>
          <Card padding="md" className="review-observations">
            <p className="eyebrow">Supported by your records</p>
            {mostConsistent && mostConsistentHabit
              ? <p>You completed {mostConsistent.completed} of {mostConsistent.scheduled} scheduled {mostConsistent.scheduled === 1 ? 'day' : 'days'} for {mostConsistentHabitHabitName(habits, mostConsistent.habitId)} in this period.</p>
              : <p>There is not enough scheduled history to generate a weekly observation yet.</p>}
            {weekTasks.planned > 0 && <p>You completed {weekTasks.completed} of {weekTasks.planned} one-time tasks due during this period.</p>}
            {weeklyInsight && <p>{weeklyInsight.title}: {weeklyInsight.evidence}.</p>}
          </Card>
          {weeklyInsight?.suggestion && <Card padding="md" className="review-suggestion"><strong>One small option</strong><p>{weeklyInsight.suggestion}</p></Card>}
        </section>
        <WeeklyEditor
          key={`${weekRange.start}:${existingWeekly?.updatedAt ?? 'new'}`}
          range={weekRange}
          existing={existingWeekly}
          onSave={saveWeek}
        />
      </>}

      {ready && tab === 'monthly' && <>
        <section className="section-stack" aria-labelledby="monthly-title">
          <SectionHeader id="monthly-title" eyebrow="Monthly report" title="Look back with perspective." description={`${localLabel(monthPeriod.start, profile?.timezone, { month: 'long', year: 'numeric' })} · Stats use actual stored activity.`} />
          <div className="review-month-tools">
            <label className="data-field"><span>Month to review</span><input type="month" value={month} max={latestSelectableMonth} onChange={(event) => setMonth(event.target.value || initialMonth)} /></label>
            <Button variant="secondary" iconLeft={<Download size={16} />} onClick={exportMonthReport}>Export monthly report</Button>
          </div>
          <div className="analytics-period-summary">
            <span>Habit adherence <strong>{monthRate}%</strong></span>
            <span>Completed habits <strong>{monthCompleted}</strong></span>
            <span>Completed tasks <strong>{monthTasks.completed}/{monthTasks.planned}</strong></span>
            <span>Previous month <strong>{previousMonthRate}%</strong></span>
          </div>
          <div className="review-highlights">
            <Card padding="md"><p className="eyebrow">Best-performing habit</p><h3>{monthBestName ?? 'No eligible scheduled habits'}</h3><p>{monthBestHabit ? `${monthBestHabit.adherence}% from ${monthBestHabit.completed} of ${monthBestHabit.scheduled} scheduled occurrences.` : 'No habits were scheduled in this month.'}</p></Card>
            <Card padding="md"><p className="eyebrow">Change from previous month</p><h3>{monthScheduled > 0 && previousMonthStats.some((item) => item.scheduled) ? `${monthRate - previousMonthRate > 0 ? '+' : ''}${monthRate - previousMonthRate} points` : 'Comparison needs more history'}</h3><p>{monthScheduled > 0 && previousMonthStats.some((item) => item.scheduled) ? `${monthRate}% this month vs ${previousMonthRate}% the previous month.` : 'Both months need scheduled occurrences for a meaningful comparison.'}</p></Card>
            <Card padding="md"><p className="eyebrow">Personal records</p><h3>{monthMilestones.length || 'No new records'}</h3><p>{monthMilestones.length ? monthMilestones.map((item) => item.title).join(' · ') : 'Milestones appear when an actual threshold is reached.'}</p></Card>
          </div>
          <div className="analytics-area-grid">
            {monthAreas.map((area) => <Card key={area.area} padding="md" className="analytics-area-card">
              <div className="analytics-area-card__head"><h3>{area.area}</h3><strong>{area.adherence}%</strong></div>
              <p>{area.completed} of {area.scheduled} occurrences completed · {area.estimatedMinutes} estimated minutes</p>
              <div className="analytics-area-card__track" role="progressbar" aria-label={`${area.area} monthly adherence`} aria-valuenow={area.adherence} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${area.adherence}%` }} /></div>
            </Card>)}
          </div>
          {!monthAreas.length && <Card padding="lg"><p className="analytics-empty">No eligible habit occurrences were scheduled for this month. Nothing has been inferred.</p></Card>}
        </section>
        <MonthlyEditor
          key={`${month}:${existingMonthly?.updatedAt ?? 'new'}`}
          month={month}
          existing={existingMonthly}
          onSave={saveMonth}
        />
      </>}

      {ready && tab === 'journal' && <>
        <section className="section-stack" aria-labelledby="journal-title">
          <SectionHeader id="journal-title" eyebrow="Private by default" title="Reflection journal" description="A small record of wins, learning and intentions—not a general-purpose notes feed." />
          <div className="review-journal-layout">
            <div className="review-journal-create">
              <label className="data-field"><span>Entry date</span><input type="date" value={journalDate} max={todayKey} onChange={(event) => setJournalDate(event.target.value || todayKey)} /></label>
              <DailyEditor key={`${journalDate}:${existingDaily?.updatedAt ?? 'new'}`} date={journalDate} timeZone={profile?.timezone} existing={existingDaily} onSave={saveDaily} />
            </div>
            <Card padding="lg" className="review-journal-history">
              <div className="review-journal-history__head">
                <div><p className="eyebrow">Your entries</p><h2 className="section-title">History</h2></div>
                <span>{filteredEntries.length} {filteredEntries.length === 1 ? 'entry' : 'entries'}</span>
              </div>
              <label className="data-field review-search"><span>Search reflections</span><span className="review-search__input"><Search size={15} aria-hidden="true" /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your words" /></span></label>
              <Button type="button" variant="ghost" size="sm" className="mobile-only" aria-expanded={showJournalFilters} onClick={() => setShowJournalFilters((value) => !value)}>
                {showJournalFilters ? 'Hide filters' : 'Filters'}
              </Button>
              <div className="review-journal-filters" data-open={showJournalFilters ? 'true' : 'false'}>
                <label className="data-field"><span>Entry type</span><select value={filterType} onChange={(event) => setFilterType(event.target.value as typeof filterType)}><option value="all">All types</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label>
                <label className="data-field"><span>From</span><input type="date" value={filterStart} onChange={(event) => setFilterStart(event.target.value)} /></label>
                <label className="data-field"><span>Through</span><input type="date" value={filterEnd} onChange={(event) => setFilterEnd(event.target.value)} /></label>
              </div>
              {filteredEntries.length ? <ul className="review-entry-list">
                {filteredEntries.map((entry) => <li key={`${entry.type}:${entry.id}`} className="review-entry">
                  <div className="review-entry__heading"><span className="review-entry__type">{entry.type} reflection</span><time dateTime={entry.date}>{localLabel(entry.date, profile?.timezone, { dateStyle: 'medium' })}{entry.dateEnd ? ` – ${localLabel(entry.dateEnd, profile?.timezone, { dateStyle: 'medium' })}` : ''}</time></div>
                  <h3>{entry.title}</h3>
                  {entry.body && <p>{entry.body}</p>}
                  <div className="review-entry__actions">
                    <Button variant="ghost" size="sm" onClick={() => {
                      if (entry.type === 'daily') { setJournalDate(entry.date); setTab('journal') }
                      if (entry.type === 'weekly') { setWeekStart(entry.date); setTab('weekly') }
                      if (entry.type === 'monthly') { setMonth(entry.date.slice(0, 7)); setTab('monthly') }
                    }}>Edit entry</Button>
                    <Button variant="ghost" size="sm" iconLeft={<Trash2 size={14} />} onClick={() => void removeEntry(entry)}>Delete</Button>
                  </div>
                </li>)}
              </ul> : <p className="analytics-empty">{entries.length ? 'No reflections match those filters. Try a broader date range or search.' : 'Your journal is ready for its first small note. No entries are created for you.'}</p>}
            </Card>
          </div>
        </section>
      </>}

      <ConfirmSheet
        open={Boolean(deletingEntry)}
        title="Delete this reflection?"
        message="This entry will be removed. This can’t be undone."
        confirmLabel="Delete"
        destructive
        onClose={() => setDeletingEntry(undefined)}
        onConfirm={() => void confirmRemoveEntry()}
      />
    </div>
  )
}

function mostConsistentHabitHabitName(habits: ReturnType<typeof usePreviewData>['habits'], id: string) {
  return habits.find((habit) => habit.id === id)?.name ?? 'this habit'
}
