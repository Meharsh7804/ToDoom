import { BookOpen, Clock3, Dumbbell, Flame, Heart, Lightbulb, Pencil, PenLine, Pause, Play, SkipForward, Sparkles, StickyNote, type LucideIcon } from 'lucide-react'
import type { Habit } from '../../domain/habits/types'
import { calculateStreak } from '../../domain/habits/scheduling'
import { Badge } from '../ui/Badge'
import { CheckButton } from '../ui/CheckButton'

interface HabitCardProps {
  habit: Habit
  onToggle: (id: string) => void | Promise<void>
  completions?: import('../../domain/habits/types').HabitCompletion[]
  todayKey?: string
  timeZone?: string
  onEdit?: (habit: Habit) => void
  onStatusChange?: (habit: Habit) => void
  onArchive?: (habit: Habit) => void
  onSkip?: (habit: Habit) => void
  onNote?: (habit: Habit) => void
  className?: string
}

const CATEGORY_ICONS: Record<Habit['category'], LucideIcon> = {
  Health: Dumbbell,
  Wellbeing: Heart,
  Learning: BookOpen,
  Career: Lightbulb,
  Discipline: Sparkles,
  Relationships: Heart,
  Finance: Sparkles,
  Creativity: PenLine,
  'Personal Development': Lightbulb,
}
const CATEGORY_TONES: Record<Habit['category'], 'primary' | 'accent' | 'success' | 'info'> = {
  Health: 'success',
  Wellbeing: 'accent',
  Learning: 'info',
  Career: 'primary',
  Discipline: 'primary',
  Relationships: 'accent',
  Finance: 'success',
  Creativity: 'info',
  'Personal Development': 'primary',
}

export function HabitCard({
  habit,
  onToggle,
  completions = [],
  todayKey = '',
  timeZone,
  onEdit,
  onStatusChange,
  onArchive,
  onSkip,
  onNote,
  className,
}: HabitCardProps) {
  const Icon = CATEGORY_ICONS[habit.category]
  const todayRecord = completions.find((item) => item.habitId === habit.id && item.scheduledDate === todayKey)
  const completed = todayRecord?.status === 'completed'
  const streak = calculateStreak(habit, completions, todayKey, timeZone)

  return (
    <article
      className={['habit-card', 'card', className ?? ''].filter(Boolean).join(' ')}
      data-completed={completed ? 'true' : 'false'}
      data-status={habit.status}
    >
      <span className={`habit-card__icon tile-tone tile-tone--${CATEGORY_TONES[habit.category]}`} aria-hidden="true">
        <Icon size={20} strokeWidth={2} />
      </span>

      <div className="habit-card__body">
        <h3 className="habit-card__title">{habit.name}</h3>
        <p className="habit-card__desc">{habit.description || habit.minimumAction}</p>
        <div className="habit-card__meta">
          <Badge tone="neutral" size="sm">
            {habit.category}
          </Badge>
          <span className="habit-card__meta-item">
            <Clock3 size={12} aria-hidden="true" />
            {habit.preferredTime}{habit.customTime ? ` ${habit.customTime}` : ''} · {habit.expectedDuration} min
          </span>
          {streak > 0 && (
            <span className="habit-card__streak tabular" title={`${streak}-scheduled-day streak`}>
              <Flame size={12} aria-hidden="true" />
              {streak}
            </span>
          )}
        </div>
        <p className="habit-card__action">Minimum: {habit.minimumAction} · Target: {habit.targetAction}</p>
        {habit.starterAction && <p className="habit-card__starter">Two-minute start: {habit.starterAction}</p>}
        {todayRecord?.status === 'partial' && (
          <p className="habit-card__progress" role="status">
            {todayRecord.actualValue ?? 0} / {habit.targetValue ?? 1} {habit.unit ?? ''}
          </p>
        )}
      </div>

      {habit.status === 'active' && (
        <>
          <CheckButton
            checked={completed}
            onChange={() => onToggle(habit.id)}
            label={`${completed ? 'Undo' : todayRecord?.status === 'partial' ? 'Update progress for' : 'Complete'} ${habit.name}`}
            className="habit-card__check"
          />
          <div className="habit-card__actions">
            {!completed && onSkip && <button type="button" className="habit-card__action-button" onClick={() => onSkip(habit)} aria-label={`${todayRecord?.status === 'skipped' ? 'Undo skip for' : 'Skip'} ${habit.name} today`}><SkipForward size={15} /></button>}
            {completed && onNote && <button type="button" className="habit-card__action-button" onClick={() => onNote(habit)} aria-label={`Add or edit note for ${habit.name}`}><StickyNote size={15} /></button>}
          </div>
        </>
      )}
      {onEdit && (
        <div className="habit-card__actions">
          <button type="button" className="habit-card__action-button" onClick={() => onEdit(habit)} aria-label={`Edit ${habit.name}`}>
            <Pencil size={15} />
          </button>
          {onStatusChange && (
            <button type="button" className="habit-card__action-button" onClick={() => onStatusChange(habit)} aria-label={`${habit.status === 'paused' ? 'Resume' : 'Pause'} ${habit.name}`}>
              {habit.status === 'paused' ? <Play size={15} /> : <Pause size={15} />}
            </button>
          )}
          {onArchive && <button type="button" className="habit-card__action-button" onClick={() => onArchive(habit)} aria-label={`Archive ${habit.name}`}><span aria-hidden="true">…</span></button>}
        </div>
      )}
    </article>
  )
}
