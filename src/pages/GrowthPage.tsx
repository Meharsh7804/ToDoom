import { useMemo, useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  Flame,
  Minus,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { Badge } from '../components/ui/Badge'
import { ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { MilestoneCard } from '../components/ui/MilestoneCard'
import { SectionHeader } from '../components/ui/SectionHeader'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { StatCard } from '../components/ui/StatCard'
import { CompanionMoment } from '../components/companion/CompanionMoment'
import { GROWTH_MOMENT } from '../data/companion'
import {
  CONSISTENCY_SERIES,
  GROWTH_INSIGHTS,
  GROWTH_STATS,
  average,
  type ConsistencyRange,
} from '../data/mock'
import { useNow } from '../hooks/useNow'

/** Weekday labels for the 7-day window ending today (recent) or a week earlier (previous). */
function seriesLabels(range: ConsistencyRange, now: Date) {
  const short = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
  const long = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'short' })
  const newestOffset = range === 'recent' ? 0 : 7
  return Array.from({ length: 7 }, (_, index) => {
    const daysAgo = newestOffset + (6 - index)
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo)
    return { short: short.format(date), long: long.format(date) }
  })
}

export function GrowthPage() {
  const now = useNow()
  const [range, setRange] = useState<ConsistencyRange>('recent')

  const recentAvg = average(CONSISTENCY_SERIES.recent)
  const previousAvg = average(CONSISTENCY_SERIES.previous)
  const delta = recentAvg - previousAvg

  const values = CONSISTENCY_SERIES[range]
  const currentAvg = average(values)
  const labels = useMemo(() => seriesLabels(range, now), [range, now])
  const rangeLabel = range === 'recent' ? 'Last 7 days' : 'Previous 7 days'
  const chartAria = `${rangeLabel} daily consistency: ${labels
    .map((label, index) => `${label.long}, ${values[index]}%`)
    .join('; ')}.`

  const deltaBadge =
    delta > 0
      ? { tone: 'success' as const, icon: <TrendingUp size={12} />, label: `+${delta} pts vs previous week` }
      : delta < 0
        ? { tone: 'error' as const, icon: <TrendingDown size={12} />, label: `${delta} pts vs previous week` }
        : { tone: 'neutral' as const, icon: <Minus size={12} />, label: 'Level with previous week' }

  return (
    <div className="page growth-page">
      <header className="page-head">
        <p className="eyebrow">Growth</p>
        <h1 className="page-title">See how far you’ve come.</h1>
        <p className="page-head__sub">
          A calm look at your consistency, your strongest windows and the milestones ahead. These are sample
          insights for Phase 0 — gentle patterns, never a grade.
        </p>
      </header>

      <div className="growth-stats">
        <StatCard
          label="Consistency"
          tone="primary"
          icon={<TrendingUp size={15} />}
          value={
            <>
              {GROWTH_STATS.consistency}
              <span className="stat-unit">%</span>
            </>
          }
          trend={deltaBadge}
          hint={`${GROWTH_STATS.periodLabel} · ${GROWTH_STATS.habitsKept} of ${GROWTH_STATS.habitsPlanned} habits kept`}
        />
        <StatCard
          label="Current streak"
          icon={<Flame size={15} />}
          value={
            <>
              {GROWTH_STATS.streak}
              <span className="stat-unit"> days</span>
            </>
          }
          hint="Personal best · sample"
        />
        <StatCard
          label="Habits kept"
          tone="accent"
          icon={<CheckCircle2 size={15} />}
          value={
            <>
              {GROWTH_STATS.habitsKept}
              <span className="stat-unit"> / {GROWTH_STATS.habitsPlanned}</span>
            </>
          }
          hint="About five of six each day"
        />
      </div>

      <div className="growth-grid">
        <Card radius="lg" padding="lg" className="growth-chart">
          <div className="growth-chart__head">
            <div className="growth-chart__title">
              <p className="eyebrow">Consistency</p>
              <h2 className="section-title">Daily follow-through</h2>
            </div>
            <SegmentedControl
              ariaLabel="Choose a week to compare"
              value={range}
              onChange={(value) => setRange(value as ConsistencyRange)}
              options={[
                { value: 'recent', label: 'Last 7 days' },
                { value: 'previous', label: 'Previous 7 days' },
              ]}
            />
          </div>

          <div className="growth-chart__summary">
            <span className="growth-chart__avg tabular">{currentAvg}%</span>
            <span className="growth-chart__avg-label">daily average · {rangeLabel.toLowerCase()}</span>
            <Badge tone={deltaBadge.tone} icon={deltaBadge.icon} size="sm">
              {deltaBadge.label}
            </Badge>
          </div>

          <div className="growth-chart__plot" role="img" aria-label={chartAria}>
            {values.map((value, index) => (
              <div
                key={labels[index].long}
                className="growth-bar"
                data-highlight={range === 'recent' && index === values.length - 1 ? 'true' : 'false'}
                title={`${labels[index].long}: ${value}%`}
              >
                <span className="growth-bar__value tabular">{value}%</span>
                <span className="growth-bar__track">
                  <span className="growth-bar__fill" style={{ height: `${value}%` }} />
                </span>
                <span className="growth-bar__day">{labels[index].short}</span>
              </div>
            ))}
          </div>

          <p className="growth-chart__note">
            Share of scheduled habits kept each day · highlighted bar is today · illustrative sample data
          </p>
        </Card>

        <aside className="growth-side" aria-label="Next milestone">
          <MilestoneCard
            action={
              <ButtonLink to="/rewards" variant="soft" size="sm" iconRight={<ArrowRight size={15} />}>
                View rewards
              </ButtonLink>
            }
          />
        </aside>
      </div>

      <section className="section-stack" aria-labelledby="growth-insights-title">
        <SectionHeader
          id="growth-insights-title"
          eyebrow="Patterns"
          title="What’s worth noticing"
          description="Three gentle observations from the last 30 days of sample data — no judgement, just patterns you can use."
        />
        <CompanionMoment
          className="growth-companion"
          mood={GROWTH_MOMENT.mood}
          message={GROWTH_MOMENT.message}
          detail={GROWTH_MOMENT.detail}
          dismissLabel="Dismiss growth note from Momo"
          expandLabel="Why does that matter?"
        />
        <div className="insights-grid">
          {GROWTH_INSIGHTS.map((insight) => {
            const Icon = insight.icon
            return (
              <Card key={insight.id} as="article" padding="md" className="insight-card">
                <div className="insight-card__top">
                  <span
                    className={`insight-card__icon tile-tone tile-tone--${insight.tone}`}
                    aria-hidden="true"
                  >
                    <Icon size={17} strokeWidth={2} />
                  </span>
                  <p className="eyebrow">{insight.label}</p>
                </div>
                <h3 className="insight-card__value">{insight.value}</h3>
                <p className="insight-card__detail">{insight.detail}</p>
              </Card>
            )
          })}
        </div>
      </section>
    </div>
  )
}
