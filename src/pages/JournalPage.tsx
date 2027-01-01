import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { JournalCanvasEditor } from '../components/JournalCanvasEditor'
import type { JournalCanvasEditorHandle } from '../components/JournalCanvasEditor'
import { MobileJournalStream } from '../components/MobileJournalStream'
import type { MobileJournalStreamHandle } from '../components/MobileJournalStream'
import type {
  JournalCanvasDocument,
  JournalEntry,
  JournalImageElement,
  JournalScope,
  JournalTextElement,
} from '../types'
import { loadJournalImage, makeInitialJournalCanvas } from '../services/journalCanvasService'
import { useReflections } from '../hooks/useReflections'
import { getMonthDays, parseDateKey, todayKey } from '../utils'

function monthOf(date: string): string {
  return date.slice(0, 7)
}

function reviewPeriod(entry: JournalEntry): { scope: JournalScope; periodKey: string } {
  const scope = entry.scope ?? 'daily'
  return {
    scope,
    periodKey: entry.periodKey ?? (scope === 'monthly' ? monthOf(entry.date) : entry.date),
  }
}

function reviewText(entry: JournalEntry): string[] {
  const canvasText = entry.canvas?.elements
    .filter((element): element is JournalTextElement => element.type === 'text')
    .map((element) => element.text.trim())
    .filter(Boolean) ?? []
  const text = canvasText.length > 0
    ? canvasText
    : [entry.freeform, entry.morningIntent, entry.eveningReflection, entry.gratitude]
      .map((value) => value?.trim() ?? '')
      .filter(Boolean)
  return [...new Set(text)]
}

function reviewPhotos(entry: JournalEntry): JournalImageElement[] {
  return entry.canvas?.elements.filter(
    (element): element is JournalImageElement => element.type === 'image',
  ) ?? []
}

function ArchivePhoto({ photo }: { photo: JournalImageElement }) {
  const [src, setSrc] = useState('')

  useEffect(() => {
    let cancelled = false
    let objectUrl = ''
    void loadJournalImage(photo.image).then((result) => {
      if (cancelled) {
        if (result.revoke) URL.revokeObjectURL(result.url)
        return
      }
      if (result.revoke) objectUrl = result.url
      setSrc(result.url)
    }).catch((error: unknown) => {
      console.warn('[journal] archive thumbnail unavailable', error)
    })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [photo.image])

  return src
    ? <img className="journal-history-thumb" src={src} alt={photo.caption || photo.alt} />
    : <span className="journal-history-thumb journal-history-thumb-empty" aria-label="Photo preview unavailable" />
}

function JournalArchivePanel({
  journal,
  activeMonth,
  activeDate,
  onSelectDate,
  onOpenReview,
}: {
  journal: JournalEntry[]
  activeMonth: string
  activeDate: string
  onSelectDate: (date: string) => void
  onOpenReview: () => void
}) {
  const [month, setMonth] = useState(activeMonth)
  useEffect(() => setMonth(activeMonth), [activeMonth])

  const [year, monthNumber] = month.split('-').map(Number)
  const dates = useMemo(() => getMonthDays(year, monthNumber - 1), [monthNumber, year])
  const firstDayOffset = (parseDateKey(dates[0]).getDay() + 6) % 7
  const cells: Array<string | null> = [...Array.from({ length: firstDayOffset }, () => null), ...dates]
  const monthEntries = journal.filter((entry) => {
    const period = reviewPeriod(entry)
    return period.scope === 'monthly'
      ? period.periodKey === month
      : monthOf(period.periodKey) === month
  }).sort((a, b) => reviewPeriod(b).periodKey.localeCompare(reviewPeriod(a).periodKey))
  const entryDates = new Set(monthEntries.filter((entry) => reviewPeriod(entry).scope === 'daily').map((entry) => reviewPeriod(entry).periodKey))
  const monthLabel = parseDateKey(`${month}-01`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

  const changeMonth = (delta: number) => {
    const [activeYear, activeMonth] = month.split('-').map(Number)
    const date = new Date(activeYear, activeMonth - 1 + delta, 1)
    setMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`)
  }

  return (
    <aside className="journal-history-pane hidden md:flex">
      <div className="journal-history-heading">
        <p>YOUR JOURNAL</p>
        <h2>Collected days</h2>
      </div>
      <section className="journal-history-calendar" aria-label={`${monthLabel} journal calendar`}>
        <div className="journal-history-month">
          <button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft size={15} /></button>
          <h3>{monthLabel}</h3>
          <button type="button" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight size={15} /></button>
        </div>
        <div className="journal-history-days">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}
          {cells.map((date, index) => date ? (
            <button
              key={date}
              type="button"
              aria-current={date === activeDate ? 'date' : undefined}
              data-has-entry={entryDates.has(date)}
              onClick={() => onSelectDate(date)}
            >
              {Number(date.slice(-2))}
            </button>
          ) : <span key={`empty-${index}`} />)}
        </div>
      </section>

      <section className="journal-month-summary">
        <div>
          <span>Pages this month</span>
          <strong>{monthEntries.length}</strong>
        </div>
        <button type="button" onClick={onOpenReview}>Monthly review <ChevronRight size={13} /></button>
      </section>

      <section className="journal-history-list">
        <div className="journal-history-list-heading">
          <h3>Recent entries</h3>
          <span>{monthEntries.length}</span>
        </div>
        {monthEntries.length > 0 ? monthEntries.slice(0, 12).map((historyEntry) => {
          const period = reviewPeriod(historyEntry)
          const photos = reviewPhotos(historyEntry)
          const date = period.scope === 'daily' ? period.periodKey : `${period.periodKey}-01`
          const text = reviewText(historyEntry)[0]
          return (
            <button
              key={`${period.scope}:${period.periodKey}`}
              type="button"
              className="journal-history-entry"
              onClick={() => onSelectDate(date)}
            >
              <span className="journal-history-entry-date">{period.scope === 'daily' ? period.periodKey.slice(-2) : 'M'}<small>{period.scope === 'daily' ? 'DAY' : 'MONTH'}</small></span>
              <span className="journal-history-entry-copy">
                <strong>{period.scope === 'daily' ? parseDateKey(date).toLocaleDateString(undefined, { weekday: 'short' }) : monthLabel}</strong>
                <span>{text || historyEntry.mood || 'A page saved'}</span>
                {photos.length > 0 && <span className="journal-history-photos">{photos.slice(0, 3).map((photo) => <ArchivePhoto key={photo.id} photo={photo} />)}</span>}
              </span>
            </button>
          )
        }) : (
          <p className="journal-history-empty">Saved pages from this month will appear here.</p>
        )}
      </section>
    </aside>
  )
}

function JournalPage() {
  const { journal, saveJournal, user } = useApp()
  const [scope, setScope] = useState<JournalScope>('daily')
  const [dailyDate, setDailyDate] = useState(todayKey())
  const [monthlyPeriod, setMonthlyPeriod] = useState(monthOf(todayKey()))
  const [reviewOpen, setReviewOpen] = useState(false)
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches,
  )
  const [mobileCanvasOverride, setMobileCanvasOverride] = useState(false)
  const canvasRef = useRef<JournalCanvasEditorHandle>(null)
  const streamRef = useRef<MobileJournalStreamHandle>(null)
  const periodKey = scope === 'daily' ? dailyDate : monthlyPeriod
  const reflectionDate = scope === 'daily' ? dailyDate : `${monthlyPeriod}-01`
  const reviewMonth = monthOf(reflectionDate)
  const reflections = useReflections(reflectionDate)
  const showMobileStream = isMobileViewport && !mobileCanvasOverride

  const entry = useMemo(() => {
    const byScope = journal.find((item) => item.scope === scope && item.periodKey === periodKey)
    if (byScope) return byScope
    const stableId = `journal-${scope}-${periodKey}`
    const byId = journal.find((item) => item.id === stableId)
    if (byId) return byId
    if (scope === 'daily') {
      return journal.find((item) => item.date === periodKey && item.scope !== 'monthly' && !item.periodKey)
    }
    return undefined
  }, [journal, periodKey, scope])

  const legacyText = scope === 'monthly' ? reflections.quote?.text ?? '' : ''
  const initialDocument = useMemo(
    () => makeInitialJournalCanvas(entry, legacyText),
    [entry, legacyText],
  )

  const saveJournalRecord = useCallback(async (
    saveScope: JournalScope,
    savePeriod: string,
    canvas: JournalCanvasDocument,
    metadata?: Pick<JournalEntry, 'mood' | 'energy'>,
  ) => {
    const current = journal.find((item) => item.scope === saveScope && item.periodKey === savePeriod)
      ?? journal.find((item) => item.id === `journal-${saveScope}-${savePeriod}`)
      ?? (saveScope === 'daily'
        ? journal.find((item) => item.date === savePeriod && item.scope !== 'monthly' && !item.periodKey)
        : undefined)
    const now = new Date().toISOString()
    const nextEntry: JournalEntry = {
      ...(current ?? {
        id: `journal-${saveScope}-${savePeriod}`,
        date: saveScope === 'daily' ? savePeriod : `${savePeriod}-01`,
        createdAt: now,
      }),
      ...(metadata?.mood ? { mood: metadata.mood } : {}),
      ...(metadata?.energy ? { energy: metadata.energy } : {}),
      scope: saveScope,
      periodKey: savePeriod,
      canvas,
      updatedAt: now,
    }
    await saveJournal(nextEntry)
  }, [journal, saveJournal])

  const flushCurrentView = useCallback(async () => {
    const result = showMobileStream
      ? await streamRef.current?.flush()
      : await canvasRef.current?.flush()
    return result !== false
  }, [showMobileStream])

  useEffect(() => {
    const breakpoint = window.matchMedia('(max-width: 767px)')
    const updateViewport = (event: MediaQueryListEvent) => {
      if (event.matches === isMobileViewport) return
      void flushCurrentView().then((saved) => {
        if (saved && breakpoint.matches === event.matches) setIsMobileViewport(event.matches)
      })
    }
    breakpoint.addEventListener('change', updateViewport)
    return () => breakpoint.removeEventListener('change', updateViewport)
  }, [flushCurrentView, isMobileViewport])

  const changeScope = async (nextScope: JournalScope) => {
    if (nextScope === scope || !(await flushCurrentView())) return
    setScope(nextScope)
  }

  const changePeriod = async (nextPeriod: string) => {
    if (!nextPeriod || !(await flushCurrentView())) return
    if (scope === 'daily') setDailyDate(nextPeriod)
    else setMonthlyPeriod(nextPeriod)
  }

  const openCanvasView = async () => {
    if (await flushCurrentView()) setMobileCanvasOverride(true)
  }

  const returnToStream = async () => {
    if (await flushCurrentView()) setMobileCanvasOverride(false)
  }

  const selectArchiveDate = async (date: string) => {
    if (!(await flushCurrentView())) return
    setScope('daily')
    setDailyDate(date)
  }

  const reviewEntries = useMemo(() => {
    const entriesByPeriod = new Map<string, JournalEntry>()
    for (const candidate of journal) {
      const period = reviewPeriod(candidate)
      const belongsToMonth = period.scope === 'monthly'
        ? period.periodKey === reviewMonth
        : monthOf(period.periodKey) === reviewMonth
      if (!belongsToMonth) continue
      const key = `${period.scope}:${period.periodKey}`
      const previous = entriesByPeriod.get(key)
      if (!previous || candidate.updatedAt >= previous.updatedAt) entriesByPeriod.set(key, candidate)
    }
    return [...entriesByPeriod.values()].sort((a, b) => {
      const aPeriod = reviewPeriod(a)
      const bPeriod = reviewPeriod(b)
      return aPeriod.periodKey.localeCompare(bPeriod.periodKey)
        || aPeriod.scope.localeCompare(bPeriod.scope)
    })
  }, [journal, reviewMonth])

  const reviewHighlights = [...reflections.monthHighlights].reverse()

  return (
    <div className="journal-page-shell pb-28">
      {showMobileStream ? (
        <MobileJournalStream
          key={`${scope}-${periodKey}`}
          ref={streamRef}
          scope={scope}
          periodKey={periodKey}
          initialDocument={initialDocument}
          entry={entry}
          userId={user?.uid ?? null}
          onChangeScope={changeScope}
          onChangePeriod={changePeriod}
          onMonthlyReview={() => setReviewOpen(true)}
          onOpenCanvas={() => void openCanvasView()}
          onSave={saveJournalRecord}
        />
      ) : (
        <div className="journal-split-layout">
          <JournalArchivePanel
            journal={journal}
            activeMonth={reviewMonth}
            activeDate={dailyDate}
            onSelectDate={(date) => void selectArchiveDate(date)}
            onOpenReview={() => setReviewOpen(true)}
          />
          <div className="journal-main-pane space-y-5">
          {isMobileViewport && (
            <button type="button" className="mobile-stream-toggle" onClick={() => void returnToStream()}>
              Return to journal stream
            </button>
          )}
          <header className="journal-page-header">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--text-soft)]">
              A page of your own
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-[var(--text)]">What&apos;s on your mind?</h1>
            <p className="mt-2 max-w-[42ch] text-sm leading-relaxed text-[var(--text-muted)]">
              How was your day—or anything else worth keeping.
            </p>
          </header>

          <section className="journal-period-controls" aria-label="Journal period">
            <div className="journal-scope-switch" role="group" aria-label="Journal scope">
              <button
                type="button"
                aria-pressed={scope === 'daily'}
                className={scope === 'daily' ? 'is-selected' : ''}
                onClick={() => void changeScope('daily')}
              >
                Daily
              </button>
              <button
                type="button"
                aria-pressed={scope === 'monthly'}
                className={scope === 'monthly' ? 'is-selected' : ''}
                onClick={() => void changeScope('monthly')}
              >
                Monthly
              </button>
            </div>
            <label className="journal-period-picker">
              <span>{scope === 'daily' ? 'Day' : 'Month'}</span>
              <input
                type={scope === 'daily' ? 'date' : 'month'}
                value={periodKey}
                onChange={(event) => void changePeriod(event.target.value)}
              />
            </label>
            <button type="button" className="journal-review-button" onClick={() => setReviewOpen(true)}>
              Monthly Review
            </button>
          </section>

          <JournalCanvasEditor
            key={`${scope}-${periodKey}`}
            ref={canvasRef}
            scope={scope}
            periodKey={periodKey}
            initialDocument={initialDocument}
            initialMood={entry?.mood}
            initialEnergy={entry?.energy}
            userId={user?.uid ?? null}
            highlights={reflections.monthHighlights}
            onSave={saveJournalRecord}
          />
          </div>
        </div>
      )}

      {reviewOpen && (
        <div className="journal-review-backdrop" role="presentation" onClick={() => setReviewOpen(false)}>
          <section
            className="journal-review-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="journal-review-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--text-soft)]">{reviewMonth}</p>
                <h2 id="journal-review-title" className="mt-1 font-display text-xl text-[var(--text)]">Monthly Review</h2>
              </div>
              <button type="button" className="journal-review-close" aria-label="Close monthly review" onClick={() => setReviewOpen(false)}>×</button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
              A small collection of pages and moments you chose to keep.
            </p>
            <div className="mt-4 max-h-[55vh] space-y-4 overflow-y-auto">
              <section className="journal-review-section">
                <h3>Journal pages</h3>
                {reviewEntries.map((reviewEntry) => {
                  const period = reviewPeriod(reviewEntry)
                  const texts = reviewText(reviewEntry)
                  const photos = reviewPhotos(reviewEntry)
                  const hasMetadata = Boolean(reviewEntry.mood || reviewEntry.energy)
                  if (texts.length === 0 && photos.length === 0 && !hasMetadata) return null
                  return (
                    <article
                      key={`${period.scope}:${period.periodKey}`}
                      className="journal-review-entry"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <time>{period.periodKey}</time>
                        <span>{period.scope === 'daily' ? 'Daily' : 'Monthly'}</span>
                      </div>
                      {texts.map((text, index) => <p key={`${period.periodKey}-text-${index}`}>{text}</p>)}
                      {photos.map((photo) => (
                        <p key={photo.id} className="journal-review-attachment">
                          Photo · {photo.caption?.trim() || photo.alt}
                        </p>
                      ))}
                      {hasMetadata && (
                        <p className="journal-review-mood">
                          {[reviewEntry.mood, reviewEntry.energy ? `${reviewEntry.energy} energy` : ''].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </article>
                  )
                })}
                {reviewEntries.every((reviewEntry) =>
                  reviewText(reviewEntry).length === 0
                  && reviewPhotos(reviewEntry).length === 0
                  && !reviewEntry.mood
                  && !reviewEntry.energy,
                ) && <p className="journal-review-empty">Journal pages saved this month will gather here.</p>}
              </section>
              <section className="journal-review-section">
                <h3>Highlights</h3>
                {reviewHighlights.map((highlight) => (
                  <article key={`${highlight.date}-${highlight.text}`} className="journal-review-highlight">
                    <time>{highlight.date}</time>
                    <p>{highlight.text}</p>
                  </article>
                ))}
                {reviewHighlights.length === 0 && (
                  <p className="journal-review-empty">Highlights saved during the month will gather here.</p>
                )}
              </section>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

export default JournalPage
