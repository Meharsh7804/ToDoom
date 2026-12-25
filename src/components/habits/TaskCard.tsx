import { useState } from 'react'
import { ChevronDown, ChevronUp, Clock3, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import type { Task } from '../../domain/habits/types'
import { Badge } from '../ui/Badge'
import { CheckButton } from '../ui/CheckButton'
import { ResponsiveDialog } from '../ui/ResponsiveDialog'

interface TaskCardProps {
  task: Task
  onToggle: (id: string) => void | Promise<void>
  onEdit?: (task: Task) => void
  onDelete?: (task: Task) => void
  onMove?: (task: Task, direction: -1 | 1) => void
  className?: string
}

export function TaskCard({ task, onToggle, onEdit, onDelete, onMove, className }: TaskCardProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const hasMenu = Boolean(onEdit || onDelete || onMove)
  const closeMenu = () => setMenuOpen(false)
  const menuAction = (run?: () => void) => () => { closeMenu(); run?.() }
  const important = task.priority === 'critical' || task.priority === 'high'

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
        <p className="task-card__title">
          {task.title}
          <span className="task-card__priority-dot" data-priority={task.priority} aria-hidden="true" />
          <span className="sr-only">{task.priority} priority</span>
        </p>
        <div className="task-card__meta">
          <span className="task-card__estimate">
            <Clock3 size={12} aria-hidden="true" />
            {[
              new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${task.dueDate}T12:00:00Z`)),
              task.scheduledTime,
              task.estimatedDuration ? `${task.estimatedDuration} min` : undefined,
            ].filter(Boolean).join(' · ')}
          </span>
          <Badge tone="neutral" size="sm" className="task-card__badge-category">
            {task.category}
          </Badge>
          <Badge tone={important ? 'warning' : 'neutral'} size="sm" className="task-card__badge-priority">{task.priority}</Badge>
        </div>
      </div>
      {(onEdit || onDelete || onMove) && (
        <div className="task-card__actions">
          {onMove && <button type="button" className="habit-card__action-button desktop-action" onClick={() => onMove(task, -1)} aria-label={`Move ${task.title} earlier`}><ChevronUp size={15} /></button>}
          {onMove && <button type="button" className="habit-card__action-button desktop-action" onClick={() => onMove(task, 1)} aria-label={`Move ${task.title} later`}><ChevronDown size={15} /></button>}
          {onEdit && <button type="button" className="habit-card__action-button desktop-action" onClick={() => onEdit(task)} aria-label={`Edit ${task.title}`}><Pencil size={15} /></button>}
          {onDelete && <button type="button" className="habit-card__action-button desktop-action" onClick={() => onDelete(task)} aria-label={`Delete ${task.title}`}><Trash2 size={15} /></button>}
          {hasMenu && (
            <button type="button" className="habit-card__action-button card-menu-btn" onClick={() => setMenuOpen(true)} aria-label={`More actions for ${task.title}`} aria-haspopup="dialog">
              <MoreHorizontal size={18} />
            </button>
          )}
        </div>
      )}

      {menuOpen && (
        <ResponsiveDialog open onClose={closeMenu} title={task.title} size="sm">
          <div className="sheet-menu" role="group" aria-label={`Actions for ${task.title}`}>
            {onEdit && (
              <button type="button" className="sheet-menu__row" onClick={menuAction(() => onEdit(task))}>
                <Pencil size={18} aria-hidden="true" /><span>Edit task</span>
              </button>
            )}
            {onMove && (
              <button type="button" className="sheet-menu__row" onClick={menuAction(() => onMove(task, -1))}>
                <ChevronUp size={18} aria-hidden="true" /><span>Move up</span>
              </button>
            )}
            {onMove && (
              <button type="button" className="sheet-menu__row" onClick={menuAction(() => onMove(task, 1))}>
                <ChevronDown size={18} aria-hidden="true" /><span>Move down</span>
              </button>
            )}
            {onDelete && (
              <button type="button" className="sheet-menu__row sheet-menu__row--danger" onClick={menuAction(() => onDelete(task))}>
                <Trash2 size={18} aria-hidden="true" /><span>Delete task</span>
              </button>
            )}
          </div>
        </ResponsiveDialog>
      )}
    </div>
  )
}
