import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Ellipsis, Flame, Minus, Plus, Sparkles, Undo2 } from 'lucide-react'
import * as Icons from 'lucide-react'
import type { Habit, HabitLog } from '../types'
import { cn } from '../utils'
import { CompletionFeedback } from './CompletionFeedback'
import {
  computeStreak,
  getIdentityVoteCount,
  getLogForDate,
  getVoteNumber,
  isLogComplete,
  isRecoverySlot,
  isWeeklyHabit,
} from '../services/streakEngine'
import { getWeekDates, todayKey } from '../utils/date'
import { pinMicroWinToHighlight } from '../services/reflectionService'

type IconComp = React.ComponentType<{ size?: number; className?: string; strokeWidth?: number }>
type CheckInMode = 'full' | 'two_minute'

export function getHabitIcon(name: string): IconComp {
  const map = Icons as unknown as Record<string, IconComp>
  return map[name] || Icons.Circle
}

export function HabitCard({
  habit,
  habits,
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
  const Icon = getHabitIcon(habit.icon)
  const log = getLogForDate(logs, habit.id, date)
  const completed = isLogComplete(habit, log)
  const frozen = log?.completionMode === 'frozen'
  const value = log?.value ?? 0
  const stats = computeStreak(habit, logs, date)
  const weekly = isWeeklyHabit(habit)
  const recoverySlot = date === todayKey() && isRecoverySlot(habit, logs, date)
  const [prepArmed, setPrepArmed] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [microWinDraft, setMicroWinDraft] = useState(log?.microWin ?? '')
  const freq = habit.frequency
  const weeklyTarget = freq.type === 'times_per_week' ? freq.count : 0
  const weekDates = getWeekDates(date, 1)
  const weeklyDone = weekly
    ? weekDates.filter((day) => isLogComplete(habit, getLogForDate(logs, habit.id, day))).length
    : 0
  const anchor = habits.find((candidate) => candidate.id === habit.afterHabitId)
  const metric = weekly
    ? `${weeklyDone}/${weeklyTarget}`
    : habit.targetType === 'boolean'
      ? `Vote ${completed ? getVoteNumber(logs, habit.id, date) : getIdentityVoteCount(logs, habit.id)}`
      : `${value}/${habit.targetValue}`

  useEffect(() => setMicroWinDraft(log?.microWin ?? ''), [log?.microWin])

  const saveMicroWin = () => {
    const mode: CheckInMode = log?.completionMode === 'two_minute' ? 'two_minute' : 'full'
    onCompleteMode(mode, microWinDraft)
  }

  const actionMenu = (
    <>
      {!completed && (
        <button type="button" onClick={() => onCompleteMode('full')} className="ritual-action">
          Complete full habit
        </button>
      )}
      {habit.twoMinuteVersion && (
        <button type="button" title={habit.twoMinuteVersion} onClick={() => onCompleteMode('two_minute')} className="ritual-action">
          2-Min Gateway · {habit.twoMinuteVersion}
        </button>
      )}
      {!completed && !frozen && (
        <button type="button" onClick={onFreeze} className="ritual-action">Freeze today</button>
      )}
      {(log || frozen) && (
        <button type="button" onClick={onUndo} className="ritual-action">
          <Undo2 size={13} /> Undo check-in
        </button>
      )}
      {habit.targetType !== 'boolean' && onIncrement && (
        <div className="flex items-center gap-2 py-1">
          <span className="mr-auto font-mono text-[9px] text-[var(--text-soft)]">{value}/{habit.targetValue}</span>
          <button type="button" onClick={() => onIncrement(-1)} aria-label="Decrease progress" className="ritual-icon-action"><Minus size={13} /></button>
          <button type="button" onClick={() => onIncrement(1)} aria-label="Increase progress" className="ritual-icon-action"><Plus size={13} /></button>
        </div>
      )}
      {completed && (
        <div className="space-y-2 border-t border-[var(--hairline)] pt-2">
          <input
            value={microWinDraft}
            onChange={(event) => setMicroWinDraft(event.target.value)}
            placeholder="A small win to remember"
            aria-label={`Micro-win for ${habit.name}`}
            className="w-full border-b border-[var(--border)] bg-transparent py-1.5 text-[11px] text-[var(--text)]"
          />
          {microWinDraft.trim() !== (log?.microWin ?? '') && (
            <button type="button" onClick={saveMicroWin} className="ritual-action">Save micro-win</button>
          )}
          {log?.microWin && (
            <button
              type="button"
              onClick={() => pinMicroWinToHighlight(date, log.microWin ?? '', log.id)}
              className="ritual-action text-[var(--accent)]"
            >
              <Sparkles size={13} /> Pin to Highlight
            </button>
          )}
        </div>
      )}
      <button type="button" onClick={onEdit} className="ritual-action border-t border-[var(--hairline)] pt-2">
        Edit ritual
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
          Inspect cue stack
        </button>
      )}
    </>
  )

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      data-recovery={recoverySlot}
      data-completed={completed}
      style={compact && !recoverySlot ? { borderColor: `color-mix(in srgb, ${habit.color} 22%, var(--border))` } : undefined}
      className={cn(
        compact
          ? 'ritual-card flex flex-col'
          : 'habit-list-entry relative flex flex-col border-b border-[var(--border)] py-4',
        recoverySlot && 'text-[var(--text)]',
      )}
    >
      {compact && <span aria-hidden="true" className="ritual-accent" style={{ backgroundColor: habit.color }} />}
      <div className="flex items-center justify-between gap-2">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: habit.color }} />
        <span className="ml-auto whitespace-nowrap font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
          {metric}
        </span>
        {stats.currentStreak > 0 && (
          <span className="flex shrink-0 items-center gap-1 whitespace-nowrap font-mono text-[9px] tabular-nums text-[var(--text-muted)]">
            <Flame size={11} /> {stats.currentStreak}d
          </span>
        )}
      </div>

      <button type="button" onClick={onEdit} className={cn('ritual-title-button mt-2 min-w-0 text-left', compact ? 'flex-1' : '')}>
        <span className={cn(
          'ritual-title font-display leading-[1.1] text-[var(--text)]',
          compact ? 'text-[16px]' : 'text-[21px]',
          completed && 'is-complete',
        )}>
          <span className="completion-strike-text">{habit.name}</span>
        </span>
        <span className="mt-1 block text-[10px] capitalize leading-snug text-[var(--text-muted)]">
          {habit.category} · {habit.timeOfDay}
        </span>
      </button>

      {anchor && (
        <p className="mt-2 break-words text-[10px] leading-snug text-[var(--text-soft)]">↳ After {anchor.name}</p>
      )}
      {habit.cueLocation && (
        <p className="mt-1 break-words text-[10px] leading-snug text-[var(--text-soft)]">{habit.cueLocation}</p>
      )}
      {recoverySlot && (
        <p className="mt-2 font-mono text-[8px] tracking-[0.06em] text-[var(--warn)]">PROTECT MOMENTUM</p>
      )}
      {habit.prepNote && !completed && (
        <button
          type="button"
          onClick={() => setPrepArmed((armed) => !armed)}
          aria-pressed={prepArmed}
          title={habit.prepNote}
          className={cn(
            'prep-toggle mt-2 inline-flex max-w-full items-center gap-1 whitespace-nowrap font-mono text-[8px] tracking-[0.04em]',
            prepArmed ? 'text-[var(--accent)]' : 'text-[var(--text-soft)]',
          )}
        >
          <Sparkles size={10} />
          {prepArmed ? 'PREP ARMED' : 'ARM PREP'}
        </button>
      )}

      <div className={cn('mt-auto flex items-center gap-2', compact ? 'pt-4' : 'pt-3')}>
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
            fallback={<Icon size={15} strokeWidth={1.7} />}
            size={17}
          />
        </button>
        {!compact && stats.currentStreak > 0 && (
          <span className="ml-auto flex items-center gap-1 font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
            <Flame size={12} /> {stats.currentStreak}d
          </span>
        )}
        <button
          type="button"
          aria-label={`More actions for ${habit.name}`}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
          className="ml-auto grid h-8 w-8 place-items-center rounded-full text-[var(--text-soft)] hover:bg-[var(--accent-soft)] hover:text-[var(--text)]"
        >
          <Ellipsis size={17} />
        </button>
      </div>

      {menuOpen && <div className="ritual-menu space-y-1">{actionMenu}</div>}
    </motion.article>
  )
}
