# ToDoom

**ToDoom** is a production-ready, mobile-first PWA habit tracker and daily self-help web app. It helps you build habits, track streaks, manage daily tasks, focus with a Pomodoro timer, and reflect with a daily journal — with a calm, premium, OLED-friendly UI.

Built with **React + TypeScript + Vite + Tailwind CSS + Firebase (Anonymous Auth + Firestore)**.

## Features

- **Zero-friction onboarding**: opens directly to the app (no sign-up wall). Users are signed in anonymously automatically when Firebase is configured.
- **Account protection (optional, 2-step)**: link Google account from Settings to protect/sync data across devices.
- **Offline-first**: Firestore persistent local cache, account-scoped localStorage recovery snapshots, and PWA service worker. Works without internet; syncs when back online.
- **Local fallback mode**: runs fully without Firebase using browser localStorage (so you can try it instantly).
- **Habit engine**: daily / specific weekdays / X-times-per-week, boolean/count/duration targets, time-of-day blocks, pause (vacation mode), archive, backdating from calendar.
- **Streaks with grace**: current streak, best streak, 30-day completion rate, and configurable grace days per week (so one missed day doesn't wipe motivation).
- **Daily tasks**: priorities, subtasks, pin-to-focus, defer to tomorrow, due time.
- **Analytics**: GitHub-style contribution heatmap (90 days / year), weekly/monthly completion charts, category balance, streak leaderboard.
- **Focus & journal**: Pomodoro/custom timer that can log time directly to a duration habit, plus daily mood/energy/reflection journal.
- **PWA**: installable on Android/desktop, standalone mode, manifest, icons, offline caching.
- **Reminders**: best-effort in-app/browser notifications with quiet hours (works while app is open/installed; Android battery optimization may affect background delivery).

## Tech stack

- React 19 + TypeScript (strict)
- Vite
- Tailwind CSS v4
- Firebase Auth (Anonymous + Google link) + Firestore (persistent local cache)
- Framer Motion (subtle animations)
- Recharts (charts)
- Lucide React (icons)
- Vitest (unit tests)
- vite-plugin-pwa (PWA/service worker)

## Project structure

`	ext
src/
  components/        # UI components (HabitCard, TaskRow, Heatmap, Modal, Layout, etc.)
  context/           # AppContext (state + persistence orchestration)
  lib/               # Firebase init (auth + firestore + offline persistence)
  pages/             # Today, Habits, Analytics, FocusJournal, Settings
  services/          # Pure engines + storage/notification services
    streakEngine.ts
    analyticsEngine.ts
    storageService.ts
    notificationService.ts
  types/             # Strict TypeScript domain types
  utils/             # Date/helpers
  test/              # Vitest setup
public/
  icons/             # PWA icons
firestore.rules      # Firestore security rules (per-user)
.env.example         # Firebase config template
`

## 1) Run locally (no Firebase required)

`ash
npm install
npm run dev
`

Open the local URL shown by Vite. The app will run in **local-only mode** (data saved in browser localStorage).

## 2) Set up Firebase (free) for sync + account protection

### Create a Firebase project
1. Go to https://console.firebase.google.com and create a new project.
2. Add a **Web app** (</>) to the project and copy the Firebase config values.

### Enable Authentication
1. In Firebase Console: **Build → Authentication → Get started**
2. Enable **Anonymous** sign-in provider.
3. Enable **Google** sign-in provider (for "Protect / Sync Your Data").
4. In **Authentication → Settings → Authorized domains**, add:
   - localhost
   - your production domain (Vercel/Firebase Hosting domain)

### Enable Firestore
1. In Firebase Console: **Build → Firestore Database → Create database**
2. Start in **Production mode** (recommended) and choose a region.

### Configure environment variables
1. Copy .env.example to .env:
   `ash
   cp .env.example .env
   `
   (On Windows PowerShell: Copy-Item .env.example .env)
2. Paste your Firebase web config values into .env:

`env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
`

3. Restart the dev server.

## 3) Deploy Firestore security rules

The repo includes irestore.rules which restricts all reads/writes to the signed-in user's own documents:

- users/{userId}/... only accessible when equest.auth.uid == userId

### Option A: Firebase CLI (recommended)
`ash
npm install -g firebase-tools
firebase login
firebase init firestore
# when prompted, choose "Use an existing project" and point rules to firestore.rules
firebase deploy --only firestore:rules
`

### Option B: Paste in Console
Copy the contents of irestore.rules into Firebase Console → Firestore Database → Rules → Publish.

## 4) Build & test

`ash
npm test
npx tsc --noEmit
npm run build
npm run preview
`

## 5) Deploy

### Deploy to Vercel
1. Push this repo to GitHub.
2. Import the project in https://vercel.com.
3. Framework preset: **Vite** (auto-detected).
4. Build command: 
pm run build
5. Output directory: dist
6. Add the same VITE_FIREBASE_* environment variables in Vercel Project Settings.
7. Deploy.
8. Add your Vercel domain to Firebase Auth **Authorized domains**.

### Deploy to Firebase Hosting
`ash
npm install -g firebase-tools
firebase login
firebase init hosting
# Public directory: dist
# Single-page app: Yes
# GitHub deploys: optional
npm run build
firebase deploy --only hosting
`

Make sure your Hosting domain is listed in Firebase Auth **Authorized domains**.

## Data & privacy notes

- Anonymous Auth means no email/phone/password is required to start.
- If a user clears browser data before linking Google or exporting a backup, anonymous local-only data may be lost (this is why the Settings page includes "Protect / Sync Your Data").
- JSON export/import includes habits, logs, tasks, focus sessions, journal entries, and settings.
- CSV export is a flat export (habit logs + tasks) for spreadsheet use.

## Notifications note (Android)

Browser/PWA reminders are best-effort. They work when the app is open and can be more reliable when installed as a PWA with notifications allowed, but Android battery optimization may delay or suppress background notifications. ToDoom shows this clearly in Settings.

## License

MIT (you can change this for your project).
