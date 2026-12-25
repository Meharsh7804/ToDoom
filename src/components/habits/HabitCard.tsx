import { Clock3, Flame } from 'lucide-react'
import type { Habit } from '../../data/mock'
import { Badge } from '../ui/Badge'
import { CheckButton } from '../ui/CheckButton'

interface HabitCardProps {
  habit: Habit
  onToggle: (id: string) => void
  className?: string
}

export function HabitCard({ habit, onToggle, className }: HabitCardProps) {
  const Icon = habit.icon

  return (
    <article
      className={['habit-card', 'card', className ?? ''].filter(Boolean).join(' ')}
      data-completed={habit.completed ? 'true' : 'false'}
    >
      <span className={`habit-card__icon tile-tone tile-tone--${habit.tone}`} aria-hidden="true">
        <Icon size={20} strokeWidth={2} />
      </span>

      <div className="habit-card__body">
        <h3 className="habit-card__title">{habit.title}</h3>
        <p className="habit-card__desc">{habit.description}</p>
        <div className="habit-card__meta">
          <Badge tone="neutral" size="sm">
            {habit.category}
          </Badge>
          <span className="habit-card__meta-item">
            <Clock3 size={12} aria-hidden="true" />
            {habit.timeOfDay} · {habit.duration}
          </span>
          {habit.streak > 0 && (
            <span className="habit-card__streak tabular" title={`${habit.streak}-day streak`}>
              <Flame size={12} aria-hidden="true" />
              {habit.streak}
            </span>
          )}
        </div>
      </div>

      <CheckButton
        checked={habit.completed}
        onChange={() => onToggle(habit.id)}
        label={habit.title}
        className="habit-card__check"
      />
    </article>
  )
}
