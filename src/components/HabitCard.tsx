import { createElement, useState, type CSSProperties } from 'react'
import { Ellipsis, Flame, Minus, Plus, Sparkles, Undo2 } from 'lucide-react'
import * as Icons from 'lucide-react'
import type { Habit, HabitLog } from '../types'
import { cn } from '../utils'
import { CompletionFeedback } from './CompletionFeedback'
import {
  computeStreak,
  getLogForDate,
  isLogComplete,
  isRecoverySlot,
  isWeeklyHabit,
} from '../services/streakEngine'
import { getWeekDates, todayKey } from '../utils/date'
import { pinMicroWinToHighlight } from '../services/reflectionService'
import { CATEGORY_META, TIME_OF_DAY_META, scheduleLabel } from '../utils/habitMeta'

type IconComp = React.ComponentType<{ size?: number; className?: string; strokeWidth?: number }>
type CheckInMode = 'full' | 'two_minute'

export function getHabitIcon(name: string): IconComp {
  const map = Icons as unknown as Record<string, IconComp>
  return map[name] || Icons.Circle
}

export function HabitCard({
  habit,
  habits: _habits,
  logs,
  date,
  compact = false,
  onToggle,
  onCompleteMode,
  onFreeze,
  onUndo,
  onIncrement,
  onInspect,
  onEdit,
}: {
  habit: Habit
  habits: Habit[]
  logs: HabitLog[]
  date: string
  compact?: boolean
  onToggle: () => void
  onCompleteMode: (mode: CheckInMode, microWin?: string) => void
  onFreeze: () => void
  onUndo: () => void
  onIncrement?: (delta: number) => void
  onInspect?: () => void
  onEdit: () => void
}) {
  const category = CATEGORY_META[habit.category] ?? CATEGORY_META.personal
  const timeMeta = TIME_OF_DAY_META[habit.timeOfDay] ?? TIME_OF_DAY_META.anytime
  const CategoryIcon = category.Icon
  const TimeIcon = timeMeta.Icon
  const Icon = getHabitIcon(habit.icon)
  const log = getLogForDate(logs, habit.id, date)
  const completed = isLogComplete(habit, log)
  const frozen = log?.completionMode === 'frozen'
  const value = log?.value ?? 0
  const stats = computeStreak(habit, logs, date)
  const weekly = isWeeklyHabit(habit)
  const recoverySlot = date === todayKey() && isRecoverySlot(habit, logs, date)
  const [menuOpen, setMenuOpen] = useState(false)
  const savedMicroWin = log?.microWin ?? ''
  const [microWinDraft, setMicroWinDraft] = useState(savedMicroWin)
  const [syncedMicroWin, setSyncedMicroWin] = useState(savedMicroWin)
  if (savedMicroWin !== syncedMicroWin) {
    setSyncedMicroWin(savedMicroWin)
    setMicroWinDraft(savedMicroWin)
  }
  const freq = habit.frequency
  const weeklyTarget = freq.type === 'times_per_week' ? freq.count : 0
  const weekDates = getWeekDates(date, 1)
  const weeklyDone = weekly
    ? weekDates.filter((day) => isLogComplete(habit, getLogForDate(logs, habit.id, day))).length
    : 0

  const numeric = !weekly && habit.targetType !== 'boolean'
  const showProgress = numeric || (weekly && weeklyTarget > 0)
  const currentValue = weekly ? weeklyDone : numeric ? value : completed ? 1 : 0
  const targetValue = weekly ? weeklyTarget : habit.targetValue
  const progressPercent = showProgress
    ? Math.min(100, Math.round((currentValue / Math.max(1, targetValue)) * 100))
    : completed
      ? 100
      : 0
  const unitLabel = weekly ? 'this week' : habit.unit?.trim() ?? ''
  const note = habit.description?.trim() ?? ''
  const activeStreak = stats.currentStreak > 0

  const saveMicroWin = () => {
    const mode: CheckInMode = log?.completionMode === 'two_minute' ? 'two_minute' : 'full'
    onCompleteMode(mode, microWinDraft)
  }

  const style = {
    '--cat': category.color,
    '--habit': habit.color || category.color,
  } as CSSProperties

  return (
    <article
      data-recovery={recoverySlot}
      data-completed={completed}
      data-category={habit.category}
      style={style}
      className={cn(
        'habit-card',
        compact ? 'ritual-card flex flex-col' : 'habit-list-entry relative flex flex-col',
        completed && 'is-complete',
      )}
    >
      {compact && (
        <span
          aria-hidden="true"
          className="ritual-accent"
          style={{ background: `linear-gradient(90deg, ${category.color}, ${habit.color || category.color})` }}
        />
      )}

      <div className="habit-card-top">
        <span className="habit-cat-badge">
          <CategoryIcon size={12} strokeWidth={2.2} />
          {category.label}
        </span>
        <span className="habit-time-chip">
          <TimeIcon size={11} strokeWidth={1.9} />
          {timeMeta.label}
        </span>
        <span
          className="streak-badge"
          data-active={activeStreak}
          title={activeStreak ? `${stats.currentStreak} day streak` : 'No active streak yet'}
        >
          <Flame size={11} strokeWidth={2} />
          {activeStreak ? `${stats.currentStreak}d` : 'Start'}
        </span>
      </div>

      <button type="button" onClick={onEdit} className="ritual-title-button habit-title-button">
        <span
          className={cn(
            'ritual-title font-display text-[var(--text)]',
            completed && 'is-complete',
          )}
        >
          <span className="completion-strike-text">{habit.name}</span>
        </span>
      </button>

      <p className="habit-note">
        {note || `${scheduleLabel(habit)}${numeric && habit.targetValue ? ` · ${habit.targetValue} ${habit.unit?.trim() || 'times'}` : ''}`}
      </p>

      {recoverySlot && <p className="habit-recovery">Protect momentum — a small check-in still counts.</p>}

      <div className="habit-card-footer">
        <button
          type="button"
          onClick={onToggle}
          aria-label={completed ? `Undo ${habit.name} completion` : `Complete ${habit.name}`}
          aria-pressed={completed}
          data-completed={completed}
          className="ritual-check shrink-0"
        >
          <CompletionFeedback
            completed={completed}
            fallback={createElement(Icon, { size: 16, strokeWidth: 1.75 })}
            size={17}
          />
        </button>

        <div className="habit-card-metric">
          {showProgress ? (
            <>
              <div className="habit-progress-head">
                <span className="habit-progress-value">
                  <strong>{currentValue}/{targetValue}</strong>
                  {unitLabel && <span> {unitLabel}</span>}
                </span>
                <span className="habit-progress-pct">{progressPercent}%</span>
              </div>
              <div
                className="habit-progress"
                role="progressbar"
                aria-label={`${habit.name} progress`}
                aria-valuemin={0}
                aria-valuemax={targetValue}
                aria-valuenow={Math.min(currentValue, targetValue)}
              >
                <span style={{ width: `${progressPercent}%` }} />
              </div>
            </>
          ) : (
            <span className="habit-card-schedule">{scheduleLabel(habit)}</span>
          )}
        </div>

        {numeric && onIncrement && (
          <div className="habit-stepper">
            <button
              type="button"
              onClick={() => onIncrement(-1)}
              aria-label={`Decrease progress for ${habit.name}`}
              className="ritual-icon-action"
            >
              <Minus size={13} />
            </button>
            <button
              type="button"
              onClick={() => onIncrement(1)}
              aria-label={`Increase progress for ${habit.name}`}
              className="ritual-icon-action"
            >
              <Plus size={13} />
            </button>
          </div>
        )}

        <button
          type="button"
          aria-label={`More actions for ${habit.name}`}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
          className="habit-menu-toggle"
        >
          <Ellipsis size={17} />
        </button>
      </div>

      {menuOpen && (
        <div className="ritual-menu">
          {!completed && !frozen && (
            <button type="button" onClick={onFreeze} className="ritual-action">
              Freeze today
            </button>
          )}
          {(log || frozen) && (
            <button type="button" onClick={onUndo} className="ritual-action">
              <Undo2 size={13} /> Undo check-in
            </button>
          )}
          {completed && (
            <div className="space-y-2 border-t border-[var(--hairline)] pt-2">
              <input
                value={microWinDraft}
                onChange={(event) => setMicroWinDraft(event.target.value)}
                placeholder="A small win to remember"
                aria-label={`Micro-win for ${habit.name}`}
                className="habit-win-input"
              />
              {microWinDraft.trim() !== (log?.microWin ?? '') && (
                <button type="button" onClick={saveMicroWin} className="ritual-action">
                  Save note
                </button>
              )}
              {log?.microWin && (
                <button
                  type="button"
                  onClick={() => pinMicroWinToHighlight(date, log.microWin ?? '', log.id)}
                  className="ritual-action ritual-action--accent"
                >
                  <Sparkles size={13} /> Pin to Highlight
                </button>
              )}
            </div>
          )}
          <button type="button" onClick={onEdit} className="ritual-action ritual-action--divided">
            Edit habit
          </button>
          {onInspect && (
            <button
              type="button"
              onClick={() => {
                onInspect()
                setMenuOpen(false)
              }}
              className="ritual-action"
            >
              View details
            </button>
          )}
        </div>
      )}
    </article>
  )
}
