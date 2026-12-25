import { useState } from 'react'
import { Archive, Clock3, Flame, MoreHorizontal, Pencil, Pause, Play, SkipForward, StickyNote } from 'lucide-react'
import type { Habit } from '../../domain/habits/types'
import { calculateStreak } from '../../domain/habits/scheduling'
import { HABIT_CATEGORY_ICONS, HABIT_CATEGORY_TONES } from '../../domain/habits/category-visuals'
import { Badge } from '../ui/Badge'
import { CheckButton } from '../ui/CheckButton'
import { ResponsiveDialog } from '../ui/ResponsiveDialog'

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
  const [menuOpen, setMenuOpen] = useState(false)
  const Icon = HABIT_CATEGORY_ICONS[habit.category]
  const todayRecord = completions.find((item) => item.habitId === habit.id && item.scheduledDate === todayKey)
  const completed = todayRecord?.status === 'completed'
  const streak = calculateStreak(habit, completions, todayKey, timeZone)
  const isActive = habit.status === 'active'
  const canPauseToggle = Boolean(onStatusChange) && habit.status !== 'archived'
  const hasMenu = Boolean(onEdit || canPauseToggle || onArchive || (isActive && !completed && onSkip) || (isActive && completed && onNote))

  const closeMenu = () => setMenuOpen(false)
  const menuAction = (run?: () => void) => () => { closeMenu(); run?.() }

  return (
    <article
      className={['habit-card', 'card', className ?? ''].filter(Boolean).join(' ')}
      data-completed={completed ? 'true' : 'false'}
      data-status={habit.status}
    >
      <div className="habit-card__head">
        <span className={`habit-card__icon tile-tone tile-tone--${HABIT_CATEGORY_TONES[habit.category]}`} aria-hidden="true">
          <Icon size={20} strokeWidth={2} />
        </span>
        <div className="habit-card__body">
          <h3 className="habit-card__title">{habit.name}</h3>
          <p className="habit-card__desc">{habit.description || habit.minimumAction}</p>
          <p className="habit-card__mobile-line">
            {habit.minimumAction}
            {streak > 0 && <span className="habit-card__streak tabular" title={`${streak}-scheduled-day streak`}><Flame size={12} aria-hidden="true" />{streak}</span>}
          </p>
          <div className="habit-card__meta">
            <Badge tone="neutral" size="sm">
              {habit.category}
            </Badge>
            <span className="habit-card__meta-item">
              <Clock3 size={12} aria-hidden="true" />
              {habit.preferredTime}{habit.customTime ? ` ${habit.customTime}` : ''} · {habit.expectedDuration} min
            </span>
            {streak > 0 && (
              <span className="habit-card__streak habit-card__streak--meta tabular" title={`${streak}-scheduled-day streak`}>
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
      </div>

      <div className="habit-card__actions">
        {isActive && (
          <CheckButton
            checked={completed}
            onChange={() => onToggle(habit.id)}
            label={`${completed ? 'Undo' : todayRecord?.status === 'partial' ? 'Update progress for' : 'Complete'} ${habit.name}`}
            className="habit-card__check"
          />
        )}
        {isActive && !completed && onSkip && (
          <button type="button" className="habit-card__action-button desktop-action" onClick={() => onSkip(habit)} aria-label={`${todayRecord?.status === 'skipped' ? 'Undo skip for' : 'Skip'} ${habit.name} today`}>
            <SkipForward size={15} />
          </button>
        )}
        {isActive && completed && onNote && (
          <button type="button" className="habit-card__action-button desktop-action" onClick={() => onNote(habit)} aria-label={`Add or edit note for ${habit.name}`}>
            <StickyNote size={15} />
          </button>
        )}
        {onEdit && (
          <button type="button" className="habit-card__action-button desktop-action" onClick={() => onEdit(habit)} aria-label={`Edit ${habit.name}`}>
            <Pencil size={15} />
          </button>
        )}
        {canPauseToggle && (
          <button type="button" className="habit-card__action-button desktop-action" onClick={() => onStatusChange?.(habit)} aria-label={`${habit.status === 'paused' ? 'Resume' : 'Pause'} ${habit.name}`}>
            {habit.status === 'paused' ? <Play size={15} /> : <Pause size={15} />}
          </button>
        )}
        {onArchive && (
          <button type="button" className="habit-card__action-button desktop-action" onClick={() => onArchive(habit)} aria-label={`Archive ${habit.name}`}>
            <Archive size={15} />
          </button>
        )}
        {hasMenu && (
          <button type="button" className="habit-card__action-button card-menu-btn" onClick={() => setMenuOpen(true)} aria-label={`More actions for ${habit.name}`} aria-haspopup="dialog">
            <MoreHorizontal size={18} />
          </button>
        )}
      </div>

      {menuOpen && (
        <ResponsiveDialog open onClose={closeMenu} title={habit.name} size="sm">
          <div className="sheet-menu" role="group" aria-label={`Actions for ${habit.name}`}>
            {onEdit && (
              <button type="button" className="sheet-menu__row" onClick={menuAction(() => onEdit(habit))}>
                <Pencil size={18} aria-hidden="true" /><span>Edit habit</span>
              </button>
            )}
            {isActive && !completed && onSkip && (
              <button type="button" className="sheet-menu__row" onClick={menuAction(() => onSkip(habit))}>
                <SkipForward size={18} aria-hidden="true" /><span>{todayRecord?.status === 'skipped' ? 'Undo today’s skip' : 'Skip today'}</span>
              </button>
            )}
            {isActive && completed && onNote && (
              <button type="button" className="sheet-menu__row" onClick={menuAction(() => onNote(habit))}>
                <StickyNote size={18} aria-hidden="true" /><span>{todayRecord?.notes ? 'Edit today’s note' : 'Add a note'}</span>
              </button>
            )}
            {canPauseToggle && (
              <button type="button" className="sheet-menu__row" onClick={menuAction(() => onStatusChange?.(habit))}>
                {habit.status === 'paused' ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
                <span>{habit.status === 'paused' ? 'Resume habit' : 'Pause habit'}</span>
              </button>
            )}
            {onArchive && (
              <button type="button" className="sheet-menu__row sheet-menu__row--danger" onClick={menuAction(() => onArchive(habit))}>
                <Archive size={18} aria-hidden="true" /><span>Archive habit</span>
              </button>
            )}
          </div>
          <p className="sheet-menu__hint">{habit.minimumAction} · {habit.expectedDuration} min · {habit.category}</p>
        </ResponsiveDialog>
      )}
    </article>
  )
}
