import { useState, type FormEvent } from 'react'
import { Button } from '../ui/Button'
import { ResponsiveDialog } from '../ui/ResponsiveDialog'
import type { Task, TaskPriority } from '../../domain/habits/types'
import type { TaskDraft } from '../../state/preview-data'
import { useMediaQuery } from '../../hooks/useMediaQuery'

interface TaskFormDialogProps {
  open: boolean
  onClose: () => void
  onSave: (draft: TaskDraft, id?: string) => Promise<unknown>
  todayKey: string
  task?: Task
}

export function TaskFormDialog({ open, onClose, onSave, todayKey, task }: TaskFormDialogProps) {
  const isMobile = useMediaQuery('(max-width: 767px)')
  const [title, setTitle] = useState(task?.title ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'normal')
  const [category, setCategory] = useState(task?.category ?? 'Personal')
  const [dueDate, setDueDate] = useState(task?.dueDate ?? todayKey)
  const [scheduledTime, setScheduledTime] = useState(task?.scheduledTime ?? '')
  const [estimatedDuration, setEstimatedDuration] = useState(task?.estimatedDuration ?? 15)
  const [notes, setNotes] = useState(task?.notes ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await onSave({
        title: title.trim(),
        description: description.trim(),
        priority,
        category: category.trim() || 'Personal',
        dueDate,
        scheduledTime: scheduledTime || undefined,
        estimatedDuration: estimatedDuration > 0 ? estimatedDuration : undefined,
        notes: notes.trim(),
        status: task?.status ?? 'active',
      }, task?.id)
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this task.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ResponsiveDialog
      open={open}
      onClose={onClose}
      title={task ? 'Edit task' : 'Add a task'}
      description="One-time action. Repeats belong in Habits."
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="task-form" disabled={saving}>{saving ? 'Saving…' : 'Save task'}</Button>
        </>
      }
    >
      <form id="task-form" className="data-form" onSubmit={submit}>
        <label className="data-field"><span>Task</span><input required maxLength={120} autoFocus value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <div className="data-form__row">
          <label className="data-field"><span>Priority</span><select value={priority} onChange={(event) => setPriority(event.target.value as TaskPriority)}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="critical">Critical</option></select></label>
          <label className="data-field"><span>Category</span><input value={category} onChange={(event) => setCategory(event.target.value)} maxLength={40} /></label>
        </div>
        <div className="data-form__row">
          <label className="data-field"><span>Due date</span><input type="date" required value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label>
          <label className="data-field"><span>Time <small>(optional)</small></span><input type="time" value={scheduledTime} onChange={(event) => setScheduledTime(event.target.value)} /></label>
        </div>
        <details className="habit-form__details" open={!isMobile}>
          <summary>Details (optional)</summary>
          <label className="data-field"><span>Description</span><textarea rows={2} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
          <label className="data-field"><span>Minutes</span><input type="number" min="1" max="1440" value={estimatedDuration} onChange={(event) => setEstimatedDuration(Number(event.target.value))} /></label>
          <label className="data-field"><span>Notes</span><textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
        </details>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </ResponsiveDialog>
  )
}
