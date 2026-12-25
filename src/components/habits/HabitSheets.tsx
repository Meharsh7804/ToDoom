import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { Button } from '../ui/Button'
import { ResponsiveDialog } from '../ui/ResponsiveDialog'
import type { Habit } from '../../domain/habits/types'

/**
 * Visual progress entry for numeric/duration habits — replaces the old
 * window.prompt with a stepper and quick picks.
 */
export function HabitProgressSheet({
  habit,
  currentValue,
  onClose,
  onSave,
}: {
  habit: Habit
  currentValue?: number
  onClose: () => void
  onSave: (value: number) => void
}) {
  const target = habit.targetValue ?? 1
  const step = habit.trackingType === 'duration' ? 5 : 1
  const [value, setValue] = useState(() => Math.max(0, currentValue ?? target))
  const unit = habit.unit || (habit.trackingType === 'duration' ? 'min' : '')
  const clamp = (next: number) => setValue(Math.min(9999, Math.max(0, Math.round(next * 10) / 10)))

  return (
    <ResponsiveDialog
      open
      onClose={onClose}
      title={habit.name}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => onSave(value)}>Record</Button>
        </>
      }
    >
      <div className="progress-sheet">
        <p className="progress-sheet__target">
          Target {target}{unit ? ` ${unit}` : ''} · {habit.targetAction || habit.minimumAction}
        </p>
        <div className="progress-sheet__stepper">
          <button type="button" className="progress-sheet__step-btn" aria-label={`Decrease by ${step}`} onClick={() => clamp(value - step)}>
            <Minus size={22} aria-hidden="true" />
          </button>
          <label className="progress-sheet__value">
            <span className="sr-only">Progress amount</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              value={Number.isNaN(value) ? '' : value}
              onChange={(event) => setValue(Number(event.target.value))}
              aria-describedby="progress-sheet-unit"
            />
            <span id="progress-sheet-unit" aria-hidden="true">{unit}</span>
          </label>
          <button type="button" className="progress-sheet__step-btn" aria-label={`Increase by ${step}`} onClick={() => clamp(value + step)}>
            <Plus size={22} aria-hidden="true" />
          </button>
        </div>
        <input
          type="range"
          className="progress-sheet__range"
          min={0}
          max={Math.max(target * 2, 10)}
          step={step}
          value={Math.min(value, Math.max(target * 2, 10))}
          onChange={(event) => clamp(Number(event.target.value))}
          aria-label={`Progress up to ${Math.max(target * 2, 10)}${unit ? ` ${unit}` : ''}`}
        />
        <div className="progress-sheet__picks" role="group" aria-label="Quick amounts">
          {[
            ['Minimum', Math.max(step, Math.round(target / 2))],
            ['Target', target],
            ['Double', target * 2],
          ].map(([label, amount]) => (
            <button
              key={label}
              type="button"
              className="filter-chip"
              aria-pressed={value === amount}
              onClick={() => clamp(Number(amount))}
            >
              {label} · {amount}
            </button>
          ))}
        </div>
      </div>
    </ResponsiveDialog>
  )
}

/** One-field note sheet for a habit's today record — replaces window.prompt. */
export function HabitNoteSheet({
  habit,
  initialNote,
  onClose,
  onSave,
}: {
  habit: Habit
  initialNote: string
  onClose: () => void
  onSave: (note: string) => void
}) {
  const [note, setNote] = useState(initialNote)
  return (
    <ResponsiveDialog
      open
      onClose={onClose}
      title={`Note · ${habit.name}`}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => onSave(note.trim())}>Save note</Button>
        </>
      }
    >
      <label className="data-field">
        <span>Today’s note <small>(optional)</small></span>
        <textarea rows={3} autoFocus value={note} onChange={(event) => setNote(event.target.value)} placeholder="Anything worth remembering…" />
      </label>
    </ResponsiveDialog>
  )
}
