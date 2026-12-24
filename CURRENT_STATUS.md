# RemindMe – Current Development Status

**Last updated:** 2026-12-24  
**Current stage:** Phase 7 implemented (ready for owner review & commit); **Phase 8 – Optional accounts and backend (Laravel + PostgreSQL)** is next after Phase 7 sign-off.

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
  - **Private lock-screen previews by default (D-07):** Generic `"RemindMe"` / `"You have a reminder."` unless the user explicitly enables details in Settings.
  - **Notification adapter isolation:** Keep all `expo-notifications` calls inside `mobile/src/services/notifications/expoNotificationAdapter.js`.
  - **Honest delivery claims:** Never claim OS guarantees exact notification delivery or log `delivered` without platform proof.

---

## 2. Phase Progress & Git History

| Phase | Status | Commit / Notes |
|---|---|---|
| Baseline | Committed | `3f37bb8` – initial docs + blank Expo SDK 58 scaffold |
| 0 – Planning | `DONE` | Approved `mobile/src/app/` layout & JS-only approach |
| 1 – Foundation | `DONE` | `790abf0` – Expo Router, theme, `expo-sqlite` + transactional migrator, `expo-crypto` UUIDs, Jest |
| 2 – Reminder CRUD | `DONE` | `fd19c4a` – Migration 002 (`categories` + 7 defaults, `reminders`), validation, CRUD screens, `@react-native-community/datetimepicker` |
| 3 – Basic notifications | `DONE` | `1f17299` – Migration 003 (`reminder_schedules`, `notification_events`), `expo-notifications` adapter, private default, Settings permission/privacy UI, Detail status/retry |
| 4 – Actions & snooze | `DONE` | `0d04503` – Migration 004 (`reminder_occurrences`, `snooze_records`), `REMINDER_ACTIONS` category (`Acknowledge`, `Snooze 15m`, `Complete`), snooze presets (`5m`–`1h`, `Tomorrow 9:00 AM` local, custom), Completed filter, 38 Jest tests passing |
| 5 – Recurrence | `DONE` | Migration 005 (`recurrence_rules`, `scheduled_notifications`, `reminder_schedules` repeat columns), fixed & completion-based recurrence, repeat-until-acknowledged/completed/max-count, occurrence history, rolling reconciliation (7d / 48-cap), 53 Jest tests passing |
| 6 – Tasks & dashboard | `DONE` | Migration 006 (`tasks` + nullable `reminders.task_id`), task CRUD + status transitions, optional 1-to-many task↔reminder linking, Dashboard tab (Overdue/Today/Upcoming/Recently Completed + category & priority filters), 63 Jest tests passing |
| 7 – Reliability | `READY FOR REVIEW` | Timezone & permission change detection (`reliability.js`), Notification Health & Diagnostics UI (`diagnostics.js` + Settings + System Settings link), Android/iOS real-device test matrix (`docs/08_RELIABILITY_AND_DEVICE_MATRIX.md`), 66 Jest tests passing |
| 8 – Accounts / backend | `NOT STARTED` | Optional Laravel REST API + PostgreSQL |
| 9 – Cloud sync | `NOT STARTED` | Outbox, pull cursor, idempotency, conflicts |
| 10 – Public release | `NOT STARTED` | Store prep, privacy policy, release checklist |

---

## 3. Current Tech Stack (`mobile/`)

- **Runtime:** Expo `~58.1.4`, React `19.3.0`, React Native `0.88.2`
- **Navigation:** `expo-router` `~58.1.1` (entry: `expo-router/entry`, routes in `mobile/src/app/`)
- **Storage:** `expo-sqlite` `~58.0.19` (`remindme.db`, `WAL` + `foreign_keys = ON`)
- **Notifications:** `expo-notifications` (SDK 58, wrapped in `expoNotificationAdapter.js`)
- **UI / Utilities:** `@react-native-community/datetimepicker` `9.2.1` (using `onValueChange` + `onDismiss`), `expo-crypto` `~58.0.9`
- **Testing:** `jest` `~30.5.2`, `jest-expo` `~58.0.17`, `@react-native/jest-preset` `^0.88.2`
- **Backend:** None yet (planned for Phase 8).

---

## 4. Codebase Map (`mobile/`)

```text
mobile/
├── src/
│   ├── app/
│   │   ├── _layout.js                  # DB init gate, foreground handler, notification response routing
│   │   ├── (tabs)/
│   │   │   ├── _layout.js              # Reminders + Settings tabs
│   │   │   ├── index.js                # Reminder list (Active / Completed / Archived filters)
│   │   │   └── settings.js             # Notification permission, privacy toggle, SQLite check
│   │   └── reminders/
│   │       ├── new.js                  # Create reminder
│   │       └── [id]/
│   │           ├── index.js            # Detail + Acknowledge / Snooze / Complete / Archive / Delete
│   │           └── edit.js             # Edit reminder
│   ├── components/
│   │   ├── ReminderCard.js
│   │   └── ReminderForm.js
│   ├── database/
│   │   ├── client.js                   # Singleton SQLite opener (remindme.db)
│   │   ├── migrator.js                 # Transactional schema_migrations runner
│   │   └── migrations/
│   │       ├── index.js                # Registers 001–004
│   │       ├── 001_initial_foundation.js          # app_meta
│   │       ├── 002_reminders_and_categories.js    # categories (7 seeded) + reminders (soft-delete)
│   │       ├── 003_notification_schedules_and_events.js # reminder_schedules + notification_events
│   │       └── 004_occurrences_and_snoozes.js     # reminder_occurrences + snooze_records
│   ├── domain/
│   │   ├── notifications/
│   │   │   ├── content.js              # Private vs detailed notification payload builder
│   │   │   └── snooze.js               # Snooze presets (incl. Tomorrow 9:00 AM local) & validation
│   │   └── reminders/
│   │       ├── constants.js            # Statuses & priorities
│   │       ├── occurrenceState.js      # Idempotent Acknowledge/Complete guards
│   │       └── validation.js           # Input validation & normalization
│   ├── features/
│   │   ├── notifications/
│   │   │   ├── scheduler.js            # One-time schedule sync, cancel, privacy pref
│   │   │   └── actions.js              # acknowledgeReminder, completeReminder, snoozeReminder, handleNotificationResponse
│   │   └── reminders/
│   │       └── useCases.js             # CRUD use cases wired to scheduler & snooze cancellation
│   ├── repositories/
│   │   ├── appMetaRepository.js
│   │   ├── categoryRepository.js
│   │   ├── reminderRepository.js
│   │   ├── scheduleRepository.js
│   │   ├── notificationEventRepository.js
│   │   ├── occurrenceRepository.js
│   │   └── snoozeRepository.js
│   ├── services/notifications/
│   │   └── expoNotificationAdapter.js  # Sole wrapper around expo-notifications
│   ├── theme/index.js
│   └── utils/
│       ├── datetime.js
│       └── uuid.js
└── __tests__/                          # 10 Jest suites, 38 passing tests
```

---

## 5. Local Environment & Commands

- **Node.js path on this Windows machine:** `C:\Program Files\nodejs` (prepend to `$env:PATH` if not in default shell PATH).
- **Run automated tests:**
  ```powershell
  cd mobile
  npm test
  ```
  Current verified result: **10 passed / 10 suites, 38 passed / 38 tests**.
- **Run app on device/emulator:**
  ```powershell
  cd mobile
  npx expo start
  ```
  Open in **Expo Go** on Android/iOS (scan QR or enter `exp://<PC-IP>:8081`) or Android Emulator (`a`). Do **not** open Web (`w`).
- **Known npm peer-dep quirk:** `expo-router@58.1.1` pulls in `@radix-ui/react-tabs`, which has an optional `react-dom@19.3.1` peer conflict with `react@19.3.0`. If `npx expo install` fails on `ERESOLVE`, run `npm install --legacy-peer-deps` in `mobile/`.
- **Known Expo Go warning:** `expo-notifications` logs a warning that *Android remote push* was removed from Expo Go in SDK 53+. Local scheduled notifications still work in Expo Go; use a Development Build later (Phase 7/8) for full native notification capabilities.

---

## 6. How to Resume Next Session

1. Check `git status` and `git log -n 3 --oneline` to confirm whether Phase 4 has been committed.
2. Once the owner approves Phase 4, mark Phase 4 `DONE` in `docs/06_ROADMAP_AND_PROGRESS.md`.
3. Read `docs/03_DATA_MODEL.md` (`recurrence_rules`), `docs/04_NOTIFICATION_ENGINE.md` (§4, §7, §8, §9), and `docs/06_ROADMAP_AND_PROGRESS.md` (Phase 5), then present a focused **Phase 5 – Recurrence and repeating behavior** implementation plan for owner approval before coding.
