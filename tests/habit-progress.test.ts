import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getHabitCompletionAction,
  getHabitProgressTransition,
  hasHabitProgress,
} from '../src/domain/habits/progress.ts'

test('partial numeric progress stays editable while completed records can be undone', () => {
  assert.equal(getHabitCompletionAction('partial'), 'record')
  assert.equal(getHabitCompletionAction('completed'), 'undo')
  assert.equal(getHabitCompletionAction('skipped'), 'record')
  assert.equal(getHabitCompletionAction(undefined), 'record')
})

test('zero-value partial records do not count as qualifying progress', () => {
  assert.equal(hasHabitProgress('partial', 0), false)
  assert.equal(hasHabitProgress('partial', 2), true)
  assert.equal(hasHabitProgress('completed', 0), true)
  assert.equal(hasHabitProgress('skipped', 5), false)
})

test('correcting partial progress reverses or replaces its progression event', () => {
  assert.equal(
    getHabitProgressTransition({ status: 'partial', actualValue: 3 }, { status: 'partial', actualValue: 0 }),
    'undo',
  )
  assert.equal(
    getHabitProgressTransition({ status: 'partial', actualValue: 3 }, { status: 'completed', actualValue: 10 }),
    'replace',
  )
  assert.equal(
    getHabitProgressTransition({ status: 'partial', actualValue: 0 }, { status: 'partial', actualValue: 2 }),
    'record',
  )
  assert.equal(
    getHabitProgressTransition({ status: 'completed' }, { status: 'completed' }),
    'none',
  )
})
