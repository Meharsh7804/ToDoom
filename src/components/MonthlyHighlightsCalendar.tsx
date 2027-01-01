import { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useReflections } from '../hooks/useReflections'
import { buildOverallHeatmap } from '../services/analyticsEngine'
import { getMonthDays, parseDateKey, todayKey } from '../utils'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function previousMonth(month: string, offset: number): string {
  const [year, monthNumber] = month.split('-').map(Number)
  const date = new Date(year, monthNumber - 1 + offset, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function MonthlyHighlightsCalendar() {
  const { habits, logs, settings } = useApp()
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(todayKey().slice(0, 7))
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const reflections = useReflections(`${month}-01`)
  const [year, monthNumber] = month.split('-').map(Number)
  const dates = useMemo(() => getMonthDays(year, monthNumber - 1), [monthNumber, year])
  const heatmap = useMemo(
    () => buildOverallHeatmap(habits.filter((habit) => !habit.paused), logs, dates.length, dates[dates.length - 1]),
    [dates, habits, logs],
  )
  const heatByDate = useMemo(() => new Map(heatmap.map((cell) => [cell.date, cell])), [heatmap])
  const highlightsByDate = useMemo(() => {
    const grouped = new Map<string, typeof reflections.monthHighlights>()
    for (const highlight of reflections.monthHighlights) {
      const entries = grouped.get(highlight.date) ?? []
      grouped.set(highlight.date, [...entries, highlight])
    }
    return grouped
  }, [reflections.monthHighlights])
  const firstDayOffset = (parseDateKey(dates[0]).getDay() - settings.weekStartsOn + 7) % 7
  const calendarCells: Array<string | null> = [
    ...Array.from({ length: firstDayOffset }, () => null),
    ...dates,
  ]
  const weekdayLabels = settings.weekStartsOn === 1
    ? [...WEEKDAYS.slice(1), WEEKDAYS[0]]
    : WEEKDAYS
  const selectedHighlights = selectedDate ? highlightsByDate.get(selectedDate) ?? [] : []
  const monthLabel = parseDateKey(`${month}-01`).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  })
  const changeMonth = (offset: number) => {
    setMonth((current) => previousMonth(current, offset))
    setSelectedDate(null)
  }

  return (
    <section className="editorial-panel monthly-highlights">
      <button
        type="button"
        className="monthly-highlights-toggle"
        aria-expanded={open}
        onClick={() => {
          if (!open && !selectedDate) {
            setSelectedDate(reflections.monthHighlights[0]?.date ?? `${month}-01`)
          }
          setOpen((expanded) => !expanded)
        }}
      >
        <span className="flex min-w-0 items-center gap-2">
          <CalendarDays size={16} className="shrink-0 text-[var(--accent)]" />
          <span className="font-display text-lg text-[var(--text)]">Monthly highlights</span>
        </span>
        <span className="font-mono text-[10px] text-[var(--accent)]">{open ? 'Close' : 'Open calendar'}</span>
      </button>
      <p className="mt-1 text-[11px] text-[var(--text-soft)]">
        Select a day to revisit its highlight. Day shades reflect completed habits.
      </p>

      {open && (
        <div className="monthly-calendar">
          <div className="monthly-calendar-heading">
            <button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}>
              <ChevronLeft size={16} />
            </button>
            <h3>{monthLabel}</h3>
            <button type="button" aria-label="Next month" onClick={() => changeMonth(1)}>
              <ChevronRight size={16} />
            </button>
            <input
              type="month"
              aria-label="Choose calendar month"
              value={month}
              onChange={(event) => {
                if (!/^\d{4}-\d{2}$/.test(event.target.value)) return
                setMonth(event.target.value)
                setSelectedDate(null)
              }}
            />
          </div>

          <div className="monthly-calendar-grid" role="group" aria-label={`${monthLabel} highlights calendar`}>
            {weekdayLabels.map((weekday) => (
              <span key={weekday} className="monthly-calendar-weekday">{weekday}</span>
            ))}
            {calendarCells.map((date, index) => {
              if (!date) {
                return <span key={`empty-${index}`} className="monthly-calendar-empty" aria-hidden="true" />
              }
              const day = Number(date.slice(-2))
              const activity = heatByDate.get(date)
              const dayHighlights = highlightsByDate.get(date) ?? []
              const hasHighlight = dayHighlights.length > 0
              const selected = date === selectedDate
              const summary = `${activity?.count ?? 0} of ${activity?.total ?? 0} habits completed`
              const accessibleDate = parseDateKey(date).toLocaleDateString(undefined, {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })
              return (
                <button
                  key={date}
                  type="button"
                  aria-label={`${accessibleDate}; ${summary}${hasHighlight ? '; highlight saved' : ''}`}
                  aria-pressed={selected}
                  aria-current={date === todayKey() ? 'date' : undefined}
                  title={`${summary}${hasHighlight ? ' · Highlight saved' : ''}`}
                  data-level={activity?.level ?? 0}
                  data-has-highlight={hasHighlight}
                  className="monthly-calendar-day"
                  onClick={() => setSelectedDate(date)}
                >
                  {day}
                </button>
              )
            })}
          </div>

          <div className="monthly-calendar-legend">
            <span>Fewer habits</span>
            {[0, 1, 2, 3, 4].map((level) => (
              <span key={level} data-level={level} aria-hidden="true" />
            ))}
            <span>More habits</span>
            <span className="monthly-calendar-dot-key">• Highlight saved</span>
          </div>

          {selectedDate && (
            <section className="monthly-calendar-selection" aria-live="polite">
              <h4>{parseDateKey(selectedDate).toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}</h4>
              {selectedHighlights.length > 0 ? selectedHighlights.map((highlight, index) => (
                <p key={`${highlight.date}-${index}`}>{highlight.text}</p>
              )) : (
                <p className="text-[var(--text-soft)]">No highlight saved for this day.</p>
              )}
            </section>
          )}
        </div>
      )}
    </section>
  )
}
