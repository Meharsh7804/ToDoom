# ToDoom Components

Reference for the reusable UI layer built in Phase 0. Every component consumes semantic design
tokens (see [`design-system.md`](design-system.md) and [`themes.md`](themes.md)), so it adapts to
all four themes automatically.

- **Location:** `src/components/` grouped by role (`ui`, `companion`, `theme`, `navigation`,
  `habits`, `rewards`, `brand`), with `src/layouts/AppShell.tsx` for the shell and `src/pages/*`
  for routed screens.
- **Styling:** plain CSS co-located per group (`ui.css`, `companion.css`, `navigation.css`,
  `theme-selector.css`, `habits.css`, `rewards.css`, `feature-notice.css`, `pages.css`,
  `app-shell.css`), imported once in `src/main.tsx`. No CSS-in-JS, no CSS modules. Class names use
  a `block__element--modifier` convention prefixed by component.
- **Types:** components are typed with explicit prop interfaces; `className` is accepted wherever
  a parent may need to place or size a component.

Example imports below assume a file inside `src/pages/`.

---

## 1. Component index

### UI primitives (`src/components/ui/`)

| Component                       | Purpose                                                            |
| ------------------------------- | ------------------------------------------------------------------ |
| `Button`, `ButtonLink`          | Filled/soft/ghost actions and router-aware link buttons            |
| `IconButton`                    | Icon-only square button with required accessible label             |
| `Card`                          | Surface container with variants, padding, radius and optional hover lift |
| `SectionHeader`                 | Eyebrow + title + description + action row                         |
| `ProgressBar`                   | Labelled horizontal progress track with animated fill              |
| `ProgressRing`                  | Circular SVG progress with centred slot                            |
| `Badge`                         | Small status/label pill with tone, icon or dot                     |
| `Avatar`                        | Initial-based avatar (no image requests)                           |
| `CheckButton`                   | Checkbox-style toggle used in habit and task cards                 |
| `StatCard`                      | Compact statistic tile with icon, hint and trend badge             |
| `SegmentedControl`              | Pill group of `aria-pressed` filter buttons                        |
| `EmptyState`                    | Illustration + title + description + action                        |
| `MilestoneCard`                 | Next streak milestone with progress and reward badge               |

### Overlays & notices (`src/components/ui/`)

| Component          | Purpose                                                              |
| ------------------ | -------------------------------------------------------------------- |
| `Modal`            | Centred dialog (≥768px) via portal, with focus trap and exit motion  |
| `BottomSheet`      | Bottom-docked sheet (<768px) via portal, with handle and exit motion  |
| `ResponsiveDialog` | Chooses `BottomSheet` or `Modal` automatically from viewport width    |
| `FeatureNotice`    | Honest “Coming in Phase 1” placeholder dialog                         |

### Domain cards

| Component    | File                              | Purpose                                         |
| ------------ | --------------------------------- | ----------------------------------------------- |
| `HabitCard`  | `src/components/habits/HabitCard.tsx`  | Habit preview with icon tile, meta, streak, check toggle |
| `TaskCard`   | `src/components/habits/TaskCard.tsx`   | Focus task row with estimate, tag and check toggle |
| `RewardCard` | `src/components/rewards/RewardCard.tsx`| Unlocked or in-progress reward with progress    |

### Companion (`src/components/companion/`)

| Component         | Purpose                                                              |
| ----------------- | -------------------------------------------------------------------- |
| `Companion`       | Momo — the local SVG mascot with four moods and four sizes           |
| `CompanionBubble` | Speech bubble with expandable detail, optional dismiss and footer    |
| `CompanionMoment` | Inline mascot + dismissible bubble, with reopen affordance           |
| `CompanionPanel`  | Desktop right-hand panel with prompt chips and thinking/response flow |
| `moods.ts`        | `COMPANION_MOODS`, labels (`Calm`, `Cheerful`, `Pondering`, `Celebrating`) and descriptions |

### Theme (`src/components/theme/`)

| Component         | Purpose                                                              |
| ----------------- | -------------------------------------------------------------------- |
| `ThemeSelector`   | Full radio-card selector: Auto + four themes with live status line   |
| `ThemeQuickSwitch`| Five-option icon radio strip for the desktop sidebar                 |
| `ThemeGlyph`      | Icon for a mode (`Clock3` for Auto, sun/moon glyphs per theme)       |
| `ThemeDialog`     | “Atmosphere” `ResponsiveDialog` wrapping `ThemeSelector`             |

### Navigation & brand (`src/components/navigation/`, `src/components/brand/`)

| Component     | Purpose                                                              |
| ------------- | -------------------------------------------------------------------- |
| `Sidebar`     | Desktop ≥1200px: logo, primary nav, theme quick-switch, profile link |
| `TabletRail`  | Tablet 768–1199px: compact icon rail with theme button and avatar    |
| `FloatingDock`| Mobile <768px: fixed five-icon pill dock with animated indicator     |
| `MobileTopBar`| Mobile <768px: brand row with atmosphere button and avatar link      |
| `Logo`, `LogoMark` | Brand link (mark + wordmark) and standalone mark                |

### Hooks & providers

| Export                          | File                              | Purpose                                                |
| ------------------------------- | --------------------------------- | ------------------------------------------------------ |
| `ThemeProvider`, `useTheme`     | `src/theme/`                      | Mode state, persistence, schedule, cross-tab sync      |
| `PreviewDataProvider`, `usePreviewData` | `src/state/`              | Session-only sample habits/tasks and toggle actions    |
| `usePresence(open, duration)`   | `src/hooks/usePresence.ts`        | Mount/unmount presence for enter/exit animations       |
| `useDialogA11y({ active, onClose, panelRef })` | `src/hooks/useDialogA11y.ts` | Focus trap, initial focus, scroll lock, Escape, focus restore |
| `useMediaQuery(query)`          | `src/hooks/useMediaQuery.ts`      | Live `matchMedia` boolean                              |
| `useNow(intervalMs)`            | `src/hooks/useNow.ts`             | Clock value refreshed on an interval                   |

---

## 2. UI primitives

### Button & ButtonLink

Source: `src/components/ui/Button.tsx`

```tsx
import { Button, ButtonLink } from '../components/ui/Button'
import { Plus } from 'lucide-react'

<Button variant="primary" iconLeft={<Plus size={16} />} onClick={() => setSheetOpen(true)}>
  New habit
</Button>

<ButtonLink to="/growth" variant="soft" iconRight={<ChevronRight size={16} />}>
  View growth
</ButtonLink>
```

| Prop        | Type                                       | Default     | Notes                                          |
| ----------- | ------------------------------------------ | ----------- | ---------------------------------------------- |
| `variant`   | `'primary' \| 'secondary' \| 'soft' \| 'ghost'` | `'primary'` | Filled / outlined / soft-tinted / text-only |
| `size`      | `'sm' \| 'md' \| 'lg'`                     | `'md'`      | 34px / 42px / 48px tall                        |
| `fullWidth` | `boolean`                                  | `false`     | Stretches to container width                   |
| `iconLeft` / `iconRight` | `ReactNode`                    | —           | Wrapped in `aria-hidden` spans                 |
| `children`  | `ReactNode` (required)                     | —           | Visible label                                  |

`Button` forwards native button attributes (`type` defaults to `"button"`, supports `disabled`,
`aria-*`, etc.). `ButtonLink` forwards `LinkProps` from React Router (`to`, `replace`, …) and
renders the same visual classes on a router `<Link>`.

States: `:hover` lifts/brightens slightly (pointer devices only), `:active` scales to 0.97, focus
shows the global 2px `--color-focus` ring, disabled uses `--color-disabled-*` tokens.

---

### IconButton

Source: `src/components/ui/IconButton.tsx`

```tsx
import { IconButton } from '../components/ui/IconButton'
import { Bell } from 'lucide-react'

<IconButton label="Change atmosphere" icon={<Bell size={18} />} variant="surface" size="md" onClick={open} />
```

| Prop      | Type                                          | Default    | Notes                                    |
| --------- | --------------------------------------------- | ---------- | ---------------------------------------- |
| `label`   | `string` (required)                           | —          | Becomes `aria-label` / tooltip via `title` |
| `icon`    | `ReactNode` (required)                        | —          | Rendered inside an `aria-hidden` span    |
| `variant` | `'ghost' \| 'surface' \| 'soft' \| 'primary'` | `'ghost'`  |                                          |
| `size`    | `'sm' \| 'md' \| 'lg'`                        | `'md'`     | 32px / 40px / 44px square                |

Other native button attributes pass through. `:active` scales to 0.92.

---

### Card

Source: `src/components/ui/Card.tsx`

```tsx
import { Card } from '../components/ui/Card'

<Card variant="primary" radius="lg" padding="lg" className="home-overview">
  …
</Card>
```

| Prop          | Type                                                   | Default     | Notes                                             |
| ------------- | ------------------------------------------------------ | ----------- | ------------------------------------------------- |
| `variant`     | `'default' \| 'sunken' \| 'primary' \| 'accent' \| 'plain'` | `'default'` | Surface, sunken well, primary fill, accent tint, or borderless |
| `padding`     | `'none' \| 'sm' \| 'md' \| 'lg'`                       | `'md'`      | Token-based inner padding                          |
| `radius`      | `'md' \| 'lg'`                                         | `'md'`      | 18px card radius (default) or 24px                 |
| `interactive` | `boolean`                                              | `false`     | Adds hover elevation on pointer devices and press feedback |
| `as`          | `'div' \| 'section' \| 'article' \| 'aside' \| 'li'`   | `'div'`     | Semantic element                                  |

Accepts standard HTML attributes (`aria-labelledby`, `id`, …) for the chosen element.

---

### SectionHeader

Source: `src/components/ui/SectionHeader.tsx`

```tsx
<SectionHeader
  id="profile-settings-title"
  eyebrow="Settings"
  title="Preferences"
  description="Most preferences arrive in Phase 1."
  action={<Button size="sm" variant="soft">View all</Button>}
/>
```

| Prop          | Type              | Default | Notes                                        |
| ------------- | ----------------- | ------- | -------------------------------------------- |
| `title`       | `ReactNode`       | —       | Heading text; id is derived/applied for `aria-labelledby` |
| `description` | `ReactNode`       | —       | Supporting paragraph                          |
| `action`      | `ReactNode`       | —       | Right-aligned action (button/link)            |
| `eyebrow`     | `ReactNode`       | —       | Small uppercase label above the title         |
| `as`          | `'h2' \| 'h3'`    | `'h2'`  | Heading level                                 |
| `id`          | `string`          | —       | Explicit heading id                           |
| `className`   | `string`          | —       |                                               |

---

### ProgressBar

Source: `src/components/ui/ProgressBar.tsx`

```tsx
<ProgressBar
  value={12}
  max={21}
  size="md"
  tone="accent"
  label="Streak progress"
  valueText="12 / 21 days"
/>
```

| Prop        | Type                                       | Default     | Notes                                       |
| ----------- | ------------------------------------------ | ----------- | ------------------------------------------- |
| `value`     | `number`                                   | —           | Clamped to `0…max`                           |
| `max`       | `number`                                   | `100`       |                                              |
| `size`      | `'sm' \| 'md' \| 'lg'`                     | `'md'`      | 5px / 8px / 10px track                       |
| `tone`      | `'accent' \| 'success' \| 'warning' \| 'primary'` | `'accent'` | Fill colour                                  |
| `label`     | `ReactNode`                                | —           | Visible label above the track; also names the progressbar |
| `valueText` | `ReactNode`                                | percent     | Visible value text on the right              |
| `hideValue` | `boolean`                                  | `false`     | Hide the default percentage readout          |
| `className` | `string`                                   | —           |                                              |

Renders `role="progressbar"` with `aria-valuenow/min/max`. The fill transitions width over 520ms
with `--ease-out`; numeric readouts use `.tabular`.

---

### ProgressRing

Source: `src/components/ui/ProgressRing.tsx`

```tsx
<ProgressRing value={3} max={6} size={108} stroke={10} label="3 of 6 habits kept today">
  <span className="home-overview__ring-value tabular">50%</span>
  <span className="home-overview__ring-label tabular">3 of 6</span>
</ProgressRing>
```

| Prop        | Type        | Default     | Notes                                            |
| ----------- | ----------- | ----------- | ------------------------------------------------ |
| `value`     | `number`    | —           | Clamped to `0…max`                               |
| `max`       | `number`    | `100`       |                                                  |
| `size`      | `number`    | `112`       | Pixel diameter                                   |
| `stroke`    | `number`    | `10`        | Ring stroke width                                |
| `label`     | `string`    | `'Progress'`| `aria-label` for the progressbar role            |
| `children`  | `ReactNode` | —           | Centred content (percentage, counts)             |
| `className` | `string`    | —           |                                                  |

SVG circle stroke uses `--color-progress-track` / `--color-progress-fill` and transitions
`stroke-dashoffset` over 700ms.

---

### Badge

Source: `src/components/ui/Badge.tsx`

```tsx
<Badge tone="accent" icon={<Sparkles size={12} />}>Phase 0 · Version 0.1.0</Badge>
<Badge tone="neutral" dot>Draft</Badge>
```

| Prop      | Type                                                                   | Default     | Notes                         |
| --------- | ---------------------------------------------------------------------- | ----------- | ----------------------------- |
| `tone`    | `'neutral' \| 'primary' \| 'accent' \| 'success' \| 'warning' \| 'error' \| 'info'` | `'neutral'` | Semantic soft background + strong text |
| `size`    | `'sm' \| 'md'`                                                         | `'md'`      |                               |
| `icon`    | `ReactNode`                                                            | —           | Decorative icon (aria-hidden) |
| `dot`     | `boolean`                                                              | `false`     | Small leading status dot      |
| `children`| `ReactNode` (required)                                                 | —           | Label                         |

---

### Avatar

Source: `src/components/ui/Avatar.tsx`

```tsx
<Avatar name="Maya Anderson" size="xl" />
```

| Prop   | Type                          | Default | Notes                                        |
| ------ | ----------------------------- | ------- | -------------------------------------------- |
| `name` | `string` (required)           | —       | Up to two initials; also the `aria-label` (`role="img"`) |
| `size` | `'sm' \| 'md' \| 'lg' \| 'xl'`| `'md'`  |                                               |

No images are fetched; the avatar is initials on a theme-tinted circle.

---

### CheckButton

Source: `src/components/ui/CheckButton.tsx`

```tsx
<CheckButton
  checked={habit.completed}
  onChange={() => onToggle(habit.id)}
  label={`Mark ${habit.title} as ${habit.completed ? 'not done' : 'done'}`}
/>
```

| Prop       | Type                | Default | Notes                                      |
| ---------- | ------------------- | ------- | ------------------------------------------ |
| `checked`  | `boolean` (required)| —       | Drives `aria-checked` and the ticked style  |
| `onChange` | `() => void`        | —       | Called on click                            |
| `label`    | `string` (required) | —       | Accessible action name                     |
| `size`     | `'sm' \| 'md'`      | `'md'`  | 28px / 32px visual circle                   |
| `className`| `string`            | —       |                                            |

Renders `<button role="checkbox" aria-checked>`. The invisible `::after` pseudo-element expands
the tap target to roughly 44px. The tick pops in with `--ease-spring` and rotates.

---

### StatCard

Source: `src/components/ui/StatCard.tsx`

```tsx
<StatCard
  label="Consistency"
  value="86%"
  icon={<TrendingUp size={18} />}
  hint="last 30 days"
  trend={{ label: '+9 pts vs previous', tone: 'success' }}
  tone="primary"
/>
```

| Prop     | Type                                  | Default     | Notes                                  |
| -------- | ------------------------------------- | ----------- | -------------------------------------- |
| `label`  | `string` (required)                   | —           | Small caption above the value          |
| `value`  | `ReactNode` (required)                | —           | Main figure (apply `.tabular` content) |
| `icon`   | `ReactNode`                           | —           | Decorative glyph in a tone tile        |
| `hint`   | `ReactNode`                           | —           | Supporting line                        |
| `trend`  | `{ label: string; tone?: BadgeTone }` | —           | Small badge beside/under the value     |
| `tone`   | `'default' \| 'primary' \| 'accent'`  | `'default'` | Tile tint                              |
| `className` | `string`                           | —           |                                        |

---

### SegmentedControl

Source: `src/components/ui/SegmentedControl.tsx`

```tsx
<SegmentedControl
  ariaLabel="Consistency range"
  value={range}
  onChange={(value) => setRange(value as ConsistencyRange)}
  options={[
    { value: 'recent', label: 'Last 7 days' },
    { value: 'previous', label: 'Previous 7 days', ariaLabel: 'Previous 7 days' },
  ]}
/>
```

| Prop        | Type                                  | Default | Notes                                  |
| ----------- | ------------------------------------- | ------- | -------------------------------------- |
| `options`   | `readonly { value; label; ariaLabel? }[]` | —   | Buttons rendered in order              |
| `value`     | `string`                              | —       | Active option value                    |
| `onChange`  | `(value: string) => void`             | —       |                                        |
| `ariaLabel` | `string`                              | —       | Label for the `role="group"` wrapper   |
| `size`      | `'sm' \| 'md'`                        | `'md'`  |                                        |

Buttons use `aria-pressed`; the selected pill gets a raised surface and shadow.

---

### EmptyState

Source: `src/components/ui/EmptyState.tsx`

```tsx
<EmptyState
  illustration={<HomeShelfIllustration />}
  title="No home habits yet"
  description="Home habits are the tiny resets that make your space feel like yours — clearing the desk, watering the plants, making the bed. This shelf is ready when you are."
  action={
    <>
      <Button variant="secondary" size="sm" iconLeft={<Plus size={15} />} onClick={openNotice}>
        Add a home habit
      </Button>
      <Button variant="ghost" size="sm" iconLeft={<ListChecks size={15} />} onClick={showAll}>
        Show all habits
      </Button>
    </>
  }
/>
```

| Prop           | Type        | Default | Notes                                   |
| -------------- | ----------- | ------- | --------------------------------------- |
| `illustration` | `ReactNode` | —       | Local inline SVG or any decorative node |
| `title`        | `string`    | —       | Heading                                 |
| `description`  | `ReactNode` | —       | Supporting copy                         |
| `action`       | `ReactNode` | —       | Optional call-to-action                 |
| `className`    | `string`    | —       |                                         |

---

### MilestoneCard

Source: `src/components/ui/MilestoneCard.tsx`

Renders the next streak milestone from `NEXT_MILESTONE` (`src/data/mock.ts`): an accent trophy
tile, “Next milestone” eyebrow, title (“21-day rhythm”), a `ProgressBar` (`12 / 21 days`), the
description, a reward badge (“Golden Hour”) and the “9 days to go” readout.

| Prop       | Type        | Default | Notes                               |
| ---------- | ----------- | ------- | ----------------------------------- |
| `action`   | `ReactNode` | —       | Optional footer action beneath the content |
| `className`| `string`    | —       |                                     |

Used on Home (sidebar column) and Growth.

---

## 3. Overlays & notices

All three dialog components take the same `DialogProps` shape and render through a React portal
into `document.body`:

```ts
interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'   // 380 / 460 / 560px max width
}
```

Shared behaviour: `role="dialog"`, `aria-modal="true"`, `aria-labelledby` (title) and optional
`aria-describedby`, a close `IconButton`, backdrop click and Escape to close, focus trap with
Tab/Shift+Tab, initial focus inside the panel, body scroll lock, and focus restoration to the
previously focused element on close. Presence is driven by `usePresence` so closing plays a short
exit transition before unmounting (collapsed when reduced motion is on). Both `BottomSheet` and
`Modal` close by clicking the backdrop (`aria-hidden`).

### Modal

Centred dialog with a soft rise/scale entrance (`220ms` presence). Used at ≥768px, including
tablet/desktop theme selection, companion settings and notices.

### BottomSheet

Bottom-docked sheet with rounded top corners, a grab handle and a slide-up transition (`260ms`
presence). Used below 768px for every dialog, so “New habit”, notices, companion settings and the
Atmosphere picker feel native on phones.

### ResponsiveDialog

```tsx
<ResponsiveDialog
  open={open}
  onClose={() => setOpen(false)}
  title="Companion settings"
  description="Pick a mood to preview it live."
  size="md"
  footer={<Button variant="primary" onClick={() => setOpen(false)}>Done</Button>}
>
  …
</ResponsiveDialog>
```

Picks `BottomSheet` when `useMediaQuery('(max-width: 767px)')` is true, otherwise `Modal`. All
Phase 0 dialogs use it, which is why the same trigger opens a sheet on phones and a modal on
tablets/desktops.

### FeatureNotice

Source: `src/components/ui/FeatureNotice.tsx`

The honest placeholder for controls that belong to a later phase.

```tsx
<FeatureNotice
  open={noticeOpen}
  onClose={() => setNoticeOpen(false)}
  title="Notifications & reminders"
  description="Reminders aren’t part of Phase 0. When they arrive, they’ll follow your local time…"
  details={['One quiet nudge per habit, at the time you pick', '…']}
  badge="Coming in Phase 1"   // default; About passes "Phase 0 · Version 0.1.0"
/>
```

| Prop          | Type                | Default               | Notes                                  |
| ------------- | ------------------- | --------------------- | -------------------------------------- |
| `open`        | `boolean`           | —                     |                                        |
| `onClose`     | `() => void`        | —                     |                                        |
| `title`       | `string`            | —                     |                                        |
| `description` | `string`            | —                     |                                        |
| `details`     | `readonly string[]` | —                     | Optional bullet list of what is coming |
| `badge`       | `string`            | `'Coming in Phase 1'` |                                        |

Renders inside a small `ResponsiveDialog` with a `Sparkles` badge, the optional list, a standard
footnote stating nothing is saved or sent, and a single “Got it” primary button in the footer.

---

## 4. Domain cards

Data shapes live in `src/data/mock.ts` and state comes from `usePreviewData()`.

### HabitCard

Source: `src/components/habits/HabitCard.tsx`

```tsx
<HabitCard habit={habit} onToggle={toggleHabit} />
```

| Prop       | Type                    | Notes                                               |
| ---------- | ----------------------- | --------------------------------------------------- |
| `habit`    | `Habit` (required)      | `id, title, description, category, timeOfDay, duration, streak, completed, icon, tone` |
| `onToggle` | `(id: string) => void`  | Called from the `CheckButton`                       |
| `className`| `string`                |                                                     |

Shows a tone-tinted icon tile, title, description, a meta line (“Morning · 2 min”) and streak
count when above zero. Completed cards quiet down visually; the check button animates the tick.
Used on Home (first four habits) and Habits (filtered list). Layout adapts via container queries.

### TaskCard

Source: `src/components/habits/TaskCard.tsx`

| Prop       | Type                      | Notes                                            |
| ---------- | ------------------------- | ------------------------------------------------ |
| `task`     | `FocusTask` (required)    | `id, title, estimate, tag, completed`            |
| `onToggle` | `(id: string) => void`    |                                                  |
| `className`| `string`                  |                                                  |

Used for the Home “Up next” focus tasks.

### RewardCard

Source: `src/components/rewards/RewardCard.tsx`

| Prop       | Type                    | Notes                                            |
| ---------- | ----------------------- | ------------------------------------------------ |
| `reward`   | `Reward` (required)     | `id, title, description, requirement, unlocked, unlockedOn?, progress?, remainingLabel?, icon, tone` |
| `className`| `string`                |                                                  |

Unlocked rewards show a green “Unlocked” badge, their requirement and an “Unlocked 12 Dec”-style
date. Locked rewards show a lock badge on the icon tile, a progress bar (`current / target`) with
the remaining label (e.g. “2 days to go”), and the requirement. Reward cards are display-only in
Phase 0 (no claim or redeem action yet).

---

## 5. Companion

Everything is local SVG + CSS. Colours come from `--companion-*` tokens in `tokens.css`; motion
and expression states live in `companion.css`.

### Moods (`src/components/companion/moods.ts`)

```ts
COMPANION_MOODS = ['idle', 'happy', 'thinking', 'celebrating'] as const
COMPANION_MOOD_LABELS = { idle: 'Calm', happy: 'Cheerful', thinking: 'Pondering', celebrating: 'Celebrating' }
```

Each mood changes eyes, eyebrows, mouth, blush, sparkles/confetti and a looping body animation
(float idle, bounce, thinking sway + cloud dots, celebrating sparkles). All loops stop under
reduced motion and with `animated={false}`.

### Companion

Source: `src/components/companion/Companion.tsx`

```tsx
<Companion mood="celebrating" size="xl" />
<Companion mood="happy" size="lg" alt="Momo looking cheerful" />
```

| Prop       | Type                                          | Default  | Notes                                        |
| ---------- | --------------------------------------------- | -------- | -------------------------------------------- |
| `mood`     | `'idle' \| 'happy' \| 'thinking' \| 'celebrating'` | `'idle'` |                                          |
| `size`     | `'sm' \| 'md' \| 'lg' \| 'xl'`                | `'md'`   | Scales the 176×160 SVG via CSS               |
| `alt`      | `string`                                      | —        | When set, `role="img"` + `aria-label`; omitted = `aria-hidden` |
| `animated` | `boolean`                                     | `true`   | `false` freezes idle motion (`data-animated="false"`) |
| `className`| `string`                                      | —        |                                              |
| `style`    | `CSSProperties`                               | —        |                                              |

Sets `data-mood` and `data-mood-label` on the root for styling and inspection.

**Replacing the artwork:** keep the `mood`/`size`/`alt`/`animated` contract, swap the SVG shapes
or point the component at new assets, and keep colour via the `--companion-*` tokens. Consumers
(`CompanionMoment`, `CompanionPanel`, Profile) do not need to change.

### CompanionBubble

Source: `src/components/companion/CompanionBubble.tsx`

```tsx
<CompanionBubble
  message="Start smaller than feels impressive."
  detail="Pair a new habit with something you already do."
  expandLabel="Tell me more"
  collapseLabel="Show less"
  onDismiss={dismiss}
  dismissLabel="Dismiss message from Momo"
/>
```

| Prop             | Type                  | Default             | Notes                                         |
| ---------------- | --------------------- | ------------------- | --------------------------------------------- |
| `message`        | `ReactNode` (required)| —                   | Always-visible line                           |
| `detail`         | `ReactNode`           | —                   | Extra content revealed by the expand toggle   |
| `expandLabel`    | `string`              | `'Tell me more'`    | Button label when collapsed                   |
| `collapseLabel`  | `string`              | `'Show less'`       | Button label when expanded                    |
| `defaultExpanded`| `boolean`             | `false`             |                                               |
| `onDismiss`      | `() => void`          | —                   | Shows a small close button when provided      |
| `dismissLabel`   | `string`              | `'Dismiss message'` | Accessible name for the close button          |
| `tail`           | `'left' \| 'none'`    | `'left'`            | Speech-bubble notch side                      |
| `live`           | `boolean`             | `false`             | Adds `aria-live="polite"` to the message      |
| `footer`         | `ReactNode`           | —                   | Optional extra content under the detail       |
| `className`      | `string`              | —                   |                                               |

The expand button uses `aria-expanded` / `aria-controls`; collapsed detail is hidden from the
accessibility tree.

### CompanionMoment

Source: `src/components/companion/CompanionMoment.tsx`

A contextual inline companion: Momo sits beside (or above) a dismissible, expandable bubble.
Dismissing swaps the bubble for a small “Show Momo’s tip” reopen chip and switches Momo to
`idle`; the dismissal is local to the mounted moment (resets on reload).

```tsx
<CompanionMoment
  mood="happy"
  message="I saved you a gentle start, Maya — two minutes of stretching counts."
  detail="You’re three habits in already…"
  expandLabel="Tell me more"
  collapseLabel="Show less"
  companionSize="md"
  layout="row"
  dismissLabel="Dismiss message from Momo"
  reopenLabel="Show Momo’s tip"
/>
```

| Prop            | Type                                  | Default                    | Notes                             |
| --------------- | ------------------------------------- | -------------------------- | --------------------------------- |
| `mood`          | `CompanionMood`                       | `'happy'`                  |                                   |
| `message`       | `string` (required)                   | —                          |                                   |
| `detail`        | `string`                              | —                          |                                   |
| `expandLabel`   | `string`                              | `'Tell me more'` (bubble)  |                                   |
| `collapseLabel` | `string`                              | `'Show less'` (bubble)     |                                   |
| `companionSize` | `CompanionSize`                       | `'md'`                     |                                   |
| `layout`        | `'row' \| 'stacked'`                  | `'row'`                    | `stacked` centres mascot above bubble |
| `bubbleFooter`  | `ReactNode`                           | —                          | Passed to the bubble as `footer`  |
| `dismissLabel`  | `string`                              | `'Dismiss message from Momo'` |                                |
| `reopenLabel`   | `string`                              | `'Show Momo’s tip'`        |                                   |
| `className`     | `string`                              | —                          |                                   |

Uses `usePresence` for the bubble’s enter/exit. Inline moments appear on Home, Habits, Growth
and Rewards; at ≥1200px the Home and Growth inline moments are hidden via CSS because the desktop
`CompanionPanel` presents the same context in the right rail.

### CompanionPanel

Source: `src/components/companion/CompanionPanel.tsx`

Desktop right-rail panel (rendered only at ≥1200px and only on routes whose
`getCompanionPanel(pathname)` returns a config — Home and Growth).

```tsx
<CompanionPanel config={HOME_PANEL} />
```

```ts
export interface CompanionPrompt {
  id: string
  label: string
  message: string
  detail: string
  mood: CompanionMood
}

export interface CompanionPanelConfig {
  mood: CompanionMood
  message: string
  detail: string
  context: string            // e.g. "Today's check-in"
  prompts?: readonly CompanionPrompt[]
}
```

Behaviour:

- Header shows “Your companion / Momo” and a live mood badge (Calm / Cheerful / Pondering /
  Celebrating) reflecting the current display state.
- Stage shows Momo at `xl` over a soft orb with floating dots.
- Clicking a prompt chip disables the chips, switches Momo to `thinking`, shows “Let me think
  about that for a moment…” for 650ms, then reveals the locally written `message`/`detail` in the
  prompt’s `mood` (announced politely via `live` on `CompanionBubble`). Chips re-enable; the active
  chip gets `aria-pressed`.
- The bubble can be dismissed and reopened (“Show Momo’s message”); dismissal resets when the
  route (and therefore config) changes.
- A footnote states: “Preview prompts use locally written responses. Real AI arrives in a later
  phase.”

Configs live in `src/data/companion.ts` (`HOME_PANEL`, `GROWTH_PANEL`, `getCompanionPanel`;
`HOME_MOMENT`, `HABITS_MOMENT`, `GROWTH_MOMENT`, `REWARDS_MOMENT` for inline moments).

---

## 6. Theme components

### ThemeSelector

Source: `src/components/theme/ThemeSelector.tsx`

A `<fieldset>` with a visually hidden legend (“Appearance theme”) containing five real radio
inputs:

1. **Auto** — four-dot swatch, badge “Following local time”, meta line “Changes at 05:00, 12:00,
   17:00 and 20:00 · Now: …”.
2. **Morning / Afternoon / Evening / Night** cards — two-tone swatch, title, hour range and
   description.

A polite live status line underneath reports either “Auto is on — showing … for your local time…”
or “Manual override is on — … will stay active until you choose Auto.”

No props besides `className`. Used in Profile inside a `Card`, and inside `ThemeDialog`.

### ThemeQuickSwitch

Compact five-option icon radio (Auto + four themes) designed for the 240px sidebar. It is a
`<fieldset>` with a screen-reader-only `<legend>` (“Atmosphere”): each option is a `<label>`
wrapping a visually hidden native radio input, a `ThemeGlyph` icon, a screen-reader label and a
`title` tooltip. The checked option gets a raised surface (`data-active="true"`); the group name
is generated per instance with `useId()`. Props: `className?`.

### ThemeGlyph

`<ThemeGlyph mode="night" size={18} />` — renders `Clock3` for `auto`, `Sunrise` for Morning,
`Sun` for Afternoon, `Sunset` for Evening and `MoonStar` for Night. Props: `mode: ThemeMode`,
`size?: number`.

### ThemeDialog

```tsx
<ThemeDialog open={themeDialogOpen} onClose={() => setThemeDialogOpen(false)} />
```

A `ResponsiveDialog` (title “Atmosphere”) containing the full `ThemeSelector`, opened from the
mobile top bar’s palette button and the tablet rail’s theme button. Props: `open`, `onClose`.

---

## 7. Navigation & brand

Routes and labels come from `src/config/navigation.ts`:

```ts
NAV_ITEMS = [
  { to: '/home', label: 'Home', icon: Home },
  { to: '/habits', label: 'Habits', icon: ListChecks },
  { to: '/growth', label: 'Growth', icon: TrendingUp },
  { to: '/rewards', label: 'Rewards', icon: Gift },
  { to: '/profile', label: 'Profile', icon: UserRound },
]
APP_TAGLINE = 'Become someone you’re proud of.'
```

| Component       | Props                     | Rendered at | Notes                                                                 |
| --------------- | ------------------------- | ----------- | --------------------------------------------------------------------- |
| `Sidebar`       | —                         | ≥1200px     | Brand link + tagline, nav with active pill + dot, “Atmosphere” `ThemeQuickSwitch`, profile link (“Maya Anderson · Level 3 · Growing roots”), preview note |
| `TabletRail`    | `{ onOpenTheme: () => void }` | 768–1199px | Logo mark only, icon nav links (54px tall, visible 10px labels), theme button, avatar link to Profile |
| `FloatingDock`  | —                         | <768px      | Fixed pill dock: 5 destinations, animated indicator pill, 54px items, safe-area bottom padding, frosted surface |
| `MobileTopBar`  | `{ onOpenTheme: () => void }` | <768px  | Brand link, atmosphere `IconButton` (showing the current theme glyph), avatar link to Profile |
| `Logo`          | `{ compact?: boolean; className?: string }` | — | `Link` to `/home`; `compact` renders mark only                         |
| `LogoMark`      | `{ className?: string }`  | —           | Inline SVG check-mark with a sprouting leaf                           |

Visibility is controlled in CSS (`navigation.css`, `app-shell.css`), so only one navigation
pattern is displayed and focusable at any viewport (non-displayed ones are `display: none`).
Active links use React Router’s `isActive` state and `aria-current="page"`.

---

## 8. Hooks & providers

### ThemeProvider / useTheme

`src/theme/ThemeProvider.tsx`, `src/theme/ThemeContext.ts`

```ts
const { mode, resolved, autoTheme, setMode } = useTheme()
```

- `mode` — stored preference (`'auto'` or a theme id)
- `resolved` — effective theme id currently applied to `<html data-theme>`
- `autoTheme` — what auto mode would pick right now
- `setMode(mode)` — update + persist + refresh the clock; `'auto'` restores the schedule

See [`themes.md`](themes.md) for the engine internals.

### PreviewDataProvider / usePreviewData

`src/state/PreviewDataProvider.tsx`, `src/state/preview-data.ts`

```ts
const {
  habits, tasks,
  completedHabits, totalHabits,
  completedTasks, totalTasks,
  toggleHabit, toggleTask,
} = usePreviewData()
```

Session-only state initialised from `INITIAL_HABITS` (6 habits, 3 completed) and `INITIAL_TASKS`
(3 tasks, 1 completed). Shared so ticking a habit on Home is reflected on Habits and vice versa
within the tab; resets on refresh. Not persisted.

### usePresence

`src/hooks/usePresence.ts`

```ts
const { mounted, state } = usePresence(open, 220) // state: 'open' | 'closed'
```

Drives enter/exit animations without a render-phase state update. On open it mounts immediately
and flips to `open` after two animation frames; on close it waits `duration` (0 when the user
prefers reduced motion) before unmounting. Used by `Modal`, `BottomSheet`, `CompanionMoment` and
`CompanionPanel`.

### useDialogA11y

`src/hooks/useDialogA11y.ts`

`useDialogA11y({ active, onClose, panelRef })` handles initial focus inside the panel (a
`[data-autofocus]` element if present, otherwise the panel itself), Tab / Shift+Tab trapping,
Escape to close, body scroll locking with scrollbar-width compensation, and restoring focus to the
element that opened the dialog.

### useMediaQuery / useNow

- `useMediaQuery(query)` — subscribes to `window.matchMedia(query)` and returns the current match;
  used by `ResponsiveDialog` for the 767px sheet/modal split.
- `useNow(intervalMs = 60_000)` — returns a `Date` refreshed on an interval, for time-aware copy
  that is not driven by the theme clock.

---

## 9. Adding a component

1. Place it in the matching `src/components/<group>/` folder with a typed props interface; export
   it as a named export.
2. Style it in that group’s CSS file (`ui.css` for primitives, etc.) using only semantic tokens
   (`--color-*`, `--space-*`, `--radius-*`, `--duration-*`, `--text-*`). If a new token is truly
   needed, add it to `tokens.css` or all four theme blocks in `themes.css` first.
3. Default to accessible markup: semantic element, `aria-label` for icon-only controls,
   `aria-pressed`/`aria-checked` for toggles, keyboard reachability, visible `:focus-visible`
   styling, `aria-hidden` on decorative SVGs/icons.
4. Keep motion between 150–320ms and enter it under pointer-only hover rules when it is a hover
   effect; verify reduced motion still works (global rules handle most cases).
5. If it is a dialog, reuse `ResponsiveDialog` + `useDialogA11y`/`usePresence` rather than
   building new focus-trap behaviour.
6. If it opens from a not-yet-built feature, use `FeatureNotice` copy rather than leaving a dead
   control.
7. Update this document and verify with `npm run lint` and `npm run build`.
