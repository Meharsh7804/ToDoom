import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { getHabitDayState } from '../domain/habits/scheduling'
import { usePreviewData } from '../state/preview-data'

function makeDateKey(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function statusLabel(status: string) {
  return status.replaceAll('-', ' ')
}

export function CalendarPage() {
  const { habits, completions, todayKey, profile } = usePreviewData()
  const [month, setMonth] = useState(() => {
    const [year, monthNumber] = todayKey.split('-').map(Number)
    return new Date(Date.UTC(year, monthNumber - 1, 1, 12))
  })
  const [selectedDate, setSelectedDate] = useState(todayKey)
  const [selectedHabit, setSelectedHabit] = useState('all')
  const year = month.getUTCFullYear()
  const monthIndex = month.getUTCMonth()
  const monthDays = new Date(Date.UTC(year, monthIndex + 1, 0, 12)).getUTCDate()
  const firstWeekday = new Date(Date.UTC(year, monthIndex, 1, 12)).getUTCDay()
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(month)

  const visibleHabits = selectedHabit === 'all' ? habits.filter((habit) => habit.status !== 'archived') : habits.filter((habit) => habit.id === selectedHabit)
  const dayRecords = completions.filter((item) => item.scheduledDate === selectedDate && (selectedHabit === 'all' || item.habitId === selectedHabit))
  const selectedHabitData = habits.find((habit) => habit.id === selectedHabit)
  const selectedRecords = useMemo(() => {
    const records = visibleHabits.map((habit) => {
      const completion = completions.find((item) => item.habitId === habit.id && item.scheduledDate === selectedDate)
      return { habit, completion, state: getHabitDayState(habit, selectedDate, todayKey, completion, profile?.timezone) }
    })
    return records
  }, [visibleHabits, completions, selectedDate, todayKey, profile?.timezone])

  const moveMonth = (amount: number) => {
    const next = new Date(Date.UTC(year, monthIndex + amount, 1, 12))
    setMonth(next)
    setSelectedDate(makeDateKey(next.getUTCFullYear(), next.getUTCMonth(), Math.min(1, monthDays)))
  }

  const dateSummary = (dateKey: string) => {
    const tracked = visibleHabits.map((habit) => {
      const completion = completions.find((item) => item.habitId === habit.id && item.scheduledDate === dateKey)
      return getHabitDayState(habit, dateKey, todayKey, completion, profile?.timezone)
    })
    if (!tracked.some((status) => !['not-scheduled', 'paused'].includes(status))) return 'unscheduled'
    if (tracked.some((status) => status === 'missed')) return 'missed'
    if (tracked.some((status) => status === 'skipped')) return 'skipped'
    if (tracked.some((status) => status === 'partially-completed')) return 'partial'
    if (tracked.some((status) => status === 'completed')) return 'completed'
    return dateKey > todayKey ? 'future' : 'scheduled'
  }

  const dayNames = Array.from({ length: 7 }, (_, index) =>
    new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, index + 7, 12))),
  )

  return (
    <div className="page calendar-page">
      <header className="page-head">
        <p className="eyebrow">History</p>
        <h1 className="page-title">Your habit calendar</h1>
        <p className="page-head__sub m-hide">Days you planned, actions you logged. Unscheduled days stay quiet.</p>
      </header>
      <Card radius="lg" padding="lg" className="calendar-card">
        <div className="calendar-toolbar">
          <Button variant="ghost" size="sm" aria-label="Previous month" onClick={() => moveMonth(-1)}><ChevronLeft size={18} /></Button>
          <h2 className="section-title">{monthLabel}</h2>
          <Button variant="ghost" size="sm" aria-label="Next month" disabled={makeDateKey(year, monthIndex, 1) >= todayKey.slice(0, 7) + '-01'} onClick={() => moveMonth(1)}><ChevronRight size={18} /></Button>
        </div>
        <label className="data-field calendar-filter">
          <span>Show history for</span>
          <select value={selectedHabit} onChange={(event) => setSelectedHabit(event.target.value)}>
            <option value="all">All habits</option>
            {habits.map((habit) => <option key={habit.id} value={habit.id}>{habit.name}{habit.status === 'archived' ? ' (archived)' : ''}</option>)}
          </select>
        </label>
        <div className="calendar-grid" role="grid" aria-label={monthLabel}>
          {dayNames.map((name, index) => <div className="calendar-weekday" role="columnheader" key={`${name}-${index}`}>{name}</div>)}
          {Array.from({ length: firstWeekday }, (_, index) => <span className="calendar-blank" aria-hidden="true" key={`blank-${index}`} />)}
          {Array.from({ length: monthDays }, (_, index) => {
            const day = index + 1
            const dateKey = makeDateKey(year, monthIndex, day)
            const state = dateSummary(dateKey)
            return (
              <button
                key={dateKey}
                type="button"
                className="calendar-day"
                data-state={state}
                data-selected={dateKey === selectedDate}
                disabled={dateKey > todayKey}
                aria-label={`${new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(`${dateKey}T12:00:00Z`))}: ${statusLabel(state)}`}
                aria-pressed={dateKey === selectedDate}
                onClick={() => setSelectedDate(dateKey)}
              >
                <span>{day}</span>
                <span className="calendar-day__mark" aria-hidden="true" />
              </button>
            )
          })}
        </div>
        <div className="calendar-legend" aria-label="Calendar legend">
          {['completed', 'partial', 'missed', 'skipped', 'unscheduled'].map((state) => <span key={state}><i data-state={state} />{statusLabel(state)}</span>)}
        </div>
      </Card>
      <Card radius="lg" padding="lg" className="calendar-records">
        <p className="eyebrow">{new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(`${selectedDate}T12:00:00Z`))}</p>
        <h2 className="section-title">{(() => { const kept = selectedRecords.filter((record) => record.state === 'completed' || record.state === 'partially-completed').length; return `${kept} ${kept === 1 ? 'habit' : 'habits'} kept` })()}</h2>
        {selectedRecords.length ? (
          <ul className="calendar-record-list">
            {selectedRecords.map(({ habit, completion, state }) => (
              <li key={habit.id}>
                <div><strong>{habit.name}</strong><span>{completion?.completedAt ? `Logged ${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(completion.completedAt))}` : habit.minimumAction}</span></div>
                <Badge tone={state === 'completed' ? 'success' : state === 'missed' ? 'warning' : 'neutral'}>{statusLabel(state)}</Badge>
                {completion?.notes && <p>{completion.notes}</p>}
              </li>
            ))}
          </ul>
        ) : <p className="page-footnote">No habit records exist for this date yet. Nothing has been filled in on your behalf.</p>}
        {selectedHabitData && dayRecords.length === 0 && <p className="page-footnote">No saved completion for {selectedHabitData.name} on this day.</p>}
      </Card>
    </div>
  )
}
