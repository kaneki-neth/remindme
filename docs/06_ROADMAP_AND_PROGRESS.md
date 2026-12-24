# 06 – Roadmap and Progress Tracker

## 1. Development approach

Build RemindMe in small, reviewable phases. Do not ask an AI agent to build the whole app in one prompt.

For each phase:
1. Inspect the current repository.
2. Read the relevant documentation.
3. Produce an implementation plan.
4. List files, dependencies, schema changes, and tests.
5. Wait for product-owner approval.
6. Implement only the approved scope.
7. Run tests and report exact results.
8. Update this tracker after the owner reviews the work.

## 2. Phase roadmap

### Phase 0 – Repository and implementation planning
**Goal:** Confirm the actual repository setup and prepare the first implementation plan.

Deliverables:
- Repository inspection report.
- Confirmed Expo SDK and project setup approach.
- Proposed folder structure.
- Dependency list with reasons.
- Initial database approach.
- Risks and open questions.

Acceptance:
- No unapproved code changes.
- Product owner approves the plan.

Status: `DONE`

### Phase 1 – Mobile foundation
**Goal:** Create a runnable React Native + Expo JavaScript application.

Deliverables:
- Expo app runs on Android and iOS development environments.
- Navigation foundation.
- Basic app theme and shell.
- SQLite connection and migration mechanism.
- Basic repository pattern only where useful.
- App can launch without backend or account.

Acceptance:
- App launches on target devices/simulators.
- SQLite can create and read a test record.
- No TypeScript introduced without approval.

Status: `DONE`

### Phase 2 – Reminder CRUD
**Goal:** Store and manage reminders locally.

Deliverables:
- Reminder list.
- Create and edit reminder screens.
- Reminder detail.
- Delete/archive behavior.
- Priority and category basics.
- Data persists through app restart.

Acceptance:
- CRUD works without internet.
- Input validation works.
- Data is stored in SQLite, not only in app state.

Status: `DONE`

### Phase 3 – Basic local notifications
**Goal:** Prove that a one-time reminder can notify the user.

Deliverables:
- Permission request and status.
- Schedule one-time notification.
- Cancel and reschedule notification.
- Private notification content by default.
- Scheduling error feedback.

Acceptance:
- A scheduled reminder can trigger on a real device under supported OS conditions.
- Editing or deleting cancels obsolete notifications.
- Permission denial is handled clearly.

Status: `DONE`

### Phase 4 – Notification actions and snooze
**Goal:** Implement reminder interaction from the app and notification.

Deliverables:
- Acknowledge action.
- Complete action.
- Separate acknowledgment and completion states.
- Snooze presets and custom snooze.
- Notification action persistence.

Acceptance:
- Acknowledgment never silently completes a reminder.
- Completion cancels appropriate future notifications.
- Snooze creates one valid later notification.
- Duplicate actions are handled safely.

Status: `DONE`

### Phase 5 – Recurrence and repeating behavior
**Goal:** Support the finalized recurrence and repeat-until requirements.

Deliverables:
- Fixed-schedule recurrence.
- Completion-based recurrence.
- Configurable repeat-until-acknowledged.
- Configurable repeat-until-completed.
- End date or maximum count where approved.
- Occurrence history.
- Rolling scheduling and reconciliation.

Acceptance:
- Recurrence calculations have automated tests.
- Completing one occurrence preserves history and calculates the next one correctly.
- Acknowledgment and completion stop only the schedules they should stop.
- Platform scheduling limitations are documented.

### Phase 6 – Tasks and dashboard
**Goal:** Add supporting task features.

Deliverables:
- Task list and task statuses.
- Optional reminder association.
- Today, upcoming, overdue, and recently completed dashboard sections.
- Categories and priorities.

Acceptance:
- A reminder can exist without a task.
- A task can exist without a reminder.
- Status transitions are tested.

### Phase 7 – Reliability and platform hardening
**Goal:** Validate behavior on Android and iOS.

Deliverables:
- Real-device test matrix.
- App restart and device reboot investigation.
- Permission changes.
- Timezone behavior.
- OS scheduling constraints.
- Notification diagnostics and recovery.
- Documented known limitations.

Acceptance:
- Critical notification tests pass on both platforms or platform-specific gaps are documented and approved.
- No unsupported guarantee of exact delivery.

### Phase 8 – Optional accounts and backend
**Goal:** Add account functionality without breaking local mode.

Deliverables:
- Laravel REST API.
- PostgreSQL schema.
- Registration/login.
- Secure token handling.
- Device registration.
- User data ownership and authorization tests.

Acceptance:
- Local-only mode still works.
- Sign-in is optional.
- API enforces ownership.

### Phase 9 – Cloud synchronization
**Goal:** Synchronize reminders across devices.

Deliverables:
- Outbox and sync worker.
- Incremental pull cursor.
- Idempotent writes.
- Conflict handling.
- Tombstones.
- Sync status UI.
- Cloud backup/restore flow.

Acceptance:
- Offline changes synchronize after reconnecting.
- Duplicate operations do not duplicate records.
- Sync errors do not stop local reminders.

### Phase 10 – Public release preparation
**Goal:** Prepare a stable public release.

Deliverables:
- Privacy policy and data handling disclosures.
- Account deletion and data export policy.
- Store assets and release builds.
- Crash/error reporting with privacy review.
- Performance and accessibility checks.
- Release checklist.

Status: `NOT STARTED`

## 3. Progress tracker

Update this table only after work has been reviewed.

| Phase | Status | Owner review | Notes |
|---|---|---|---|
| 0 – Planning | DONE | Approved | Routes in `mobile/src/app/`; Expo SDK 58 JS-only |
| 1 – Foundation | DONE | Approved | Expo Router (`src/app/`), theme, `expo-sqlite` + migrations, 9 Jest tests passing |
| 2 – Reminder CRUD | DONE | Approved | Migration 002, 7 default categories, CRUD screens + datetimepicker, 21 Jest tests passing (`fd19c4a`) |
| 3 – Basic notifications | DONE | Approved | Migration 003, `expo-notifications` adapter, privacy-safe default, 30 Jest tests passing (`1f17299`) |
| 4 – Actions and snooze | DONE | Approved | Migration 004, `REMINDER_ACTIONS`, snooze presets + custom, Completed filter, 38 Jest tests passing (`0d04503`) |
| 5 – Recurrence | DONE | Approved | Migration 005, fixed & completion-based recurrence, repeat-until, occurrence history, rolling reconciliation, 53 Jest tests passing |
| 6 – Tasks and dashboard | DONE | Approved | Migration 006 (`tasks` + `reminders.task_id`), task CRUD & transitions, Dashboard tab with filters, 63 Jest tests passing |
| 7 – Reliability | READY FOR REVIEW | Pending | Timezone/permission recovery, Notification Health & Diagnostics UI, `docs/08_RELIABILITY_AND_DEVICE_MATRIX.md`, 66 Jest tests passing |
| 8 – Accounts/backend | NOT STARTED | Pending | |
| 9 – Cloud sync | NOT STARTED | Pending | |
| 10 – Public release | NOT STARTED | Pending | |

Allowed statuses:
- `NOT STARTED`
- `PLANNED`
- `IN PROGRESS`
- `BLOCKED`
- `READY FOR REVIEW`
- `APPROVED`
- `DONE`

Do not mark a phase DONE merely because code was generated. It must be tested and reviewed.

## 4. Milestone review template

Copy this after each phase:

```markdown
## Phase [number] Review

- Date:
- Agent:
- Scope completed:
- Files changed:
- Dependencies added/removed:
- Database changes:
- Tests executed:
- Exact test commands and results:
- Manual device checks:
- Known issues:
- Decisions needed:
- Owner review: Pending / Approved / Changes requested
- Phase status:
```

## 5. Product decision log

| ID | Decision | Status |
|---|---|---|
| D-01 | Android and iOS | Final |
| D-02 | JavaScript, not TypeScript | Final |
| D-03 | Local-first; cloud sync later | Final |
| D-04 | Repeating notifications configurable per reminder | Final |
| D-05 | Acknowledgment and completion are separate | Final |
| D-06 | Fixed and completion-based recurrence | Final |
| D-07 | Private lock-screen previews by default | Final |
| D-08 | Account optional | Final |
| D-09 | Laravel + PostgreSQL for future backend | Planned |
| D-10 | Local reminders must not depend on backend | Final |
