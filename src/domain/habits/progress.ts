import type { HabitRecordStatus } from './types'

export type HabitCompletionAction = 'undo' | 'record'
export type HabitProgressTransition = 'none' | 'undo' | 'record' | 'replace'

export function getHabitCompletionAction(status: HabitRecordStatus | undefined): HabitCompletionAction {
  return status === 'completed' ? 'undo' : 'record'
}

export function hasHabitProgress(status: HabitRecordStatus | undefined, actualValue = 0): boolean {
  return status === 'completed' || (status === 'partial' && actualValue > 0)
}

export function getHabitProgressTransition(
  previous: { status: HabitRecordStatus; actualValue?: number } | undefined,
  next: { status: HabitRecordStatus; actualValue?: number },
): HabitProgressTransition {
  const hadProgress = hasHabitProgress(previous?.status, previous?.actualValue)
  const hasProgress = hasHabitProgress(next.status, next.actualValue)
  if (!hadProgress && hasProgress) return 'record'
  if (hadProgress && !hasProgress) return 'undo'
  if (hadProgress && hasProgress && (previous?.status === 'partial') !== (next.status === 'partial')) {
    return 'replace'
  }
  return 'none'
}
