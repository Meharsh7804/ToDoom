import { useState, type FormEvent } from 'react'
import { Button } from '../ui/Button'
import { ResponsiveDialog } from '../ui/ResponsiveDialog'
import { HABIT_CATEGORIES, type Habit, type HabitCategory, type HabitTiming, type TrackingType } from '../../domain/habits/types'
import type { HabitDraft } from '../../state/preview-data'
import type { HabitRecommendation } from '../../data/habit-library'
import { CompanionMoment } from '../companion/CompanionMoment'
import { useMediaQuery } from '../../hooks/useMediaQuery'

const WEEKDAYS = [
  { name: 'S', label: 'Sunday', value: 0 },
  { name: 'M', label: 'Monday', value: 1 },
  { name: 'T', label: 'Tuesday', value: 2 },
  { name: 'W', label: 'Wednesday', value: 3 },
  { name: 'T', label: 'Thursday', value: 4 },
  { name: 'F', label: 'Friday', value: 5 },
  { name: 'S', label: 'Saturday', value: 6 },
]

interface HabitFormDialogProps {
  open: boolean
  onClose: () => void
  onSave: (draft: HabitDraft, id?: string) => Promise<unknown>
  todayKey: string
  habit?: Habit
  recommendation?: HabitRecommendation
}

export function HabitFormDialog({
  open,
  onClose,
  onSave,
  todayKey,
  habit,
  recommendation,
}: HabitFormDialogProps) {
  const isMobile = useMediaQuery('(max-width: 767px)')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState(habit?.name ?? recommendation?.name ?? '')
  const [description, setDescription] = useState(habit?.description ?? recommendation?.description ?? '')
  const [category, setCategory] = useState<HabitCategory>(habit?.category ?? recommendation?.category ?? 'Health')
  const [identityGoal, setIdentityGoal] = useState(habit?.identityGoal ?? recommendation?.identityGoal ?? '')
  const [trigger, setTrigger] = useState(habit?.trigger ?? recommendation?.trigger ?? '')
  const [stacking, setStacking] = useState(habit?.stacking ?? '')
  const [minimumAction, setMinimumAction] = useState(habit?.minimumAction ?? recommendation?.minimumAction ?? '')
  const [targetAction, setTargetAction] = useState(habit?.targetAction ?? recommendation?.targetAction ?? '')
  const [starterAction, setStarterAction] = useState(habit?.starterAction ?? recommendation?.starterAction ?? '')
  const [expectedDuration, setExpectedDuration] = useState(habit?.expectedDuration ?? recommendation?.expectedDuration ?? 5)
  const [frequency, setFrequency] = useState(habit?.schedule.frequency ?? 'daily')
  const [weekdays, setWeekdays] = useState<number[]>(habit?.schedule.weekdays ?? [])
  const [startDate, setStartDate] = useState(habit?.schedule.startDate ?? todayKey)
  const [endDate, setEndDate] = useState(habit?.schedule.endDate ?? '')
  const [trackingType, setTrackingType] = useState<TrackingType>(habit?.trackingType ?? 'binary')
  const [targetValue, setTargetValue] = useState(habit?.targetValue ?? 1)
  const [unit, setUnit] = useState(habit?.unit ?? '')
  const [preferredTime, setPreferredTime] = useState<HabitTiming>(habit?.preferredTime ?? recommendation?.preferredTime ?? 'Morning')
  const [customTime, setCustomTime] = useState(habit?.customTime ?? '')
  const [reminderEnabled, setReminderEnabled] = useState(habit?.reminder.enabled ?? false)
  const [reminderTime, setReminderTime] = useState(habit?.reminder.time ?? '09:00')

  const toggleWeekday = (day: number) => {
    setWeekdays((previous) => previous.includes(day) ? previous.filter((item) => item !== day) : [...previous, day].sort())
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    if (frequency === 'custom' && weekdays.length === 0) {
      setError('Choose at least one day for this schedule.')
      return
    }
    if (endDate && endDate < startDate) {
      setError('The end date must be on or after the start date.')
      return
    }
    setSaving(true)
    try {
      const draft: HabitDraft = {
        name: name.trim(),
        description: description.trim(),
        category,
        identityGoal: identityGoal.trim(),
        trigger: trigger.trim(),
        stacking: stacking.trim(),
        minimumAction: minimumAction.trim(),
        targetAction: targetAction.trim(),
        starterAction: starterAction.trim(),
        expectedDuration: Math.max(1, expectedDuration),
        trackingType,
        targetValue: trackingType === 'binary' ? undefined : Math.max(1, targetValue),
        unit: unit.trim() || undefined,
        schedule: {
          frequency,
          weekdays: frequency === 'custom' ? weekdays : [],
          weeklyTarget: frequency === 'custom' ? weekdays.length : frequency === 'weekdays' ? 5 : 7,
          startDate,
          endDate: endDate || undefined,
        },
        preferredTime,
        customTime: preferredTime === 'Custom' ? customTime : undefined,
        reminder: { enabled: reminderEnabled, time: reminderEnabled ? reminderTime : undefined },
        status: habit?.status ?? 'active',
        pausedPeriods: habit?.pausedPeriods ?? [],
        archivedOn: habit?.archivedOn,
      }
      await onSave(draft, habit?.id)
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this habit.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ResponsiveDialog
      open={open}
      onClose={onClose}
      title={habit ? 'Edit your habit' : recommendation ? `Make “${recommendation.name}” yours` : 'Create a habit'}
      description="Small first step, clear cue."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="habit-form" disabled={saving}>
            {saving ? 'Saving…' : habit ? 'Save changes' : 'Add habit'}
          </Button>
        </>
      }
    >
      <form id="habit-form" className="data-form" onSubmit={submit}>
        <CompanionMoment
          mood="curious"
          message="Pick a cue you notice, then the smallest action that counts."
          detail="A clear trigger gives the habit a natural place in your day."
          layout="row"
          companionSize="sm"
          eventTypes={[]}
        />
        <label className="data-field">
          <span>Habit name</span>
          <input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} autoFocus />
        </label>
        <label className="data-field">
          <span>Description</span>
          <textarea rows={2} maxLength={240} value={description} onChange={(event) => setDescription(event.target.value)} />
        </label>
        <div className="data-form__row">
          <label className="data-field">
            <span>Life area</span>
            <select value={category} onChange={(event) => setCategory(event.target.value as HabitCategory)}>
              {HABIT_CATEGORIES.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="data-field">
            <span>Time of day</span>
            <select value={preferredTime} onChange={(event) => setPreferredTime(event.target.value as HabitTiming)}>
              {(['Morning', 'Afternoon', 'Evening', 'Night', 'Custom'] as const).map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
        </div>
        {preferredTime === 'Custom' && (
          <label className="data-field"><span>Preferred time</span><input type="time" value={customTime} onChange={(event) => setCustomTime(event.target.value)} /></label>
        )}
        <details className="habit-form__details" open={!isMobile}>
          <summary>Make it obvious and meaningful</summary>
          <label className="data-field">
            <span>Personal goal</span>
            <input value={identityGoal} onChange={(event) => setIdentityGoal(event.target.value)} placeholder="e.g. Become a curious reader" />
          </label>
          <label className="data-field">
            <span>Trigger</span>
            <input value={trigger} onChange={(event) => setTrigger(event.target.value)} placeholder="After I finish breakfast…" />
          </label>
          <label className="data-field">
            <span>Habit stack <small>(optional)</small></span>
            <input value={stacking} onChange={(event) => setStacking(event.target.value)} placeholder="After [existing habit], I will…" />
          </label>
        </details>
        <details className="habit-form__details" open={!isMobile}>
          <summary>Make it easy to begin</summary>
          <label className="data-field">
            <span>Minimum action</span>
            <input required value={minimumAction} onChange={(event) => setMinimumAction(event.target.value)} placeholder="Read one page" />
          </label>
          <label className="data-field">
            <span>Target action</span>
            <input required value={targetAction} onChange={(event) => setTargetAction(event.target.value)} placeholder="Read for 15 minutes" />
          </label>
          <label className="data-field">
            <span>2-minute starter</span>
            <input value={starterAction} onChange={(event) => setStarterAction(event.target.value)} placeholder="Open the book and read one page" />
          </label>
          <div className="data-form__row">
            <label className="data-field">
              <span>Minutes</span>
              <input type="number" min="1" max="1440" value={expectedDuration} onChange={(event) => setExpectedDuration(Number(event.target.value))} />
            </label>
            <label className="data-field">
              <span>Tracking</span>
              <select value={trackingType} onChange={(event) => setTrackingType(event.target.value as TrackingType)}>
                <option value="binary">Complete / not yet</option>
                <option value="numeric">Number progress</option>
                <option value="duration">Duration</option>
              </select>
            </label>
          </div>
          {trackingType !== 'binary' && (
            <div className="data-form__row">
              <label className="data-field"><span>Daily target</span><input type="number" min="1" value={targetValue} onChange={(event) => setTargetValue(Number(event.target.value))} /></label>
              <label className="data-field"><span>Unit</span><input value={unit} onChange={(event) => setUnit(event.target.value)} placeholder={trackingType === 'duration' ? 'minutes' : 'pages'} /></label>
            </div>
          )}
        </details>
        <fieldset className="data-fieldset">
          <legend>Schedule</legend>
          <div className="data-form__row">
            <label className="data-field">
              <span>Frequency</span>
              <select value={frequency} onChange={(event) => setFrequency(event.target.value as typeof frequency)}>
                <option value="daily">Every day</option>
                <option value="weekdays">Weekdays</option>
                <option value="custom">Choose days</option>
              </select>
            </label>
            <label className="data-field">
              <span>Start date</span>
              <input type="date" required value={startDate} onChange={(event) => setStartDate(event.target.value)} />
            </label>
          </div>
          <label className="data-field"><span>End date <small>(optional)</small></span><input type="date" min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label>
          {frequency === 'custom' && (
            <div className="weekday-picker" role="group" aria-label="Choose scheduled weekdays">
              {WEEKDAYS.map((day) => (
                <button
                  key={day.value}
                  className="weekday-picker__day"
                  type="button"
                  aria-pressed={weekdays.includes(day.value)}
                  aria-label={day.label}
                  onClick={() => toggleWeekday(day.value)}
                >{day.name}</button>
              ))}
            </div>
          )}
        </fieldset>
        <details className="habit-form__details">
          <summary>Reminder (optional)</summary>
          <label className="data-checkbox">
            <input type="checkbox" checked={reminderEnabled} onChange={(event) => setReminderEnabled(event.target.checked)} />
            <span>Enable an in-app reminder preference</span>
          </label>
          {reminderEnabled && <label className="data-field"><span>Reminder time</span><input type="time" value={reminderTime} onChange={(event) => setReminderTime(event.target.value)} /></label>}
          <p className="form-hint">Saved as a preference — no browser notifications in this release.</p>
        </details>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </ResponsiveDialog>
  )
}
