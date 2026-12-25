export interface CompanionTutorialStep {
  title: string
  body: string
  target: string
}

export interface CompanionTutorial {
  id: string
  title: string
  steps: readonly CompanionTutorialStep[]
}

export const COMPANION_TUTORIALS: readonly CompanionTutorial[] = [
  {
    id: 'habit-basics',
    title: 'A routine that fits real life',
    steps: [
      { title: 'Habits and tasks are different', body: 'Habits repeat on a schedule. Tasks are one-time actions. Your habit calendar tracks only the routines you actually scheduled.', target: '[data-tutorial-target="habits-intro"]' },
      { title: 'Make the first step small', body: 'Give a habit a minimum action you can manage on a difficult day, then connect it to a cue you already notice.', target: '[data-tutorial-target="habit-create"]' },
    ],
  },
  {
    id: 'growth-basics',
    title: 'Read your growth with context',
    steps: [
      { title: 'Adherence is about scheduled days', body: 'The percentage uses eligible scheduled occurrences. Unscheduled days and future dates are not counted as misses.', target: '[data-tutorial-target="growth-overview"]' },
      { title: 'Patterns are not judgments', body: 'Use the details to decide what to adjust. A quieter period is information, not a score about you.', target: '[data-tutorial-target="growth-insights"]' },
    ],
  },
  {
    id: 'review-basics',
    title: 'Make reflection useful',
    steps: [
      { title: 'Start with what happened', body: 'Reviews summarize saved activity only. Your journal text is never automatically analyzed by the companion.', target: '[data-tutorial-target="review-summary"]' },
      { title: 'Choose one next step', body: 'A reflection can be brief. Keep any adjustment specific and kind to your actual schedule.', target: '[data-tutorial-target="review-editor"]' },
    ],
  },
]
