# ToDoom Design System

The Phase 0 design foundation. This document covers the non-colour foundations — principles,
typography, spacing, radii, elevation, motion, layout and accessibility. Colour is documented in
[`themes.md`](themes.md); components in [`components.md`](components.md).

---

## 1. Principles

1. **Warm-minimal, not sterile.** Generous whitespace and calm surfaces, softened by one accent
   per theme, rounded geometry, and a hand-drawn companion. Nothing shouts; nothing is cold.
2. **Small steps feel good.** The interface celebrates consistency over intensity: gentle copy,
   soft progress rings, warm badges, no punishing red streaks or guilt-driven nudges.
3. **Mobile-first, never stretched mobile.** Every layout starts at 360px and earns its extra
   width: the shell changes shape (dock → rail → sidebar), and pages recompose
   with container queries rather than simply widening.
4. **Time of day is part of the product.** The interface changes atmosphere with the user’s local
   clock, without shifting structure or legibility.
5. **Honest by construction.** Phase 0 has no backend, so controls that lack a real action open a
   clearly labelled “Coming in Phase 1” notice. Mock data is labelled as sample data.
6. **Accessible defaults.** AA contrast in every theme, visible focus, keyboard-operable dialogs,
   tap-friendly controls, and motion that switches off when the system asks.

### Voice

Short, warm, second-person sentences. Encouraging, never preachy or gamified with pressure.
Headings are conversational (“Today’s rhythm”, “Reading your week”); helper copy explains the
promise plainly (“A two-minute habit is still a real habit”).

---

## 2. Typography

Self-hosted variable fonts via `@fontsource-variable` (SIL Open Font License) — no external font
requests.

| Role     | Family             | Token              | Typical use                                    |
| -------- | ------------------ | ------------------ | ---------------------------------------------- |
| Headings | `Manrope Variable` | `--font-heading`   | Hero, page titles, section/card titles, numerals in rings |
| Body     | `Inter Variable`   | `--font-body`      | Paragraphs, controls, labels, supporting copy  |

Fallback stacks degrade to system fonts. Headings use extrabold/bold weights with slightly
negative tracking (`--tracking-tight` / `--tracking-snug`); body uses regular/medium/semibold.

### Type scale

| Token              | Size    | Role                                                        |
| ------------------ | ------- | ----------------------------------------------------------- |
| `--text-display`   | 38px    | Desktop hero (applied at container ≥ 780px)                 |
| `--text-hero`      | 32px    | Hero heading on mobile/tablet                                |
| `--text-page`      | 26px    | Page titles (`h1`)                                           |
| `--text-section`   | 20px    | Section headings                                             |
| `--text-card`      | 16px    | Card titles                                                  |
| `--text-body-lg`   | 16px    | Lead paragraphs                                              |
| `--text-body`      | 15px    | Default body                                                 |
| `--text-body-sm`   | 14px    | Secondary body, control labels                               |
| `--text-supporting`| 13px    | Supporting copy, hints                                       |
| `--text-caption`   | 12px    | Captions, chart labels, badges                               |
| `--text-micro`     | 11px    | Eyebrows, meta, small badges                                 |
| `--text-nano`      | 10px    | Uppercase micro-labels (e.g. sidebar section labels)         |

Line heights: `--leading-tight` 1.14 (hero), `--leading-snug` 1.3, `--leading-normal` 1.5,
`--leading-relaxed` 1.6. Headings use `text-wrap: balance`; paragraphs use `text-wrap: pretty`.

### Utility classes (`base.css`)

- `.hero-title` — 32px → 38px inside a wide page container.
- `.page-title` — 26px page heading.
- `.section-title` — 20px section heading.
- `.card-title` — 16px card heading.
- `.eyebrow` — 11px uppercase, bold, wide tracking, muted colour.
- `.tabular` — `font-variant-numeric: tabular-nums`; applied to every changing number (rings,
  percentages, counters, day labels) so values do not jitter.
- `.text-muted`, `.text-subtle` — semantic text colour helpers.
- `.sr-only` — visually hidden, still read by assistive tech.

---

## 3. Spacing

A 4px base scale, intentionally short:

| Token        | Value |
| ------------ | ----- |
| `--space-1`  | 4px   |
| `--space-2`  | 8px   |
| `--space-3`  | 12px  |
| `--space-4`  | 16px  |
| `--space-6`  | 24px  |
| `--space-8`  | 32px  |
| `--space-12` | 48px  |

There is no `--space-5`; use the tokens above rather than raw spacing values. Page sections use
`--space-6` gaps on mobile and `--space-8` at wide containers. Card padding comes from the `Card`
`padding` prop (`sm`, `md`, `lg`, `none`), which maps to these tokens.

---

## 4. Radii, borders and elevation

| Token            | Value | Use                                            |
| ---------------- | ----- | ---------------------------------------------- |
| `--radius-xs`    | 6px   | Tiny swatches, inner details                   |
| `--radius-sm`    | 10px  | Small controls (chips, icon buttons, skip link)|
| `--radius-input` | 12px  | Inputs, standard buttons, theme quick-switch   |
| `--radius-md`    | 16px  | Standard cards, panels                         |
| `--radius-card`  | 18px  | Feature cards where a slightly softer shape is wanted |
| `--radius-card-lg` | 24px | Large hero/overview cards                     |
| `--radius-pill`  | 999px | Badges, pills, floating dock, avatars          |

Borders use `--color-border` for resting edges and `--color-border-strong` for interactive
outlines. Elevation is theme-aware via shadows (`--shadow-xs/sm/md/lg/dock`) — warm brown-tinted
in light themes, deeper neutral black in Night. Raised layers use surfaces
(`--color-surface`, `--color-surface-raised`, `--color-surface-sunken`) rather than heavy borders.

---

## 5. Motion

Motion is purposeful and quick: everything interactive lands between **150ms and 320ms**.

| Token              | Value      | Use                                                |
| ------------------ | ---------- | -------------------------------------------------- |
| `--duration-fast`  | 150ms      | Hover/press feedback, colour swaps                 |
| `--duration-base`  | 220ms      | Buttons, focus rings, dialog presence              |
| `--duration-slow`  | 320ms      | Larger transforms, theme cross-fade window         |
| `--ease-out`       | `cubic-bezier(0.22, 1, 0.36, 1)` | Decelerating entrances and reveals |
| `--ease-in-out`    | `cubic-bezier(0.65, 0, 0.35, 1)` | Loops and idle motion              |
| `--ease-spring`    | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Playful pops (check mark, celebration) |

Patterns used across the app:

- **Hover states only on pointer devices** (`@media (hover: hover)`) so touch devices do not get
  sticky hover.
- **Press feedback** via `:active` transforms (small scale/translate).
- **Page entrance:** each route page fades and rises 8px over 300ms (`page-enter`), keyed by
  pathname so it replays on navigation.
- **Interactive cards** lift slightly on hover (pointer devices only) and compress on press.
- **Companion:** gentle idle float/blink, a happy bounce, a thinking sway, and celebrating
  sparkle/twinkle keyframes — all disabled under reduced motion and on `animated={false}`.
- **Progress:** bars animate their fill over 520ms and rings animate `stroke-dashoffset` over
  700ms with `--ease-out`; numeric labels update immediately and use tabular numerals.
- **Dock active state:** the active destination lifts into a soft pill with an accent indicator
  that animates between items; only transform/opacity/colour are animated.
- **Sheets, modals and bubbles:** use the `usePresence` hook — a two-frame mount → open transition
  on enter, and a short exit window before unmount. Durations collapse to ~0 under reduced motion.
- **Theme cross-fade:** when the theme changes at runtime, `ThemeProvider` adds
  `html.theme-animating` for 380ms; a global rule transitions background, colour, border, fill,
  stroke, box-shadow and opacity over 320ms. The class is removed afterwards so normal
  interactions keep their own faster timings, and it is never applied on first paint.

### Reduced motion

`@media (prefers-reduced-motion: reduce)` in `base.css` collapses all animation and transition
durations to 0.01ms, disables smooth scrolling, and caps iterations to 1. `ThemeProvider` reads
`matchMedia('(prefers-reduced-motion: reduce)')` and skips the cross-fade window; `usePresence`
closes synchronously. Layout and state feedback (colour, text, progress values) remain intact.

---

## 6. Layout system

### Layout tokens

| Token              | Value | Meaning                                           |
| ------------------ | ----- | ------------------------------------------------- |
| `--sidebar-width`  | 240px | Desktop sidebar                                  |
| `--rail-width`     | 76px  | Tablet icon rail                                 |
| `--panel-width`    | 312px | Legacy token, no longer used by the shell        |
| `--dock-height`    | 66px  | Floating mobile dock                             |
| `--shell-max`      | 1440px| Maximum centred application shell                 |
| `--page-max`       | 1120px| Maximum workspace content width on desktop        |
| `--topbar-height`  | 56px  | Mobile top bar                                    |

Z-index scale: `--z-sticky` 20, `--z-topbar` 30, `--z-dock` 40, `--z-overlay` 100 (skip link uses
200 so it sits above overlays when focused).

`html { scrollbar-gutter: stable; }` reserves the scrollbar track so centered content does not
shift between short and tall pages. On classic-scrollbar platforms this means the visible layout
width is viewport width minus the scrollbar (e.g. 1425px of layout inside a 1440px window), which
is expected and not an overflow bug.

### Breakpoints

| Tier    | Width        | Navigation                              | Workspace                                   | Companion                                                    |
| ------- | ------------ | --------------------------------------- | ------------------------------------------- | ------------------------------------------------------------ |
| Mobile  | 360–767px    | Top bar + floating 5-icon dock          | Single column, 16px gutters                 | One non-verbal `PageCompanion` inside each page's own composition |
| Tablet  | 768–1199px   | 76px icon rail, no dock                 | One column, pages adapt via container queries | Same per-page placements, resized by container queries       |
| Desktop | ≥1200px      | 240px sidebar with quick theme switch   | 240 \| workspace                            | Same per-page placements (Home beside greeting, Habits peeking over cards, Growth beside chart, etc.) |

The shell is `max-width: 1440px` and centred; inside desktop, workspace content is capped at
1120px. The layout never exceeds these caps on ultrawide screens.

### Shell anatomy (`AppShell.tsx`, `app-shell.css`)

- `.app-shell` — flex column on mobile; CSS grid at ≥768px
  (`rail | main`), and at ≥1200px (`sidebar | main`).
- `.app-shell__page` is a **size container** (`container-name: page`) wrapping the routed page.
  Pages recompose against the width available to them, not the viewport — so the same rules work
  on tablet and desktop even with sidebars taking space.
- The companion is mounted inside each page (`PageCompanion`) with page-specific placement from
  `presence.css`; there is no global companion panel, floating overlay or chat surface.
- Route changes reset scroll to the top and restart the page entrance keyed by pathname.
- The skip link is the first focusable element and slides in when focused.

### Container-query adaptations (`pages.css`, `base.css`)

| Container width | What changes                                                             |
| --------------- | ------------------------------------------------------------------------ |
| ≥ 500px         | Split page headers go horizontal (title left, action right)              |
| ≥ 520px         | Growth stats become three columns                                        |
| ≥ 560px         | Growth chart bars grow to a taller track                                 |
| ≥ 600px         | Growth grid becomes two columns (chart + insights beside milestone)      |
| ≥ 640px         | Rewards collection strip and Profile hero switch to horizontal rows      |
| ≥ 680px         | Profile companion-entry card becomes a horizontal row                    |
| ≥ 720px         | Home columns split into two (habits/focus left, rhythm/insight right); page gap grows to 32px |
| ≥ 780px         | `.hero-title` grows from 32px to 38px (`--text-display`)                 |

### Mobile dock

Fixed at the bottom with `env(safe-area-inset-bottom)` padding, width capped to the content
column, `backdrop-filter` blur over a translucent `--color-dock` surface. Five destinations in
primary order: **Home, Habits, Growth, Rewards, Profile**. Each item has at least a 48px tap
target; the active item gets a pill background, accent icon and a small indicator dot that
animates in. Content reserves bottom padding (`96px + safe-area`) so nothing hides behind it.

### Tablet rail

A 76px fixed-width column with the logo mark on top, icon destinations with visible 10px labels,
a theme button that opens the Atmosphere sheet, and an avatar link to Profile. Pages keep
comfortable gutters (24px) and use the container queries above; at 768px the Growth page already
lays out chart and insights side by side because the page container reaches ~629px.

---

## 7. Accessibility

- **Colour contrast:** every semantic text/surface pairing is validated against WCAG AA; see
  [`themes.md`](themes.md#contrast-validation).
- **Focus:** a global `:focus-visible` rule draws a 2px `--color-focus` outline with a 2px offset;
  components with custom focus visuals (mood radios, segmented options, theme cards) draw their own
  ring inside clipped containers. `:focus` alone removes the outline only for pointer focus.
- **Landmarks:** `aside[aria-label="Sidebar"]` (and rail), `<nav aria-label="Primary">`,
  `<main id="main-content">`, headers and sections labelled via `aria-labelledby`/heading ids.
  Mobile and tablet navigation are hidden from the accessibility tree at breakpoints where they
  are not displayed via `display: none`.
- **Skip link:** first tab stop, visible on focus, jumps to `#main-content`.
- **Dialogs:** `ResponsiveDialog` renders `Modal` (centred, ≥768px) or `BottomSheet` (bottom
  docked, <768px). Both use `role="dialog"`, `aria-modal="true"`, labelled/described headers,
  move focus to a `[data-autofocus]` element or the panel itself, trap Tab/Shift+Tab within the
  panel, close on Escape and backdrop click, lock body scroll (compensating for scrollbar width),
  and restore focus to the trigger on close.
- **Live regions:** progress counts, status copy and helper notes announce politely where
  appropriate. Momo is non-verbal: the interactive mascot is a real button whose accessible name
  describes its current pose/expression (e.g. “Momo: peeking out”), and no chat or message log is
  presented as conversation.
- **Controls:** icon-only buttons require a `label` prop; circular check buttons use
  `role="checkbox"` with `aria-checked`; segmented filters use `aria-pressed`; theme and mood
  pickers are real radio inputs inside labelled groups, with arrow-key navigation.
- **Tap targets & sizing:** buttons come in 34px / 42px / 48px heights (`sm` / `md` / `lg`) and
  icon buttons in 32px / 40px / 44px; circular check buttons keep their visual size (28–32px) but
  extend their hit area with an invisible pseudo-element (~44px); dock items are 54px tall.
- **Motion:** fully covered by the reduced-motion rules above.
- **Sound/haptics:** none.

---

## 8. Content & placeholder conventions

- Every screen carries an eyebrow or badge marking it as a preview where useful (e.g. “Phase 0
  sample profile”, “Today’s rhythm”).
- Mock numbers are always paired with human copy so they read as illustration, not claims.
- A `FeatureNotice` always uses the same structure: badge (“Coming in Phase 1”, or a version badge
  for About), one-sentence description of the future feature, optional 2–3 detail bullets, and a
  standard footnote: *“Phase 0 is ToDoom’s visual foundation. Nothing you tap here is saved or sent
  anywhere yet.”*
- Companion behaviour is disclosed as local and deterministic; Companion Studio states that
  preview changes stay on screen until saved and that no remote AI is used.
- No control is silently dead: every button either changes real UI state (theme, ticks, filters,
  sheets, companion poses and customization) or opens a notice.

---

## 9. Design token files

| File                         | Contains                                                                 |
| ---------------------------- | ------------------------------------------------------------------------ |
| `src/styles/tokens.css`      | Fonts, type scale, spacing, radii, motion, layout, z-index, companion colour tokens |
| `src/styles/themes.css`      | Semantic colour tokens, shadows, focus/disabled/overlay/dock/progress colours per theme |
| `src/styles/base.css`        | Reset, global element styles, typography utilities, theme cross-fade rule, reduced-motion override |

Rules of thumb:

- Components consume **semantic tokens only** (`var(--color-…)`), never raw hex values.
- Companion illustration colours live in `tokens.css` as `--companion-*` and are the one
  intentional exception to the semantic-colour rule, because they are artwork rather than UI.
- New tokens go into the appropriate file first, then into components.
