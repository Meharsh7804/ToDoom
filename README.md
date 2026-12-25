# ToDoom

**Become someone you’re proud of.**

ToDoom is a mobile-first personal growth app. Phase 3 extends the Phase 0 design system and
Phase 1–2 local-first habit, task, growth, and reflection workflows with a customizable personal
companion. There is no account, backend, paid API, cloud analytics service, or third-party runtime
asset request.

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
  weighted average of the habit and task completion rates, and direct actions.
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
  appearance and name, tune one of six personalities, manage local memories and message settings,
  and replay optional screen-specific guides.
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
tutorial records. The version 3 schema adds companion stores without replacing existing records.
The existing theme choice and last-visit timestamp remain small `localStorage` preferences. No
data is sent to a server. Export creates a versioned JSON snapshot; import validates record shapes,
dates, identifiers, references and timezone before asking for confirmation and replacing local data
transactionally. Version 1 and 2 backups remain supported. Clearing site data removes local records.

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
primitives are retained. Companion responses are deterministic and based only on in-app events;
the character is locally authored SVG/CSS artwork, and the system does not connect to an AI service.
Memory is limited to selected routine context and real progress milestones; journal text is not
collected or analyzed. Companion messages, memory collection, animations and guides can be managed
in Studio. No dependency was added for Phase 3.

## Verification

Run:

```bash
npm test
npm run lint
npm run build
```

Tests cover daily/weekday/custom scheduling, future and paused dates, completed/partial/skipped
states, streak continuity and breaks, timezone boundaries, period ranges, adherence, life-area and
task summaries, insights, milestone IDs, and valid/invalid version 1 and version 2 backup shapes.
Companion tests cover character/preset defaults, stable event IDs, personality response changes,
frequency and mute controls, supported memory retrieval, journal privacy, and version 3 backups.

## Known limitations

- This is device-local storage, not synchronization. A backup is needed to move data between
  browsers/devices.
- There is no service worker/PWA cache. Once loaded, application behavior is local and makes no
  service calls, but a fresh offline load or hard refresh is not guaranteed.
- Browser notifications/reminders, cross-device accounts, language translation, profile photos,
  and reward progression are not implemented.
- The Rewards screen remains the Phase 0 illustrative preview. No reward economy is active.
- The companion uses deterministic templates and does not call an LLM or observe activity outside
  the application. Character art is a polished local placeholder system rather than a set of
  professionally illustrated assets.
- Tutorials currently cover the first visit to Habits, Growth and Reviews. They are optional and
  can be replayed in Companion Studio.
- Growth insights are descriptive, not medical advice or promises of outcomes.
- Analytics enumeration is bounded to 3,660 calendar days per calculation; older custom ranges
  are not fully represented.
- The additive IndexedDB v2-to-v3 upgrade and all responsive/theme combinations have not been
  exhaustively browser-tested; automated tests validate backup compatibility, not an existing
  browser database migration.

## Design-system documentation

- [`docs/design-system.md`](docs/design-system.md)
- [`docs/themes.md`](docs/themes.md)
- [`docs/components.md`](docs/components.md)
