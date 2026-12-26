# RemindMe – Current Development Status

**Last updated:** 2026-12-26  
**Latest commit:** `f7ea631` (`main`)  
**Current stage:** Phases 0–6 `DONE`; **Phase 7 – Reliability & platform hardening** implemented and awaiting owner sign-off (`READY FOR REVIEW`), followed by extensive UI/UX, branding, notification, and onboarding polish. **Phase 8 – Optional accounts and backend (Laravel + PostgreSQL)** is next after Phase 7 sign-off.

This file is a fast-resume handoff for coding agents and the product owner so a new session can pick up immediately without re-reading every document in `docs/`. Always check `docs/07_AI_AGENT_GUIDE.md` for workflow rules and the relevant `docs/` file before planning a new phase.

---

## 1. Non-Negotiable Rules & Owner Decisions

- **JavaScript only (D-02):** Do **not** introduce TypeScript (`.ts`/`.tsx`). Override `mobile/AGENTS.md`'s TS examples with `.js`.
- **Platforms (D-01):** Android and iOS only (no web support; `expo-sqlite` exclusive transactions and native pickers/notifications are mobile-only).
- **Local-first (D-03, D-10):** Core reminders and local notifications must work completely offline without a backend or account. Backend (Laravel + PostgreSQL) is deferred to Phases 8–9.
- **Route directory:** `mobile/src/app/` (Expo Router, matching `mobile/AGENTS.md`).
- **Workflow (mandatory):** For every new phase, **inspect -> write focused plan -> wait for owner approval -> implement approved scope only -> run tests -> report and stop**. Do not mark a phase `DONE` until the owner approves it.
- **Core product semantics:**
  - **Acknowledgment ≠ Completion (D-05):** Acknowledging records `acknowledged_at_utc` and never marks a reminder or occurrence complete.
  - **Notification presentation & privacy:** Supports Private, Compact, and Detailed notification styles (`Detailed` is currently default per `8bb42ac`; user can switch to Private lock-screen previews anytime in Notifications & privacy).
  - **Notification adapter isolation:** Keep all `expo-notifications` calls inside `mobile/src/services/notifications/expoNotificationAdapter.js` and Notifee Android full-screen alarm calls inside `mobile/src/services/notifications/androidAlarmAdapter.js`.
  - **Honest delivery claims:** Never claim OS guarantees exact notification delivery or log `delivered` without platform proof.

---

## 2. Phase Progress & Recent Milestones

| Phase | Status | Commit / Notes |
|---|---|---|
| Baseline | Committed | `3f37bb8` – initial docs + blank Expo SDK 58 scaffold |
| 0 – Planning | `DONE` | Approved `mobile/src/app/` layout & JS-only approach |
| 1 – Foundation | `DONE` | `790abf0` – Expo Router, theme, `expo-sqlite` + transactional migrator, `expo-crypto` UUIDs, Jest |
| 2 – Reminder CRUD | `DONE` | `fd19c4a` – Migration 002 (`categories` + 7 defaults, `reminders`), validation, CRUD screens, `@react-native-community/datetimepicker` |
| 3 – Basic notifications | `DONE` | `1f17299` – Migration 003 (`reminder_schedules`, `notification_events`), `expo-notifications` adapter, Settings UI, Detail status/retry |
| 4 – Actions & snooze | `DONE` | `0d04503` – Migration 004 (`reminder_occurrences`, `snooze_records`), `REMINDER_ACTIONS` category (`Acknowledge`, `Remind in 15m`, `Complete`), snooze presets & custom |
| 5 – Recurrence | `DONE` | `87beff4` – Migration 005 (`recurrence_rules`, `scheduled_notifications`, `reminder_schedules` repeat columns), fixed & completion-based recurrence, repeat-until, occurrence history, rolling reconciliation (7d / 48-cap) |
| 6 – Tasks & dashboard | `DONE` | `4fb60f3` – Migration 006 (`tasks` + nullable `reminders.task_id`), task CRUD + status transitions, optional 1-to-many task↔reminder linking, Dashboard & Calendar tabs |
| 7 – Reliability | `READY FOR REVIEW` | `77d10b9` – Timezone & permission change detection (`reliability.js`), Notification status & recovery UI (`diagnostics.js` + Settings + System Settings link), Android/iOS real-device test matrix (`docs/08_RELIABILITY_AND_DEVICE_MATRIX.md`) |
| Post-Phase-7 Polish | Committed (`0bce1d2`..`f7ea631`) | UI design system & Light/Dark mode, local profile & personalized Dashboard greeting, EAS Build + EAS Update + OTA banner, bundled custom notification tones with audio preview, optional full-screen alarm mode (`@notifee/react-native`), **10:10 Clock Bell** app icon & native `expo-splash-screen` (light `#785A1B` / dark `#1D1910`), themed in-app `R` `BrandMark`, unified `RepeatAndAlertsModal`, dedicated `Notifications & privacy` screen, compact `Category` filter pill on Reminders, long-press quick actions (Archive/Unarchive/Delete with 25ms vibration haptic), and 15-step interactive multi-screen spotlight tour (`TourProvider` / `TourOverlay`) |
| 8 – Accounts / backend | `NOT STARTED` | Optional Laravel REST API + PostgreSQL |
| 9 – Cloud sync | `NOT STARTED` | Outbox, pull cursor, idempotency, conflicts |
| 10 – Public release | `NOT STARTED` | Store prep, privacy policy, release checklist |

---

## 3. Current Tech Stack (`mobile/`)

- **Runtime:** Expo `~58.1.4`, React `19.3.0`, React Native `0.88.2`
- **Navigation:** `expo-router` `~58.1.1` (entry: `expo-router/entry`, routes in `mobile/src/app/`)
- **Storage:** `expo-sqlite` `~58.0.19` (`remindme.db`, `WAL` + `foreign_keys = ON`, migrations `001`–`006`)
- **Notifications & Alarms:** `expo-notifications` `~58.1.12`, `@notifee/react-native` `^9.1.8` (optional Android full-screen alarm mode + custom config plugin `./plugins/withAndroidAlarmFlags`), `expo-audio` `~58.0.12` (tone previews)
- **Branding, Fonts & Splash:** `expo-splash-screen` (SDK 58 plugin, light `#785A1B` / dark `#1D1910`), `@expo-google-fonts/red-hat-text`, `@expo-google-fonts/radio-canada-big`, `@expo-google-fonts/fira-code`, `@expo/vector-icons`
- **Build & Delivery:** EAS Build (`development`, `preview`, `production` in `mobile/eas.json`), `expo-updates` `~58.0.25` (OTA updates + `UpdateBanner`), see `docs/09_DEVELOPER_AND_BUILD_GUIDE.md`
- **UI / Utilities:** `@react-native-community/datetimepicker` `9.2.1`, `expo-crypto` `~58.0.9`, `expo-constants` `~58.0.16`, `expo-linking` `~58.0.17`
- **Testing:** `jest` `~30.5.2`, `jest-expo` `~58.0.17`, `@react-native/jest-preset` `^0.88.2`
- **Backend:** None yet (planned for Phase 8).

---

## 4. Codebase Map (`mobile/`)

```text
mobile/
├── app.json                                  # App config, splash plugin, adaptive icon, custom sounds
├── eas.json                                  # EAS Build profiles (development, preview, production)
├── plugins/withAndroidAlarmFlags.js          # Android full-screen alarm manifest flags
├── assets/
│   ├── icon.png / splash-icon.png / favicon.png   # 10:10 Clock Bell branding (#785A1B / #F5CC81 / #FFF8F0)
│   ├── android-icon-{foreground,background,monochrome}.png
│   ├── brand-r-mark.png                      # Transparent mask for themed in-app R BrandMark
│   └── sounds/                               # crisp_pulse.wav, gentle_marimba.wav, soft_bell.wav, warm_chime.wav
├── src/
│   ├── app/
│   │   ├── _layout.js                        # DB/font init, SplashScreen handoff, TourProvider + TourOverlay, UpdateBanner, notification routing
│   │   ├── (tabs)/
│   │   │   ├── _layout.js                    # Home, Reminders, Calendar, Tasks, Settings tabs
│   │   │   ├── index.js                      # Dashboard (greeting, KPI cards, Active alerts/Overdue/Today/Upcoming, long-press quick actions, onboarding trigger)
│   │   │   ├── reminders.js                  # Search + compact Category filter pill + Status chips + long-press quick actions
│   │   │   ├── calendar.js                   # Monthly calendar grid & daily items
│   │   │   ├── tasks.js                      # Open & completed tasks list
│   │   │   └── settings.js                   # Profile, Appearance, nav rows (Notifications & privacy, Categories, History), Notification status, Account & sync, App walkthrough replay, About
│   │   ├── categories/index.js               # Manage categories
│   │   ├── notifications/
│   │   │   ├── settings.js                   # Dedicated Notifications & privacy screen (delay, appearance, previews, sound picker, vibration, full-screen alarm)
│   │   │   ├── appearance.js                 # Private / Compact / Detailed notification style selector
│   │   │   └── history.js                    # Notification event history
│   │   ├── profile/index.js                  # Local profile & Device/storage card
│   │   ├── reminders/
│   │   │   ├── new.js
│   │   │   └── [id]/ { index.js, edit.js, alarm.js }
│   │   └── tasks/
│   │       ├── new.js
│   │       └── [id]/ { index.js, edit.js }
│   ├── components/
│   │   ├── ui/ { index.js, AppIcon.js, BrandMark.js }
│   │   ├── ReminderCard.js / ReminderForm.js / ReminderQuickActionsModal.js
│   │   ├── RepeatAndAlertsModal.js           # Unified recurrence + missed-alert follow-ups modal
│   │   ├── SnoozeSheet.js / TaskCard.js / TaskForm.js / UpdateBanner.js
│   │   └── TourOverlay.js / TourTarget.js    # Interactive multi-screen spotlight tour UI
│   ├── database/
│   │   ├── client.js / migrator.js
│   │   └── migrations/ (001–006)
│   ├── domain/
│   │   ├── calendar/ dashboard/ notifications/ onboarding/ recurrence/ reminders/ tasks/
│   ├── features/
│   │   ├── notifications/ (actions, diagnostics, reconciler, reliability, scheduler)
│   │   ├── onboarding/ (TourProvider, walkthroughState)
│   │   ├── profile/ (localProfile)
│   │   ├── reminders/ (useCases)
│   │   └── tasks/ (useCases)
│   ├── repositories/ (appMeta, category, notificationEvent, occurrence, recurrenceRule, reminder, schedule, scheduledNotification, snooze, task)
│   ├── services/notifications/ (expoNotificationAdapter, androidAlarmAdapter, soundPreview)
│   ├── theme/ (index, ThemeProvider, tokens)
│   └── utils/ (datetime, uuid)
└── __tests__/                                # 24 Jest suites, 101 passing tests
```

---

## 5. Local Environment & Commands

- **Node.js path on this Windows machine:** `C:\Program Files\nodejs` (prepend to `$env:PATH` if not in default shell PATH).
- **Run automated tests:**
  ```powershell
  cd mobile
  npm test
  ```
  Current verified result: **24 passed / 24 suites, 101 passed / 101 tests**.
- **Run app locally:**
  ```powershell
  cd mobile
  npx expo start
  ```
- **EAS Build & OTA Update:**
  ```powershell
  # Native build (required for app.json / icon / splash / native plugin changes)
  eas build --platform android --profile preview --message "<summary>"

  # JS-only OTA update
  eas update --branch preview --environment preview --message "<summary>"
  ```
- **Known npm peer-dep quirk:** `expo-router@58.1.1` pulls in `@radix-ui/react-tabs`, which has an optional `react-dom@19.3.1` peer conflict with `react@19.3.0`. Pass `--legacy-peer-deps` when installing packages in `mobile/` (in PowerShell with `npx expo install`, quote the separator: `npx expo install <pkg> "--" --legacy-peer-deps`).
- **Known Expo Go limitations:** Custom bundled tones, Notifee full-screen alarms, and native `expo-splash-screen` require an EAS Development/Preview build (not Expo Go).

---

## 6. How to Resume Next Session

1. Check `git status` and `git log -n 5 --oneline`.
2. Confirm owner sign-off on **Phase 7 – Reliability and platform hardening** and mark Phase 7 `DONE` in `docs/06_ROADMAP_AND_PROGRESS.md`.
3. When ready for **Phase 8 – Optional accounts and backend (Laravel + PostgreSQL)**, inspect `docs/02_SYSTEM_ARCHITECTURE.md`, `docs/03_DATA_MODEL.md`, `docs/05_OFFLINE_AND_CLOUD_SYNC.md`, and `docs/06_ROADMAP_AND_PROGRESS.md`, then write a focused Phase 8 implementation plan for owner approval before coding.
