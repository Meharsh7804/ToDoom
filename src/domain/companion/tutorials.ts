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
      { title: 'Habits repeat. Tasks don’t.', body: 'Habits follow a schedule; tasks are one-time. Your calendar only tracks days you scheduled.', target: '[data-tutorial-target="habits-intro"]' },
      { title: 'Make the first step tiny.', body: 'Pick a minimum action for hard days, tied to a cue you already notice.', target: '[data-tutorial-target="habit-create"]' },
    ],
  },
  {
    id: 'growth-basics',
    title: 'Read your growth with context',
    steps: [
      { title: 'Percentages count scheduled days only.', body: 'Unscheduled and future days aren’t misses.', target: '[data-tutorial-target="growth-overview"]' },
      { title: 'Patterns aren’t judgments.', body: 'Use them to adjust one thing — a quieter spell is information, not a verdict.', target: '[data-tutorial-target="growth-insights"]' },
    ],
  },
  {
    id: 'review-basics',
    title: 'Make reflection useful',
    steps: [
      { title: 'Start with what happened.', body: 'Reviews summarize saved activity only — your journal words are never read by Momo.', target: '[data-tutorial-target="review-summary"]' },
      { title: 'Choose one next step.', body: 'Brief is fine. Keep the adjustment small and kind.', target: '[data-tutorial-target="review-editor"]' },
    ],
  },
]
