import { Clock3 } from 'lucide-react'
import type { FocusTask } from '../../data/mock'
import { Badge } from '../ui/Badge'
import { CheckButton } from '../ui/CheckButton'

interface TaskCardProps {
  task: FocusTask
  onToggle: (id: string) => void
  className?: string
}

export function TaskCard({ task, onToggle, className }: TaskCardProps) {
  return (
    <div
      className={['task-card', className ?? ''].filter(Boolean).join(' ')}
      data-completed={task.completed ? 'true' : 'false'}
    >
      <CheckButton
        checked={task.completed}
        onChange={() => onToggle(task.id)}
        label={task.title}
        size="sm"
        className="task-card__check"
      />
      <div className="task-card__body">
        <p className="task-card__title">{task.title}</p>
        <div className="task-card__meta">
          <span className="task-card__estimate">
            <Clock3 size={12} aria-hidden="true" />
            {task.estimate}
          </span>
          <Badge tone="neutral" size="sm">
            {task.tag}
          </Badge>
        </div>
      </div>
    </div>
  )
}
