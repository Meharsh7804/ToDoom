# ToDoom

**Become someone you’re proud of.**

ToDoom is a mobile-first personal growth app. Its local-first habit, task, growth, reflection,
companion and progression workflows use no account, backend, paid API, cloud analytics service or
third-party runtime asset request.

## Quick start

Requirements: Node.js 22+ and npm.

```bash
npm install
npm run dev
```

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check and build the production bundle |
| `npm run lint` | Run Oxlint |
| `npm test` | Run the Node test suite for scheduling, streaks, analytics, timezone dates, and backup validation |
| `npm run preview` | Serve the production bundle locally |

Routes use `BrowserRouter`; static hosting must rewrite unknown paths to `index.html`.

## Main workflows

- **First run (`/onboarding`)** — collect a display name, timezone, life areas, personal goals,
  daily routine and a realistic time commitment. Users choose which local library suggestions to
  add. Setup is saved on-device and does not repeat after completion; Profile can reopen preferences.
- **Home (`/home`)** — shows timezone-aware greeting, scheduled habits, due-today tasks, an equally
  weighted average of the habit and task completion rates, and direct actions. On phones the same
  screen becomes a cinematic scene: layered SVG hills, sun/moon and clouds driven by the existing
  time-of-day themes, Momo standing in the world, and progress as a compact pill over the landscape
  (`src/styles/mobile.css`).
- **Habits (`/habits`)** — create and edit habits, filter by category/status, pause or archive
  without deleting history, search a curated library, record completion/partial progress, skip a
  scheduled day, add a note, and customize a starter action.
- **Tasks** — create, edit, complete/undo, reorder, delete with confirmation, and reschedule
  one-time activities. Future and overdue tasks remain accessible from Home.
- **Calendar (`/calendar`)** — navigate months, filter by habit and inspect real records.
  Unscheduled, completed, partial, skipped, missed, paused and future days are distinguished.
- **Growth (`/growth`)** — calculate weekly follow-through, active streaks and category patterns
  from saved habit schedules and records rather than sample statistics. Period and life-area
  filters, trend summaries, descriptive insights and milestones use only local activity.
- **Reviews (`/reviews`)** — review the previous seven complete days or a completed month, save
  private structured reflections, search and filter the journal, and export a local review report.
- **Companion Studio (`/companion`)** — select from 12 locally illustrated characters, customize
  appearance and name, tune one of six personalities, preview poses on a large expressive stage,
  manage local memories, expression settings and optional guides, and replay screen-specific notes.
- **Contextual companion presence** — Momo appears once per screen inside that page's own layout
  (in the Home scene, peeking over the Habit list, beside the Growth chart, holding a gift on
  Rewards, beside profile info, and on the Studio stage). Momo communicates non-verbally through
  expressions, gestures, held props and reactions to real app events (habit and task completions,
  unlocks, milestones, empty states, personality changes). Tapping Momo answers with a playful
  side-eye. There are no companion speech bubbles, chat boxes, message cards or floating overlays.
  Numeric habit progress, habit notes and destructive confirmations use bottom sheets instead of
  native browser prompts/dialogs.
- **Progression (`/rewards`)** — see earned Growth Points, levels, daily/weekly summaries, optional
  quests, achievements, keepsakes, recent celebrations and a transaction history.
- **Personal world (`/world`)** — choose unlocked room backgrounds, place and adjust keepsakes,
  and view a world shaped by earned progression.
- **Profile (`/profile`)** — keep the four-theme Phase 0 selector, edit onboarding preferences,
  open Companion Studio, and export/import a JSON data backup.

Habits and tasks are separate records. A habit has identity/goal, trigger, stack, minimum/target
action, two-minute starter, tracking mode, cadence, timezone-aware dates, optional reminder
preference, status and order. A task has its own priority, category, due date, time, estimate,
notes, status and order. Reminder times are stored as preferences; browser notifications are not
scheduled in this release.

## Local data and privacy

Structured data uses browser **IndexedDB** stores for profile, habits, habit completions, tasks,
daily/weekly/monthly reflections, milestones, and companion profile, memory, interaction, event and
tutorial records, plus progression profile, point ledger, event receipts, levels, unlocks, quests,
world layout, achievements and celebrations. Version 4 adds these stores without replacing existing
records.
The existing theme choice and last-visit timestamp remain small `localStorage` preferences. No
data is sent to a server. Export creates a versioned JSON snapshot; import validates record shapes,
dates, identifiers, references and timezone before asking for confirmation and replacing local data
transactionally. Version 1–3 backups remain supported; older backups start with an empty progression
ledger and do not receive retrospective points or unlocks. Clearing site data removes local records.

Habit dates are `YYYY-MM-DD` calendar dates evaluated in the profile timezone. Daily, weekday and
custom weekday schedules only expect their selected days. An uncompleted scheduled date becomes
missed only after it is before the current date in that timezone. Paused date ranges and archived
dates do not add missed days; consecutive streaks skip unscheduled and paused dates and stop at a
missed or intentionally skipped scheduled day. The current in-progress day does not break a streak.

Adherence is on-time completed scheduled occurrences divided by eligible scheduled occurrences.
Future dates are excluded; skipped and partial occurrences are reported separately. Weekly reviews
use the previous seven complete days, and monthly reviews use completed calendar months. Insights
are deterministic descriptions of saved records, not claims about causation.

The four Phase 0 themes, responsive mobile dock/tablet rail/desktop sidebar and existing UI
primitives are retained. Route screens load as separate chunks to reduce the initial JavaScript
payload. Companion reactions are deterministic, non-verbal and based only on in-app events;
the character is locally authored SVG/CSS artwork, and the system does not connect to an AI service.
Memory is limited to selected routine context and real progress milestones; journal text is not
collected or analyzed. Companion visibility, reactions, memory collection, animations and guides can
be managed in Studio. No dependency was added for Phase 3 or Phase 4.

Progression is deterministic and local. Growth Points are append-only transactions with stable
source IDs; undoing a habit/task completion adds a linked negative reversal instead of editing the
original entry. Minimum habit actions earn 5 points and target completions earn 10. Task rewards are
priority-weighted and capped at 30 per local calendar day. Reviews, personal milestones and optional
quests use fixed values in `src/domain/progression/catalog.ts`. Levels use fixed thresholds followed
by a steady 600-point interval. Unlocks are defined milestones rather than random drops; the
companion's evolution stage follows level changes without replacing its chosen character or
appearance. Daily, weekly and one-time quests only count after the user activates them. A missed or
expired quest carries no penalty. The personal world accepts only locally unlocked decorations and
backgrounds. Journal text is never used by progression.

## Verification

Run:

```bash
npm test
npm run lint
npm run build
```

Tests cover daily/weekday/custom scheduling, future and paused dates, completed/partial/skipped
states, streak continuity and breaks, timezone boundaries, period ranges, adherence, life-area and
task summaries, insights, milestone IDs, progression deduplication, reversible rewards, task caps,
quest activation/completion, level and companion evolution, locked world items, partial-progress
editing behavior, automatic theme boundaries, manual overrides, semantic color contrast, and
valid/invalid version 1–4 backup shapes. Companion tests cover character/preset defaults, stable
event IDs, personality response changes, frequency and mute controls, supported memory retrieval
and journal privacy.

## Known limitations

- This is device-local storage, not synchronization. A backup is needed to move data between
  browsers/devices.
- There is no service worker/PWA cache. Once loaded, application behavior is local and makes no
  service calls, but a fresh offline load or hard refresh is not guaranteed.
- Browser notifications/reminders, cross-device accounts, language translation and profile photos
  are not implemented.
- The companion uses deterministic templates and does not call an LLM or observe activity outside
  the application. Character art is a polished local placeholder system rather than a set of
  professionally illustrated assets.
- Optional plain-text guides cover the first visit to Habits, Growth and Reviews. They are
  dismissible page notes (never companion bubbles) and can be replayed in Companion Studio.
- Growth insights are descriptive, not medical advice or promises of outcomes.
- Analytics enumeration is bounded to 3,660 calendar days per calculation; older custom ranges
  are not fully represented.
- The additive IndexedDB upgrades and all responsive/theme combinations have not been exhaustively
  browser-tested; automated tests validate backup compatibility and deterministic progression
  logic, not migration of a user's existing browser database.

## Design-system documentation

- [`docs/design-system.md`](docs/design-system.md)
- [`docs/themes.md`](docs/themes.md)
- [`docs/components.md`](docs/components.md)
