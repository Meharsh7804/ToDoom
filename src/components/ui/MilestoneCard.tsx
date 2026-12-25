import type { ReactNode } from 'react'
import { Gift, Trophy } from 'lucide-react'
import { Badge } from './Badge'
import { Card } from './Card'
import { ProgressBar } from './ProgressBar'
import { NEXT_MILESTONE } from '../../data/mock'

interface MilestoneCardProps {
  action?: ReactNode
  className?: string
}

/** The next streak milestone, shared by Home and Growth. */
export function MilestoneCard({ action, className }: MilestoneCardProps) {
  const milestone = NEXT_MILESTONE

  return (
    <Card padding="md" className={['milestone-card', className ?? ''].filter(Boolean).join(' ')}>
      <div className="milestone-card__head">
        <span className="milestone-card__icon tile-tone tile-tone--accent" aria-hidden="true">
          <Trophy size={19} strokeWidth={2} />
        </span>
        <div className="milestone-card__heading">
          <p className="eyebrow">Next milestone</p>
          <h2 className="milestone-card__title">{milestone.title}</h2>
        </div>
      </div>

      <ProgressBar
        value={milestone.current}
        max={milestone.target}
        size="md"
        tone="accent"
        label="Streak progress"
        valueText={`${milestone.current} / ${milestone.target} days`}
      />

      <p className="milestone-card__desc">{milestone.description}</p>

      <div className="milestone-card__foot">
        <Badge tone="accent" icon={<Gift size={12} />}>
          Reward: {milestone.reward}
        </Badge>
        <span className="milestone-card__left tabular">{milestone.daysToGo} days to go</span>
      </div>

      {action && <div className="milestone-card__action">{action}</div>}
    </Card>
  )
}
