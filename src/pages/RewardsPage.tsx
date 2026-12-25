import { Sparkles } from 'lucide-react'
import { Badge } from '../components/ui/Badge'
import { Card } from '../components/ui/Card'
import { ProgressBar } from '../components/ui/ProgressBar'
import { SectionHeader } from '../components/ui/SectionHeader'
import { CompanionMoment } from '../components/companion/CompanionMoment'
import { RewardCard } from '../components/rewards/RewardCard'
import { REWARDS_MOMENT } from '../data/companion'
import { REWARDS } from '../data/mock'

export function RewardsPage() {
  const unlocked = REWARDS.filter((reward) => reward.unlocked)
  const inProgress = REWARDS.filter((reward) => !reward.unlocked)
  const percent = Math.round((unlocked.length / REWARDS.length) * 100)

  return (
    <div className="page rewards-page">
      <header className="page-head">
        <p className="eyebrow">Rewards</p>
        <h1 className="page-title">Small wins, properly celebrated.</h1>
        <p className="page-head__sub">
          Unlocks are gentle markers that you’ve kept your promises. This Phase 0 collection is sample keepsakes —
          something to look at and feel good about, with nothing to redeem yet.
        </p>
      </header>

      <CompanionMoment
        className="rewards-companion"
        eventTypes={['HABIT_STREAK_MILESTONE', 'PERSONAL_RECORD_ACHIEVED', 'DAILY_PLAN_COMPLETED']}
        mood={REWARDS_MOMENT.mood}
        message={REWARDS_MOMENT.message}
        detail={REWARDS_MOMENT.detail}
        dismissLabel="Dismiss celebration from Momo"
        expandLabel="How do unlocks work?"
      />

      <Card variant="primary" radius="lg" padding="lg" className="collection-strip">
        <div className="collection-strip__text">
          <p className="eyebrow">Your collection</p>
          <h2 className="section-title">
            <span className="tabular">{unlocked.length}</span> of {REWARDS.length} rewards unlocked
          </h2>
          <p className="collection-strip__desc">
            Kept promises become keepsakes. Every unlock marks a moment you chose yourself — even on an ordinary
            day.
          </p>
        </div>
        <div className="collection-strip__progress">
          <ProgressBar
            value={unlocked.length}
            max={REWARDS.length}
            size="md"
            tone="accent"
            label="Collection"
            valueText={`${unlocked.length} / ${REWARDS.length} · ${percent}%`}
          />
          <Badge tone="accent" icon={<Sparkles size={12} />}>
            <span className="tabular">{unlocked.length}</span> quiet wins to be proud of
          </Badge>
        </div>
      </Card>

      <section className="section-stack" aria-labelledby="rewards-unlocked-title">
        <SectionHeader
          id="rewards-unlocked-title"
          eyebrow="Collected"
          title="Unlocked rewards"
          description="Yours to keep — small reminders of weeks you showed up for yourself."
        />
        <div className="reward-grid">
          {unlocked.map((reward) => (
            <RewardCard key={reward.id} reward={reward} />
          ))}
        </div>
      </section>

      <section className="section-stack" aria-labelledby="rewards-progress-title">
        <SectionHeader
          id="rewards-progress-title"
          eyebrow="Growing"
          title="On the way"
          description="The next three are closer than they look. Progress is based on the same sample streak and focus blocks shown elsewhere."
        />
        <div className="reward-grid">
          {inProgress.map((reward) => (
            <RewardCard key={reward.id} reward={reward} />
          ))}
        </div>
      </section>

      <p className="page-footnote">
        Rewards are illustrative sample keepsakes in Phase 0. Real unlocks, redemption and sharing arrive in a later
        phase.
      </p>
    </div>
  )
}
