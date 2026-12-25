import { Lock } from 'lucide-react'
import type { Reward } from '../../data/mock'
import { Badge } from '../ui/Badge'
import { ProgressBar } from '../ui/ProgressBar'

interface RewardCardProps {
  reward: Reward
  className?: string
}

export function RewardCard({ reward, className }: RewardCardProps) {
  const Icon = reward.icon
  const { unlocked } = reward
  const progress = reward.progress ?? { current: 0, target: 1 }

  return (
    <article
      className={['reward-card', 'card', className ?? ''].filter(Boolean).join(' ')}
      data-unlocked={unlocked ? 'true' : 'false'}
    >
      <div className="reward-card__top">
        <span
          className={`reward-card__medal tile-tone tile-tone--${unlocked ? reward.tone : 'locked'}`}
          aria-hidden="true"
        >
          <Icon size={22} strokeWidth={2} />
          {!unlocked && (
            <span className="reward-card__lock">
              <Lock size={10} strokeWidth={2.8} />
            </span>
          )}
        </span>

        {unlocked ? (
          <Badge tone="success" size="sm" dot>
            Unlocked
          </Badge>
        ) : (
          <Badge tone="neutral" size="sm" icon={<Lock size={11} />}>
            Locked
          </Badge>
        )}
      </div>

      <div className="reward-card__body">
        <h3 className="reward-card__title">{reward.title}</h3>
        <p className="reward-card__desc">{reward.description}</p>
      </div>

      {unlocked ? (
        <div className="reward-card__foot">
          <span className="reward-card__requirement">{reward.requirement}</span>
          <span className="reward-card__date tabular">Unlocked {reward.unlockedOn}</span>
        </div>
      ) : (
        <div className="reward-card__progress">
          <ProgressBar
            value={progress.current}
            max={progress.target}
            size="sm"
            label={reward.remainingLabel ?? 'In progress'}
            valueText={`${progress.current} / ${progress.target}`}
          />
          <p className="reward-card__requirement">{reward.requirement}</p>
        </div>
      )}
    </article>
  )
}
