import { useMemo, useState } from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { buildHabitScorecard, buildIdentityRoster, buildOverallHeatmap, buildPlateauSeries, filterScorecard } from '../services/analyticsEngine'
import type { AuditRating } from '../types'
import { useApp } from '../context/AppContext'
import { todayKey } from '../utils'
import { MonthlyHighlightsCalendar } from '../components/MonthlyHighlightsCalendar'
import { ContributionHeatmap } from '../components/ContributionHeatmap'

const FILTERS: { value: AuditRating | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'positive', label: '+ Keep' },
  { value: 'neutral', label: '= Neutral' },
  { value: 'negative', label: '- Redesign' },
]

function AnalyticsPage() {
  const { habits, logs } = useApp()
  const [rating, setRating] = useState<AuditRating | 'all'>('all')
  const today = todayKey()
  const identities = useMemo(() => buildIdentityRoster(habits, logs, 30, today), [habits, logs, today])
  const plateau = useMemo(() => buildPlateauSeries(logs, 90, today), [logs, today])
  const heatmap = useMemo(() => buildOverallHeatmap(habits, logs, 112, today), [habits, logs, today])
  const scorecard = useMemo(() => filterScorecard(buildHabitScorecard(habits, logs, today), rating), [habits, logs, today, rating])
  const ratingSymbol: Record<AuditRating, string> = { positive: '+', neutral: '=', negative: '-' }

  return (
    <div className="analytics-dashboard grid grid-cols-1 gap-5 pb-8 md:grid-cols-2 xl:grid-cols-3">
      <header className="md:col-span-2 xl:col-span-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--text-soft)]">Patterns over time</p>
        <h1 className="mt-1 font-display text-2xl font-semibold text-[var(--text)]">Analytics & audit</h1>
        <p className="mt-1 text-[13px] text-[var(--text-muted)]">Measure the votes, not just the streaks.</p>
      </header>

      <section className="editorial-panel analytics-plateau md:col-span-2 xl:col-span-3">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--text)]">Cumulative votes</h2>
            <p className="text-[11px] text-[var(--text-soft)]">The plateau is quiet progress before the curve turns.</p>
          </div>
          {plateau.thresholdDate && (
            <span className="rounded-full border border-[var(--accent-line)] px-3 py-1.5 font-mono text-[9px] text-[var(--accent)]">
              Inflection · {plateau.thresholdDate} · {plateau.thresholdVotes} votes
            </span>
          )}
        </div>
        <div className="h-[230px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={plateau.points} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" tickFormatter={(date: string) => date.slice(5)} minTickGap={24} tick={{ fill: 'var(--text-soft)', fontSize: 10 }} />
              <YAxis allowDecimals={false} tick={{ fill: 'var(--text-soft)', fontSize: 10 }} />
              <Tooltip
                contentStyle={{ background: 'var(--bg-elev)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12 }}
                labelFormatter={(label) => `Date · ${label}`}
                formatter={(value, name) => [value, name === 'cumulative' ? 'Identity votes' : '2-minute votes']}
              />
              {plateau.thresholdDate && (
                <ReferenceLine x={plateau.thresholdDate} stroke="#e7b96f" strokeDasharray="4 4" />
              )}
              <Line type="monotone" dataKey="cumulative" name="cumulative" stroke="var(--accent)" strokeWidth={2.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-[10px] text-[var(--text-soft)]">
          {plateau.points.reduce((sum, point) => sum + point.twoMinuteVotes, 0)} of {plateau.points.at(-1)?.cumulative ?? 0} recent votes came from the 2-minute gateway.
        </p>
      </section>

      <section className="editorial-panel analytics-roster">
        <div className="mb-4">
          <h2 className="font-display text-lg font-semibold text-[var(--text)]">Identity roster</h2>
          <p className="text-[11px] text-[var(--text-soft)]">Consistency is votes earned against scheduled opportunities over the last 30 days.</p>
        </div>
        <div className="space-y-3">
          {identities.map((identity) => (
            <div key={identity.identityStatement} className="border-b border-[var(--border-subtle)] py-3 first:pt-0 last:border-0">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 flex-1 text-[13px] font-medium text-[var(--text)]">{identity.identityStatement}</p>
                <span className="whitespace-nowrap text-[11px] font-semibold text-[var(--accent)]">{identity.totalVotes} votes</span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-elev-2)]">
                  <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${identity.consistency}%` }} />
                </div>
                <span className="w-10 text-right text-[10px] text-[var(--text-muted)]">{identity.consistency}%</span>
              </div>
              <p className="mt-1 text-[10px] text-[var(--text-soft)]">{identity.windowVotes} votes in last 30 days</p>
            </div>
          ))}
          {identities.length === 0 && <p className="rounded-xl border border-dashed border-[var(--border)] p-4 text-[12px] text-[var(--text-soft)]">Identity votes will appear here as you check in.</p>}
        </div>
      </section>

      <section className="editorial-panel analytics-heatmap">
        <div className="mb-4">
          <h2 className="font-display text-lg font-semibold text-[var(--text)]">Contribution heatmap</h2>
          <p className="text-[11px] text-[var(--text-soft)]">A quieter view of the days you showed up.</p>
        </div>
        <ContributionHeatmap cells={heatmap} weeks={16} />
      </section>

      <section className="editorial-panel analytics-scorecard">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--text)]">Habit scorecard</h2>
            <p className="text-[11px] text-[var(--text-soft)]">Keep what helps, redesign what doesn't.</p>
          </div>
          <div className="flex flex-wrap gap-1.5" aria-label="Filter scorecard">
            {FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                aria-pressed={rating === filter.value}
                onClick={() => setRating(filter.value)}
                className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-medium ${
                  rating === filter.value
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border)] text-[var(--text-muted)]'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
        <div className="divide-y divide-[var(--border-subtle)]">
          {scorecard.map((entry) => (
            <div key={entry.habit.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <span
                title={`${entry.rating} habit`}
                className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                  entry.rating === 'positive'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : entry.rating === 'negative'
                      ? 'bg-[#e7b96f]/15 text-[#e7b96f]'
                      : 'bg-[var(--bg-elev-2)] text-[var(--text-muted)]'
                }`}
              >
                {ratingSymbol[entry.rating]}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-[var(--text)]">{entry.habit.name}</p>
                {entry.isRecoverySlot && <p className="text-[10px] text-[#e7b96f]">Protect momentum today</p>}
              </div>
              <div className="text-right">
                <p className="text-[11px] font-semibold text-[var(--text)]">{entry.votes} votes</p>
                <p className="text-[10px] text-[var(--text-soft)]">{entry.currentStreak} day streak</p>
              </div>
            </div>
          ))}
          {scorecard.length === 0 && <p className="py-3 text-[12px] text-[var(--text-soft)]">No habits match this scorecard filter.</p>}
        </div>
      </section>

      <div className="md:col-span-2 xl:col-span-3">
        <MonthlyHighlightsCalendar />
      </div>
    </div>
  )
}

export default AnalyticsPage
