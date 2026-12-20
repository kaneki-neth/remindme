# 02 – System Architecture

## 1. Architecture goals

The architecture must:
- Support Android and iOS from one JavaScript mobile codebase.
- Work locally without an account or internet connection.
- Keep reminder scheduling independent of the backend.
- Allow cloud synchronization to be added without replacing the local data model.
- Isolate platform-specific notification behavior behind an interface.
- Remain understandable for a small project developed with AI assistance.

## 2. Recommended technology

| Concern | Technology |
|---|---|
| Mobile framework | React Native + Expo |
| Language | JavaScript |
| Navigation | Expo Router |
| Local database | SQLite |
| Client state | Zustand |
| API/server cache | TanStack Query when backend exists |
| Backend | Laravel REST API, later phase |
| Cloud database | PostgreSQL |
| Secure credentials | Expo SecureStore or suitable native secure storage |
| Local notifications | Expo Notifications initially; native modules if requirements exceed its capabilities |
| Remote push | FCM/APNs through an appropriate provider, later phase |

Do not add libraries simply because they are popular. Confirm compatibility with the Expo SDK and the project's native build configuration before installation.

## 3. High-level architecture

```mermaid
flowchart TD
    UI[React Native UI] --> APP[Application / Use Cases]
    APP --> DB[(SQLite)]
    APP --> ENGINE[Reminder Engine]
    ENGINE --> ADAPTER[Notification Scheduler Interface]
    ADAPTER --> OS[Android / iOS Notification APIs]
    APP --> OUTBOX[Sync Outbox]
    OUTBOX --> SYNC[Sync Engine - Later Phase]
    SYNC --> API[Laravel REST API]
    API --> PG[(PostgreSQL)]
```

The local path must not require the sync path.

## 4. Main layers

### Presentation layer
Screens, components, navigation, forms, and user interaction. It should not contain recurrence calculations or direct SQL queries.

### Application layer
Use cases such as:
- CreateReminder
- UpdateReminder
- DeleteReminder
- AcknowledgeReminder
- CompleteOccurrence
- SnoozeReminder
- RecalculateReminderSchedules

This layer coordinates persistence and notification scheduling.

### Domain layer
Pure business rules:
- Reminder and occurrence state transitions.
- Recurrence calculation.
- Repeat-until conditions.
- Snooze rules.
- Validation.

Keep domain logic independent of React components and platform APIs.

### Data layer
- SQLite repositories.
- Database migrations.
- Mapping between database rows and domain objects.
- Future API repositories and sync outbox.

### Notification adapter
A small interface around native notification functionality. Business logic should call the interface, not Expo or native APIs directly.

Example conceptual interface:
- requestPermission()
- getPermissionStatus()
- schedule(notification)
- cancel(notificationId)
- cancelForReminder(reminderId)
- listPending()
- reconcile(expectedSchedules)

The exact method signatures should be designed during the notification-engine phase.

## 5. Local-first data flow

When a user creates or edits a reminder:

1. Validate input in the application/domain layer.
2. Save the change to SQLite.
3. Update the UI from local data.
4. Recalculate affected notification schedules.
5. Schedule or cancel OS notifications through the adapter.
6. Record scheduling results.
7. When cloud sync is implemented, add a sync operation to the outbox.

A network request must never be required to create or schedule a local reminder.

## 6. Notification scheduling strategy

Use a rolling scheduling window rather than scheduling an unlimited number of future notifications.

The reminder engine should:
1. Read active reminders and their schedules.
2. Calculate the next eligible occurrences.
3. Compare expected notifications with pending OS notifications.
4. Schedule missing notifications.
5. Cancel obsolete notifications.
6. Record the latest scheduling outcome.

The window size and maximum number of scheduled notifications must be selected based on verified Android/iOS platform behavior and the chosen library. Do not hard-code assumptions before checking current platform documentation.

Reconcile schedules:
- After creating or editing a reminder.
- After completing, acknowledging, or snoozing an occurrence.
- On app launch and foreground.
- After relevant permission changes.
- After timezone changes, where detectable.
- After device reboot where platform integration requires it.

The OS may limit exact timing, background execution, and pending notification counts. The app must communicate limitations honestly.

## 7. Local database ownership

SQLite is the operational source for the mobile UI. The app should not keep its only copy of a reminder in in-memory state.

Use database transactions for related changes, such as completing an occurrence and updating its next recurrence state.

Generate UUIDs on the device for records that may later synchronize.

Use UTC timestamps for instants and retain an IANA timezone identifier (for example, `Asia/Manila`) for user intent and recurrence interpretation.

## 8. Future backend architecture

Introduce Laravel only after the local MVP is stable.

Future backend responsibilities:
- User registration and authentication.
- Account profile and device registration.
- Cloud backup and synchronization.
- Conflict detection and idempotent writes.
- Push token registration and remote event delivery where needed.
- Account export and deletion.

The backend should not be responsible for triggering ordinary local reminders at a user's scheduled time. The device's local scheduler is responsible for those.

## 9. Suggested repository structure

```text
remindme/
├── mobile/
│   ├── app/
│   │   ├── (tabs)/
│   │   ├── reminders/
│   │   ├── tasks/
│   │   └── settings/
│   └── src/
│       ├── components/
│       ├── features/
│       │   ├── reminders/
│       │   ├── notifications/
│       │   ├── recurrence/
│       │   ├── tasks/
│       │   └── categories/
│       ├── domain/
│       ├── database/
│       ├── repositories/
│       ├── services/
│       ├── store/
│       ├── hooks/
│       └── utils/
├── backend/                 # Add in the cloud phase
└── docs/
```

The actual folder layout can be adjusted after repository inspection. Avoid creating empty abstractions or folders without a current use.

## 10. Architecture constraints

- JavaScript only unless the product owner approves TypeScript.
- No microservices.
- No backend dependency for local reminders.
- No business logic embedded only in UI components.
- No direct use of notification-library APIs throughout the app; use an adapter.
- No silent fallback when notification scheduling fails.
- No unsupported claims about exact alarm or notification delivery guarantees.
- Do not build cloud sync before the local data model and reminder lifecycle are stable.
