# ToDoom — Phase 0: Design Foundation & Application Shell

**Become someone you’re proud of.**

ToDoom is a warm, mobile-first personal-growth app: build habits, keep small promises, and
become someone you’re proud of. This repository contains **Phase 0** — the visual foundation,
theme engine, responsive application shell, reusable component library, and the local companion
mascot **Momo** — wired into five placeholder screens.

Everything you see runs locally with **zero paid services, no backend, no accounts, no trackers
and no external asset requests**. Fonts are self-hosted, Momo is a local SVG, icons are a local
package, and all sample data is clearly labelled mock content.

---

## Quick start

Requirements: a current Node.js LTS (developed and verified on Node 22) and npm.

```bash
npm install
npm run dev        # local dev server (Vite), usually http://localhost:5173
```

| Script            | What it does                                                    |
| ----------------- | --------------------------------------------------------------- |
| `npm run dev`     | Start the Vite dev server with HMR                              |
| `npm run build`   | Type-check (`tsc -b`) and produce the production bundle in `dist/` |
| `npm run preview` | Serve the production build locally (usually http://localhost:4173) |
| `npm run lint`    | Run Oxlint over the project                                      |

There is no test script in `package.json`; verification was done with lint, type-check/build and
an out-of-repo browser test harness (see [Verification](#verification)).

### Hosting note

Routing uses `BrowserRouter` with real paths (`/home`, `/habits`, …). Any static host must be
configured to rewrite unknown paths to `index.html` (an SPA fallback) so deep links and refreshes
work. `vite preview` already handles this.

---

## Routes

| Path       | Screen        | What Phase 0 shows                                                                 |
| ---------- | ------------- | ---------------------------------------------------------------------------------- |
| `/`        | —             | Redirects to `/home`                                                                |
| `/home`    | Home          | Time-aware greeting, today’s ring & summary, an inline Momo moment, habit preview, focus tasks |
| `/habits`  | Habits        | All sample habits with category filters, an empty state for an empty category, “New habit” notice (bottom sheet on mobile, modal on larger screens) |
| `/growth`  | Growth        | Consistency stats, 7-day bar chart (recent / previous), insights, milestone card    |
| `/rewards` | Rewards       | Unlocked rewards and in-progress reward cards with progress                         |
| `/profile` | Profile       | Profile hero, theme selector, companion settings (live mood preview), settings preview rows |
| anything else | Not found  | Friendly 404 screen with a way back home                                            |

The mobile dock, tablet rail and desktop sidebar all navigate between the five main screens.
The system is deliberately honest: controls that belong to a later phase open a clearly labelled
**“Coming in Phase 1”** notice instead of pretending to save anything.

---

## What is in Phase 0

- **Four automatic themes** that follow local time — Morning, Afternoon, Evening, Night — with a
  manual override (Auto / Morning / Afternoon / Evening / Night) that persists in `localStorage`
  and stays active until Auto is restored. Theme changes cross-fade without a reload, and an inline
  boot script applies the right theme before first paint (no flash).
- **Responsive application shell** with three layouts:
  - **Mobile (360–767px):** top bar, single column, floating five-icon pill dock with safe-area
    padding, inline companion moments.
  - **Tablet (768–1199px):** compact 76px icon rail, adaptive page columns, inline companion moments.
  - **Desktop (≥1200px):** 240px sidebar, centred workspace capped at 1440px, and a contextual
    right-hand companion panel (312px) on Home and Growth.
- **Momo the companion**, drawn entirely from a local SVG + CSS: idle, happy, thinking and
  celebrating moods, plus inline expandable/dismissible moments, desktop panel prompts with local
  canned responses, and a mood preview in Profile.
- **Reusable components** — Button, IconButton, Card, SectionHeader, ProgressBar, ProgressRing,
  HabitCard, TaskCard, RewardCard, Companion family, FloatingDock, Sidebar, TabletRail,
  MobileTopBar, ThemeSelector, ThemeQuickSwitch, ThemeDialog, EmptyState, Modal, BottomSheet,
  ResponsiveDialog, FeatureNotice, Avatar, Badge, StatCard, CheckButton, SegmentedControl and more.
- **Micro-interactions** with 150–320ms transitions, hover/press/focus states, animated progress,
  card entrances, dock active indicator, sheet/modal presence animations, and a full
  `prefers-reduced-motion` fallback.
- **Accessibility groundwork:** skip link, semantic landmarks, visible `:focus-visible` rings,
  focus trapping/Escape/restore in dialogs, accessible names on icon-only controls, ARIA live
  regions for dynamic status, arrow-key radio groups, and WCAG AA contrast checked across all four
  themes.

---

## Sample data & what is intentionally not real

- All people, habits, tasks, stats, insights, rewards and companion responses are **hand-written
  sample content** in `src/data/mock.ts` and `src/data/companion.ts`. There is no network layer.
- Ticking a habit or a focus task updates shared UI state for the current tab session only
  (`PreviewDataProvider`) — it is **not saved** and resets on refresh.
- The **only** persisted value is the theme mode (`localStorage` key `todoom.theme-mode`).
- “New habit” (and “Add a home habit” in the empty state) opens a notice that habit creation arrives
  in Phase 1; companion settings preview moods in the current visit; and the controls below open
  `FeatureNotice` dialogs that say so plainly.
- Companion panel prompt responses are pre-written strings chosen locally after a short
  “thinking” pause. No AI service, no API keys.

See [Phase 0 boundaries](#phase-0-boundaries--known-limitations) below.

---

## Project structure

```text
.
├─ index.html                  # Anti-FOUC theme boot script + document head
├─ public/favicon.svg          # Local brand favicon
├─ src/
│  ├─ main.tsx                 # Entry point + CSS import order
│  ├─ App.tsx                  # Providers + route table
│  ├─ styles/
│  │  ├─ tokens.css            # Non-colour design tokens (type, spacing, radii, motion, layout)
│  │  ├─ themes.css            # Semantic colour tokens for the four themes
│  │  └─ base.css              # Reset, global utilities, reduced-motion rules
│  ├─ theme/                   # theme.ts, ThemeContext, ThemeProvider, index
│  ├─ hooks/                   # usePresence, useDialogA11y, useMediaQuery, useNow
│  ├─ state/                   # PreviewDataProvider (session-only sample ticks)
│  ├─ data/                    # mock.ts (sample data), companion.ts (moments + panel configs)
│  ├─ config/navigation.ts     # Five primary destinations + tagline
│  ├─ layouts/                 # AppShell + app-shell.css (grid, rail/sidebar/dock visibility)
│  ├─ components/
│  │  ├─ ui/                   # Primitives, overlays, notices (ui.css, feature-notice.css)
│  │  ├─ companion/            # Companion, CompanionBubble, CompanionMoment, CompanionPanel, moods
│  │  ├─ theme/                # ThemeSelector, ThemeQuickSwitch, ThemeDialog
│  │  ├─ navigation/           # Sidebar, TabletRail, FloatingDock, MobileTopBar
│  │  ├─ habits/               # HabitCard, TaskCard
│  │  ├─ rewards/              # RewardCard
│  │  └─ brand/                # Logo / LogoMark
│  └─ pages/                   # HomePage, HabitsPage, GrowthPage, RewardsPage, ProfilePage, NotFoundPage, pages.css
├─ docs/
│  ├─ design-system.md         # Foundations: typography, spacing, motion, layout, accessibility
│  ├─ themes.md                # Theme schedule, palettes, engine internals, contrast validation
│  └─ components.md            # Component inventory, props and usage examples
├─ .oxlintrc.json
├─ vite.config.ts
└─ package.json
```

Runtime dependencies are limited to `react`, `react-dom`, `react-router-dom`, `lucide-react` and
two self-hosted variable fonts (`@fontsource-variable/manrope`, `@fontsource-variable/inter`).
There is no animation library, state library or CSS framework — motion is CSS, state is React
context.

---

## Theming in brief

Themes follow local time automatically:

| Theme     | Local time    | Mood                             |
| --------- | ------------- | -------------------------------- |
| Morning   | 05:00–11:59   | Warm, optimistic, energetic      |
| Afternoon | 12:00–16:59   | Clean, focused, refreshing       |
| Evening   | 17:00–19:59   | Dreamy, peaceful, reflective     |
| Night     | 20:00–04:59   | Calm, intimate, low-distraction  |

Users can override the theme from Profile (full `ThemeSelector`), the desktop sidebar
(`ThemeQuickSwitch`), or the Atmosphere sheet on mobile/tablet. The override is remembered in
`localStorage` until **Auto** is chosen again. A boundary timer plus focus/visibility checks update
the theme at 05:00, 12:00, 17:00 and 20:00 without a reload, and other open tabs follow along.

The greeting is time-aware as well: “Good morning” (05–12), “Good afternoon” (12–17),
“Good evening” (17–22) and “Hello, night owl” (22–05; Home uses “Still glowing, Maya?”). Note
that 20:00–21:59 therefore uses the Night theme with a “Good evening” greeting — intentional.

Full palette tokens, engine details and contrast results: [`docs/themes.md`](docs/themes.md).

---

## Momo the companion

Momo is an original character drawn from layered SVG shapes in
`src/components/companion/Companion.tsx`, styled in `companion.css`:

- **Moods:** `idle` (Calm), `happy` (Cheerful), `thinking` (Pondering), `celebrating`
  (Celebrating). Each changes eyes, mouth, cheeks, sparkles and body motion.
- **Sizes:** `sm`, `md`, `lg`, `xl`; `animated={false}` freezes idle motion; pass `alt` to expose
  it as an image with a description (omitted = decorative).
- **Placement is contextual:** inline `CompanionMoment`s on Home, Habits, Growth and Rewards;
  a desktop right-hand `CompanionPanel` on Home and Growth with canned prompt responses; a mood
  preview and settings entry on Profile.
- **Replaceable by design:** moods are referenced by name (`idle | happy | thinking | celebrating`)
  and colours are CSS custom properties, so the artwork can be swapped for illustrated assets
  without touching the pages or data.

---

## Documentation

- [`docs/design-system.md`](docs/design-system.md) — design principles, typography, spacing,
  radii, motion, layout rules, responsive behaviour and accessibility.
- [`docs/themes.md`](docs/themes.md) — the four palettes (anchors and tuned semantic tokens), the
  auto schedule, how the theme engine works, and how to tune or add a theme.
- [`docs/components.md`](docs/components.md) — every reusable component, its props, variants and
  short usage examples.

---

## Verification

Phase 0 was checked with:

- `npm run lint` — Oxlint, no warnings.
- `npm run build` — TypeScript build + Vite production build, clean.
- A scripted browser check of the **production build** (headless Chrome driven by Playwright from
  a temporary folder outside this repository, not shipped here): **191/191 checks passed** plus
  **14/14 additional checks** covering layout overflow and console errors on all six routes across
  360, 390, 768, 1024, 1280, 1440 and 1920px viewports; the mobile, tablet and desktop flows;
  all four themes plus boundary transitions at 05:00, 12:00, 17:00, 20:00, 22:00 and 04:59;
  manual override persistence and lock across a boundary; cross-tab sync; pre-React theme boot
  from stored values and fallback from corrupt values; reduced motion; the 1440px shell cap;
  focus trapping and restoration in dialogs; and keyboard arrow navigation in the mood picker.
- Visual review of captured screenshots for the main screens at mobile, tablet and desktop sizes
  in every theme.
- A separate contrast script validated **116 colour pairings** across all four themes (0 failures):
  body and supporting text ≥ 4.5:1, focus indicators ≥ 3:1, and primary text in Night ≥ 7:1.

Because the browser harness lives outside the repo, these counts describe the verification run
for this snapshot rather than a command you can re-run from `package.json`.

---

## Phase 0 boundaries & known limitations

- **No backend, no accounts, no sync.** Everything except the theme preference resets on refresh.
- **No real AI.** Companion prompt answers are locally written samples; the panel footnote says so.
- **Placeholder controls are intentionally non-functional** and open a “Coming in Phase 1” notice:
  New habit / Add a home habit, Edit profile, Notifications & reminders, Privacy & data,
  Accessibility & display, Help & support, and About ToDoom. Every other button either updates
  real UI state or navigates to another screen — there are no dead buttons.
- **Sample data only.** Growth numbers, rewards, streaks and people are illustrative.
- **Theme override persists** in `localStorage`; clearing site data restores Auto behaviour.
- **Light/dark is per theme** (Night is dark), not a separate OS-driven switch.
- **No PWA/offline caching or service worker** — the app is a standard static SPA.
- **Browser target:** modern evergreen browsers. CSS container queries, `:has()`, `color-scheme`
  and `scrollbar-gutter` are used; legacy browsers are out of scope for Phase 0.
- **Test harness not included in the repo**, as noted above.

---

## Next steps (post-Phase 0)

- Real persistence and accounts, then notifications and reminders.
- Habit creation/editing flows and richer history.
- Real companion conversations and selectable illustrated companion styles.
- Self-hosted onboarding and a help centre.
