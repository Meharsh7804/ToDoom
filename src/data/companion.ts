import type { CompanionPanelConfig } from '../components/companion/CompanionPanel'

/* --------------------------------------------------------------------------
   Companion copy — inline moments and desktop panel content.
   All responses are locally written samples for Phase 0 (no AI service).
   -------------------------------------------------------------------------- */

export const HOME_MOMENT = {
  mood: 'happy' as const,
  message: 'I saved you a gentle start, Maya — two minutes of stretching counts.',
  detail:
    'You’re three habits in already. If the day gets loud, come back for one small tick; that still counts as showing up.',
}

export const HABITS_MOMENT = {
  mood: 'idle' as const,
  message: 'Start smaller than feels impressive. A two-minute habit is still a real habit.',
  detail:
    'Try pairing a new habit with something you already do — after coffee, after brushing your teeth. Consistency loves a reliable cue.',
}

export const GROWTH_MOMENT = {
  mood: 'thinking' as const,
  message: 'Mornings are your strong ground, Maya. Your evenings just need a smaller ask.',
  detail:
    'When you’re tired, five pages is a promise you can keep. The goal is showing up, not impressing anyone.',
}

export const REWARDS_MOMENT = {
  mood: 'celebrating' as const,
  message: 'Three unlocks this month — pause for a second and actually enjoy one of them.',
  detail:
    'Rewards work best when they’re felt, not just collected. Pick Slow Sunday and let it be properly slow.',
}

export const HOME_PANEL: CompanionPanelConfig = {
  context: 'Today’s check-in',
  mood: 'happy',
  message: 'Hello, Maya. I kept today light on purpose — one small step is enough to begin.',
  detail:
    'You’ve already made a start. If the day gets loud, come back for one tiny tick; showing up still counts.',
  prompts: [
    {
      id: 'plan',
      label: 'Plan my day',
      message:
        'Start with the smallest thing that still feels like you. Morning stretch, then one focus block before the noise rolls in.',
      detail:
        'Leave the rest on the list without guilt. Three finished things beat nine half-started ones.',
      mood: 'happy',
    },
    {
      id: 'stuck',
      label: 'I feel stuck',
      message:
        'Shrink the step until it feels almost too easy. Two minutes of stretching. One sentence in your journal.',
      detail:
        'Momentum rarely arrives before you start — it usually shows up about two minutes after.',
      mood: 'idle',
    },
    {
      id: 'win',
      label: 'Celebrate with me',
      message:
        'Three habits before lunch? I’m doing a little spin for you — that’s a genuinely lovely morning.',
      detail:
        'Take ten seconds to notice it. Naming a win out loud makes it easier to repeat tomorrow.',
      mood: 'celebrating',
    },
  ],
}

export const GROWTH_PANEL: CompanionPanelConfig = {
  context: 'Reading your week',
  mood: 'thinking',
  message: 'You’re most consistent in the morning, Maya. That quiet 9–11am window is doing the heavy lifting.',
  detail:
    'Evenings are softer — 58% kept. That isn’t a flaw to fix, just a window that might need a smaller ask.',
  prompts: [
    {
      id: 'pattern',
      label: 'Show my pattern',
      message:
        'Mornings are your strong ground: 82% kept. Evenings sit at 58%. Weekends are steady, especially Sundays.',
      detail:
        'If you want one lever: protect mornings, shrink evenings. Don’t add a new habit just yet.',
      mood: 'thinking',
    },
    {
      id: 'nudge',
      label: 'One gentle nudge',
      message:
        'Try reading just five pages after dinner instead of ten. A smaller ask is easier to say yes to when you’re tired.',
      detail: 'Keep the two-minute stretch exactly where it is — that one is carrying your streak.',
      mood: 'happy',
    },
    {
      id: 'streak',
      label: 'Celebrate my streak',
      message: 'Twelve days unbroken — a personal best, Maya. I’m genuinely proud of you.',
      detail: 'Two more days and the Two-Week Rhythm reward is yours.',
      mood: 'celebrating',
    },
  ],
}

/** Desktop right-panel content per route. `null` hides the panel. */
export function getCompanionPanel(pathname: string): CompanionPanelConfig | null {
  if (pathname === '/home') return HOME_PANEL
  if (pathname === '/growth') return GROWTH_PANEL
  return null
}
