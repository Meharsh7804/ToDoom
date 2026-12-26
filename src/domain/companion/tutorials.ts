export interface CompanionTutorialStep {
  title: string
  body: string
  /** Optional selector kept for backwards compatibility with saved data. */
  target: string
}

export interface CompanionTutorial {
  id: string
  title: string
  steps: readonly CompanionTutorialStep[]
}

/**
 * Optional, page-level reference guides. Information lives in plain page
 * microcopy — never in companion speech bubbles or dialogue cards.
 */
export const COMPANION_TUTORIALS: readonly CompanionTutorial[] = [
  {
    id: 'habit-basics',
    title: 'A routine that fits real life',
    steps: [
      {
        title: 'Habits follow a schedule; tasks happen once.',
        body: 'Calendar progress uses scheduled days, so unscheduled days are never treated as misses.',
        target: '',
      },
      {
        title: 'Make the first step tiny.',
        body: 'Choose a minimum action for hard days and tie it to a cue you already notice.',
        target: '',
      },
    ],
  },
  {
    id: 'growth-basics',
    title: 'Read your growth with context',
    steps: [
      {
        title: 'Read percentages with context.',
        body: 'Adherence uses scheduled days; unscheduled, skipped and future days are not counted as misses.',
        target: '',
      },
      {
        title: 'Patterns are information, not verdicts.',
        body: 'Use a pattern to adjust one thing; a quieter spell is context, not a failure.',
        target: '',
      },
    ],
  },
  {
    id: 'review-basics',
    title: 'Make reflection useful',
    steps: [
      {
        title: 'Start with what actually happened.',
        body: 'Reviews summarize saved activity only. Journal words stay on this device and are never analyzed.',
        target: '',
      },
      {
        title: 'Choose one small next step.',
        body: 'One practical step is enough. Keep any adjustment kind and achievable.',
        target: '',
      },
    ],
  },
]
