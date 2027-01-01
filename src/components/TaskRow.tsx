import { useState } from 'react'
import { ChevronDown, ChevronUp, Pin, CalendarClock, Trash2 } from 'lucide-react'
import type { Task, Subtask } from '../types'
import { cn, uid } from '../utils'
import { CompletionFeedback } from './CompletionFeedback'

export function TaskRow({
  task,
  onToggle,
  onDelete,
  onDefer,
  onUpdate,
}: {
  task: Task
  onToggle: () => void
  onDelete: () => void
  onDefer: () => void
  onUpdate: (task: Task) => void | Promise<void>
}) {
  const [expanded, setExpanded] = useState(false)
  const [newSubtask, setNewSubtask] = useState('')

  const addSubtask = () => {
    const title = newSubtask.trim()
    if (!title) return
    const subtask: Subtask = { id: uid('sub'), title, done: false }
    void onUpdate({ ...task, subtasks: [...task.subtasks, subtask], updatedAt: new Date().toISOString() })
    setNewSubtask('')
  }

  const toggleSubtask = (id: string) => {
    void onUpdate({
      ...task,
      subtasks: task.subtasks.map((subtask) => subtask.id === id ? { ...subtask, done: !subtask.done } : subtask),
      updatedAt: new Date().toISOString(),
    })
  }

  const togglePin = () => {
    void onUpdate({ ...task, pinned: !task.pinned, updatedAt: new Date().toISOString() })
  }

  const doneSubtasks = task.subtasks.filter((subtask) => subtask.done).length
  const priorityColor: Record<Task['priority'], string> = {
    low: 'var(--accent)',
    medium: 'var(--warn)',
    high: 'var(--danger)',
  }

  return (
    <article className="w-full min-w-0 py-3">
      <div className="grid min-w-0 grid-cols-[auto_auto_minmax(0,1fr)_auto_auto] items-center gap-2 sm:gap-3">
        <span className="queue-priority" style={{ backgroundColor: priorityColor[task.priority] }} aria-hidden="true" />
        <button
          type="button"
          onClick={onToggle}
          aria-label={task.completed ? 'Mark task incomplete' : 'Mark task complete'}
          aria-pressed={task.completed}
          className={cn(
            'queue-check grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors',
            task.completed
              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
              : 'border-[var(--border)] text-transparent hover:border-[var(--accent)]',
          )}
        >
          <CompletionFeedback completed={task.completed} size={14} />
        </button>
        <div className="min-w-0">
          <p className={cn('task-title min-w-0 text-[13px] text-[var(--text)]', task.completed && 'is-complete')}>
            <span className="completion-strike-text">{task.title}</span>
          </p>
          {(task.dueTime || task.subtasks.length > 0 || task.deferredFrom) && (
            <p className="mt-1 font-mono text-[9px] text-[var(--text-soft)]">
              {[task.dueTime, task.subtasks.length > 0 ? `${doneSubtasks}/${task.subtasks.length} steps` : '', task.deferredFrom ? 'carried over' : '']
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onDefer}
          className="queue-defer inline-flex shrink-0 items-center gap-1 text-[10px] text-[var(--text-muted)] hover:text-[var(--text)]"
          aria-label={`Move ${task.title} to tomorrow`}
          title="Move to tomorrow"
        >
          <CalendarClock size={13} />
          <span>Tomorrow</span>
        </button>
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          aria-label={expanded ? 'Collapse task details' : 'Expand task details'}
          aria-expanded={expanded}
          className="grid h-7 w-7 shrink-0 place-items-center text-[var(--text-soft)] hover:text-[var(--text)]"
        >
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {expanded && (
        <div className="ml-11 mt-3 min-w-0 space-y-3 border-l border-[var(--border)] pl-3">
          {task.subtasks.map((subtask) => (
            <div key={subtask.id} className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => toggleSubtask(subtask.id)}
                aria-label={subtask.done ? 'Mark subtask incomplete' : 'Mark subtask complete'}
                aria-pressed={subtask.done}
                className={cn(
                  'grid h-4 w-4 shrink-0 place-items-center rounded-full border',
                  subtask.done ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-[var(--border)] text-transparent',
                )}
              >
                <CompletionFeedback completed={subtask.done} size={10} />
              </button>
              <span className={cn('task-subtask-title min-w-0 flex-1 text-[11px] text-[var(--text-muted)]', subtask.done && 'is-complete')}>
                <span className="completion-strike-text">{subtask.title}</span>
              </span>
            </div>
          ))}
          <form
            className="flex min-w-0 gap-2"
            onSubmit={(event) => { event.preventDefault(); addSubtask() }}
          >
            <input
              value={newSubtask}
              onChange={(event) => setNewSubtask(event.target.value)}
              placeholder="Add a step…"
              aria-label="New task step"
              className="min-w-0 flex-1 border-b border-[var(--border)] py-1 text-[11px]"
            />
            <button type="submit" className="font-mono text-[9px] text-[var(--accent)]">ADD</button>
          </form>
          <div className="flex items-center gap-4 pt-1">
            <button type="button" onClick={togglePin} className="inline-flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
              <Pin size={12} /> {task.pinned ? 'Unpin task' : 'Pin task'}
            </button>
            <button type="button" onClick={onDelete} className="inline-flex items-center gap-1 text-[10px] text-[var(--danger)]">
              <Trash2 size={12} /> Delete
            </button>
          </div>
        </div>
      )}
    </article>
  )
}
