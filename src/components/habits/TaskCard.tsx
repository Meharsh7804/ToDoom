import { ChevronDown, ChevronUp, Clock3, Pencil, Trash2 } from 'lucide-react'
import type { Task } from '../../domain/habits/types'
import { Badge } from '../ui/Badge'
import { CheckButton } from '../ui/CheckButton'

interface TaskCardProps {
  task: Task
  onToggle: (id: string) => void | Promise<void>
  onEdit?: (task: Task) => void
  onDelete?: (task: Task) => void
  onMove?: (task: Task, direction: -1 | 1) => void
  className?: string
}

export function TaskCard({ task, onToggle, onEdit, onDelete, onMove, className }: TaskCardProps) {
  return (
    <div
      className={['task-card', className ?? ''].filter(Boolean).join(' ')}
      data-completed={task.status === 'completed' ? 'true' : 'false'}
    >
      <CheckButton
        checked={task.status === 'completed'}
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
            {[
              new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${task.dueDate}T12:00:00Z`)),
              task.scheduledTime,
              task.estimatedDuration ? `${task.estimatedDuration} min` : undefined,
            ].filter(Boolean).join(' · ')}
          </span>
          <Badge tone="neutral" size="sm">
            {task.category}
          </Badge>
          <Badge tone={task.priority === 'critical' || task.priority === 'high' ? 'warning' : 'neutral'} size="sm">{task.priority}</Badge>
        </div>
      </div>
      {(onEdit || onDelete) && (
        <div className="task-card__actions">
          {onMove && <button type="button" className="habit-card__action-button" onClick={() => onMove(task, -1)} aria-label={`Move ${task.title} earlier`}><ChevronUp size={15} /></button>}
          {onMove && <button type="button" className="habit-card__action-button" onClick={() => onMove(task, 1)} aria-label={`Move ${task.title} later`}><ChevronDown size={15} /></button>}
          {onEdit && <button type="button" className="habit-card__action-button" onClick={() => onEdit(task)} aria-label={`Edit ${task.title}`}><Pencil size={15} /></button>}
          {onDelete && <button type="button" className="habit-card__action-button" onClick={() => onDelete(task)} aria-label={`Delete ${task.title}`}><Trash2 size={15} /></button>}
        </div>
      )}
    </div>
  )
}
