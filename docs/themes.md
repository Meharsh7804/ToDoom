# ToDoom Themes

ToDoom changes atmosphere with the user’s local clock. There are four themes, all built from the
same semantic token contract, so components never need to know which theme is active.

- **Source of truth:** `src/styles/themes.css` (colour tokens) and `src/theme/theme.ts` (schedule,
  metadata, storage key).
- **Pre-paint boot:** inline script in `index.html` (mirrors `theme.ts`).
- **Runtime engine:** `src/theme/ThemeProvider.tsx`.

---

## 1. The automatic schedule

All boundaries use the browser’s local time (24-hour clock).

| Theme     | Local time      | Character                         | `<meta name="theme-color">` |
| --------- | --------------- | --------------------------------- | --------------------------- |
| Morning   | 05:00 – 11:59   | Warm, optimistic, energetic       | `#FFF9E9`                   |
| Afternoon | 12:00 – 16:59   | Clean, focused, refreshing        | `#F7F8F5`                   |
| Evening   | 17:00 – 19:59   | Dreamy, peaceful, reflective      | `#F6F0FC`                   |
| Night     | 20:00 – 04:59   | Calm, intimate, low-distraction   | `#191B2B`                   |

Boundaries: **05:00, 12:00, 17:00, 20:00**. `color-scheme` is `light` for Morning, Afternoon and
Evening, and `dark` for Night (so form controls and scrollbars match).

### Modes

`ThemeMode = 'auto' | 'morning' | 'afternoon' | 'evening' | 'night'`

- **Auto** (default) follows the schedule.
- Selecting a specific theme sets a **manual override** that persists in `localStorage` under
  **`todoom.theme-mode`** and stays active across time boundaries until **Auto** is chosen again.
  Returning to Auto immediately resolves to the current time-of-day theme.
- Any missing, unknown or corrupt stored value falls back to `auto`.
- Changing mode applies `<html data-theme="…" data-theme-mode="…">` and updates
  `<meta name="theme-color">`; it never reloads the page.

### Greeting schedule (separate from theme boundaries)

`getGreeting()` in `theme.ts` drives the Home greeting copy:

| Local time    | Greeting                         |
| ------------- | -------------------------------- |
| 05:00 – 11:59 | Good morning                     |
| 12:00 – 16:59 | Good afternoon                   |
| 17:00 – 21:59 | Good evening                     |
| 22:00 – 04:59 | Hello, night owl                 |

Home personalises the last one to **“Still glowing, Maya?”**. Because the greeting and theme use
different boundaries, **20:00–21:59 intentionally shows the Night theme with a “Good evening”
greeting**; the night-owl greeting starts at 22:00. This is covered by tests at 20:00, 21:59,
22:00, 02:30 and 04:59.

---

## 2. Palettes

### 2.1 Brief anchors

| Theme     | Background | Surface   | Primary   | Accent     | Text      |
| --------- | ---------- | --------- | --------- | ---------- | --------- |
| Morning   | `#FFF9E9`  | `#FFF0C7` | `#F6D77C` | `#DDAE49`  | `#46371F` |
| Afternoon | `#F7F8F5`  | `#FFFFFF` | `#DCEBD1` | `#85A96B`  | `#253128` |
| Evening   | `#F6F0FC`  | `#FFFFFF` | `#E4D5F4` | `#A98BCB`  | `#392C4B` |
| Night     | `#191B2B`  | `#25273A` | `#51456F` | `#B7A3E3`  | `#F2EFFA` |

All anchors are used verbatim for their hero roles (`--color-bg`, `--color-primary`,
`--color-accent`, `--color-text`) with one layering nuance: for Morning, the warm cream
`#FFF0C7` anchor sits between the card surface (`--color-surface: #FFFDF7`) and the sunken well
(`--color-surface-sunken: #FFF3D6`), keeping the same family while allowing cards, the page and
inset areas to separate cleanly.

### 2.2 How colour becomes “primary” and “accent”

Each theme supplies both a **soft primary** for filled brand surfaces and a **strong accent** for
text, icons, focus and progress:

| Theme     | `--color-primary` | `--color-primary-foreground` | `--color-accent` | `--color-accent-strong` | `--color-accent-foreground` |
| --------- | ----------------- | ---------------------------- | ---------------- | ----------------------- | --------------------------- |
| Morning   | `#F6D77C`         | `#46371F`                    | `#DDAE49`        | `#8A5C10`               | `#FFFFFF`                   |
| Afternoon | `#DCEBD1`         | `#253128`                    | `#85A96B`        | `#4A7534`               | `#FFFFFF`                   |
| Evening   | `#E4D5F4`         | `#392C4B`                    | `#A98BCB`        | `#6E499D`               | `#FFFFFF`                   |
| Night     | `#51456F`         | `#F7F4FD`                    | `#B7A3E3`        | `#C6B3EF`               | `#1D1630`                   |

Rules of use:

- **Primary** is for filled hero buttons, active dock pills, primary cards, brand badges, the skip
  link and selected states. Its foreground token is always AA on it.
- **Accent** (`--color-accent`) is a mid-tone for decorative fills, chart bars, rings and soft
  highlights. For **text, icons and focus rings on backgrounds, use `--color-accent-strong`** (in
  Night, `--color-accent-strong` is the brighter tint and `--color-accent` is the darker fill).
- **Progress fill** is `--color-progress-fill`: equals `--color-accent-strong` in the three light
  themes and `#C6B3EF` in Night, always drawn over `--color-progress-track`.

### 2.3 Semantic token contract

Every component consumes these tokens from `src/styles/themes.css`:

```css
/* Surfaces & lines */
--color-bg
--color-surface
--color-surface-raised
--color-surface-sunken
--color-surface-hover
--color-sidebar
--color-input
--color-border
--color-border-strong

/* Text */
--color-text
--color-text-muted
--color-text-subtle

/* Primary (filled brand surfaces) */
--color-primary
--color-primary-hover
--color-primary-active
--color-primary-soft
--color-primary-border
--color-primary-foreground

/* Accent (highlights, emphasis text, progress) */
--color-accent
--color-accent-strong
--color-accent-soft
--color-accent-border
--color-accent-foreground

/* Status */
--color-success / -soft / -border
--color-warning / -soft / -border
--color-error   / -soft / -border
--color-info    / -soft / -border

/* Interaction & overlays */
--color-focus
--color-focus-offset
--color-disabled-bg
--color-disabled-text
--color-disabled-border
--color-overlay

/* Components */
--color-dock
--color-dock-border
--color-progress-track
--color-progress-fill
--color-selection-bg
--color-selection-text

/* Elevation (per theme) */
--shadow-xs / --shadow-sm / --shadow-md / --shadow-lg / --shadow-dock
```

### 2.4 Token values at a glance

Full tables, including status colours and shadows, are in `src/styles/themes.css`.

| Token                     | Morning   | Afternoon | Evening   | Night     |
| ------------------------- | --------- | --------- | --------- | --------- |
| `--color-bg`              | `#FFF9E9` | `#F7F8F5` | `#F6F0FC` | `#191B2B` |
| `--color-surface`         | `#FFFDF7` | `#FFFFFF` | `#FFFFFF` | `#25273A` |
| `--color-surface-raised`  | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` | `#2C2F45` |
| `--color-surface-sunken`  | `#FFF3D6` | `#EEF2EA` | `#EFE6F8` | `#1F2133` |
| `--color-sidebar`         | `#FFF4DA` | `#F2F6EE` | `#F1E9FA` | `#1D1F30` |
| `--color-border`          | `#E9DAB9` | `#E2E8DC` | `#E5DAF1` | `#34374F` |
| `--color-border-strong`   | `#D2BD90` | `#C7D1BE` | `#CDBADE` | `#4B4F6C` |
| `--color-text`            | `#46371F` | `#253128` | `#392C4B` | `#F2EFFA` |
| `--color-text-muted`      | `#6B593C` | `#566659` | `#625175` | `#B4B0CB` |
| `--color-text-subtle`     | `#7C6948` | `#5F6E62` | `#736283` | `#9390AD` |
| `--color-primary`         | `#F6D77C` | `#DCEBD1` | `#E4D5F4` | `#51456F` |
| `--color-primary-foreground` | `#46371F` | `#253128` | `#392C4B` | `#F7F4FD` |
| `--color-accent`          | `#DDAE49` | `#85A96B` | `#A98BCB` | `#B7A3E3` |
| `--color-accent-strong`   | `#8A5C10` | `#4A7534` | `#6E499D` | `#C6B3EF` |
| `--color-accent-foreground` | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` | `#1D1630` |
| `--color-focus`           | `#8A5C10` | `#3F6A2F` | `#6E499D` | `#D6C8F5` |
| `--color-progress-track`  | `#F1E3C2` | `#E3EBDB` | `#E7DCF3` | `#33364E` |
| `--color-progress-fill`   | `#8A5C10` | `#4A7534` | `#6E499D` | `#C6B3EF` |
| `color-scheme`            | light     | light     | light     | dark      |

Night is the only dark theme. Its surfaces get progressively lighter with elevation
(`#1F2133` sunken → `#25273A` surface → `#2C2F45` raised), and shadows deepen to near-black.

### 2.5 Companion artwork colours

Momo’s palette lives in `src/styles/tokens.css` as `--companion-*` custom properties (body,
shade, face, blush, leaf, spark, shadow). These are intentionally not theme-swapped: Momo stays
recognisably the same character in every atmosphere, while the shadow adapts in Night. Replacing
Momo’s artwork means changing these tokens and the SVG markup, not the pages.

---

## 3. Theme engine

### 3.1 Pre-paint boot (no flash)

`index.html` contains a small synchronous inline script in `<head>` (after the default
`data-theme="morning" data-theme-mode="auto"` on `<html>`):

1. Reads `localStorage.getItem('todoom.theme-mode')` inside `try/catch` (storage can throw in
   restricted contexts).
2. Accepts only `auto | morning | afternoon | evening | night`; anything else becomes `auto`.
3. Resolves the automatic theme from `new Date().getHours()` using boundaries 5 / 12 / 17 / 20.
4. Sets `document.documentElement.dataset.theme`, `dataset.themeMode` and updates the
   `theme-color` meta tag.

Because this runs before the stylesheet paints, the first frame already has the correct
background, text and surfaces — no flash of the wrong theme. The logic intentionally mirrors
`src/theme/theme.ts`; if you change boundaries or the storage key, update both (and the default
`data-theme` attribute in `index.html` if the fallback should differ).

### 3.2 Runtime provider

`ThemeProvider` (mounted at the root in `App.tsx`) owns the mode and the clock:

- **State:** `mode` initialised from `parseStoredMode(localStorage.getItem('todoom.theme-mode'))`
  and a `now` timestamp. `resolved = resolveTheme(mode, now)`.
- **Applying:** an effect on `[resolved, mode]` sets `data-theme` and `data-theme-mode` on `<html>`
  and updates `<meta name="theme-color">`. The preference is written to `localStorage` inside
  `setMode` (wrapped in `try/catch`, so blocked storage still lets the choice apply for the
  current session).
- **Cross-fade:** when the resolved theme changes at runtime and the user has not requested reduced
  motion, `html.theme-animating` is added for 380ms while colors transition over 320ms.
  `base.css` transitions background, colour, border, fill, stroke, box-shadow and opacity during
  that window; the class is then removed so ordinary interactions keep their faster 150–220ms
  timings. The timer is cleaned up on unmount, and the class is never added on first paint.
- **Clock:** an effect keeps `now` current:
  - a one-shot `setTimeout` to the next boundary via `msUntilNextThemeBoundary(now)` (with a small
    250ms cushion), rescheduled each time it fires;
  - a 60-second interval as a safety net;
  - `visibilitychange` (when visible) and `focus` listeners, so waking a laptop or returning to a
    background tab resolves the right theme immediately.
- **Cross-tab sync:** a `storage` event listener reacts to `todoom.theme-mode` changes in other
  tabs (including `null` when storage is cleared), updating the mode and clock without reloading.
- **Invalid values** in storage are ignored and fall back to `auto`.

`useTheme()` exposes `{ mode, resolved, autoTheme, setMode }` (see `ThemeContext.ts`).
`setMode('auto')` (or choosing Auto in any theme control) restores the automatic schedule from
the next render.

### 3.3 Files

| File                              | Responsibility                                                        |
| --------------------------------- | --------------------------------------------------------------------- |
| `src/theme/theme.ts`              | Constants, types, schedule, validation, greeting, date formatting     |
| `src/theme/ThemeContext.ts`       | Context + `useTheme()` hook                                           |
| `src/theme/ThemeProvider.tsx`     | State, effects, persistence, cross-tab and boundary scheduling        |
| `src/theme/index.ts`              | Public exports                                                        |
| `index.html`                      | Inline anti-FOUC boot script + default attributes/meta                |
| `src/components/theme/ThemeSelector.tsx` | `ThemeSelector` (full cards + Auto), `ThemeQuickSwitch` (sidebar), `ThemeGlyph` |
| `src/components/theme/ThemeDialog.tsx` | “Atmosphere” sheet/modal used by mobile top bar and tablet rail       |

---

## 4. Contrast validation

Every theme was validated against WCAG 2.x contrast thresholds using the computed token values:

- **116 colour pairings** checked across Morning, Afternoon, Evening and Night — **116 passed, 0
  failed**.
- Minimums enforced: **4.5:1** for normal-size text and text on soft/status backgrounds,
  **3:1** for focus rings, large text and non-text indicators, and **7:1** for primary text in
  Night.
- Examples from the validation run:
  - Night text on background `#F2EFFA` / `#191B2B`: **15.01:1**; on surface `#F2EFFA` / `#25273A`:
    **12.94:1**; muted text on surface `#B4B0CB` / `#25273A`: **7.00:1**.
  - Evening focus ring on background `#6E499D` / `#F6F0FC`: **6.06:1**.
  - Morning warning text on warning-soft `#925A06` / `#FAE9C9`: **4.98:1**.
  - Evening error on surface `#A2364E` / `#FFFFFF`: **6.62:1**; info on info-soft
    `#365E9F` / `#E5ECF9`: **5.43:1**.

When you change any token in `themes.css`, re-check its pairings: text against `bg`, `surface`,
`surface-raised`, `surface-sunken`, `sidebar`, `surface-hover`, `primary-soft`, `accent-soft` and
the matching status-soft backgrounds; `*-foreground` against its fill; and `focus` against `bg`
and `surface`.

---

## 5. Tuning or adding a theme

1. Add the theme id to `THEME_IDS`, `THEME_META` and the boundary logic in `src/theme/theme.ts`
   (and `THEME_BOUNDARIES` if the schedule changes).
2. Add a `[data-theme='<id>']` block in `src/styles/themes.css` defining **every** semantic token
   listed in §2.3 (including shadows, focus, disabled, overlay, dock, progress and selection).
3. Mirror any schedule/id/storage changes in the inline boot script in `index.html` and in the
   `backgrounds` map there, plus the default `data-theme` attribute if needed.
4. Add an icon mapping in `ThemeSelector.tsx` (`THEME_ICONS`) and a swatch rule in
   `theme-selector.css` (`[data-swatch='<id>']`).
5. Validate contrast for all token pairings, check both light and dark `color-scheme`, and test in
   a browser with reduced motion on and off.

For most palette refinements you only need step 2 (plus step 5).
