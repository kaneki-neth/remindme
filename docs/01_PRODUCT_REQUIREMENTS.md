# 01 – Product Requirements

## 1. Product overview

RemindMe is a cross-platform, reminder-first productivity application for Android and iOS. Its primary purpose is to remind users about things that need attention. Task and To-Do features support the reminder experience but are not the central product.

RemindMe should let a user define what they need to remember, when and how notifications should occur, what happens when a notification is acknowledged or snoozed, and when the reminder is considered complete.

## 2. Product principles

1. **Reminder-first:** reliable reminder behavior is the defining feature.
2. **Local-first:** core features work without an account or internet connection.
3. **User-configurable:** notification repetition and recurrence behavior are configurable per reminder.
4. **Explicit actions:** acknowledging a notification does not automatically complete the task.
5. **Private by default:** notification previews should not reveal sensitive reminder details on the lock screen.
6. **Incremental development:** build and verify one capability at a time.
7. **Platform-aware:** never promise notification behavior that Android or iOS cannot guarantee.

## 3. Finalized product decisions

| Decision | Final requirement |
|---|---|
| Platform | Android and iOS |
| Storage | Local-first, cloud sync added later |
| Repeating notifications | Configurable per reminder |
| Acknowledgment and completion | Separate concepts and actions |
| Recurrence | Both fixed-schedule and completion-based |
| Lock-screen privacy | Private by default |
| Account | Optional; local mode works without sign-in |
| Future audience | Personal use first, public release later |

## 4. Terminology

- **Reminder:** The main record describing something the user wants to remember.
- **Notification schedule:** A rule defining when a notification should be presented.
- **Notification occurrence:** One planned instance of a notification schedule.
- **Acknowledgment:** The user confirms they have seen or acknowledged a reminder. It does not mean the work is done.
- **Completion:** The user confirms the task or reminder occurrence is finished.
- **Snooze:** Postpone a notification and create a later notification.
- **Recurrence:** The rule that generates future reminder occurrences.
- **Fixed-schedule recurrence:** Occurrences follow calendar/time rules regardless of when the previous one was completed.
- **Completion-based recurrence:** The next occurrence is calculated from completion of the previous occurrence.
- **Local-first:** The device can use the app and its core features without communicating with a backend.

## 5. User types and account modes

### Local-only user
- Can use the app without creating an account.
- Stores data in the device's local database.
- Can create, edit, complete, snooze, and receive local reminders.
- Should be clearly informed that local-only data is not automatically backed up or available on another device.

### Signed-in user (future cloud phase)
- Can synchronize supported data with their account.
- Can use multiple registered devices.
- Can restore cloud-backed data on a new device, subject to sync implementation.
- Can manage account and privacy settings.

Do not require account creation during the initial local-first MVP.

## 6. Functional requirements

### 6.1 Reminder management

A user must be able to:
- Create, view, edit, archive, and delete a reminder.
- Enter a title and optional description.
- Set an optional due date and time.
- Set a priority.
- Assign an optional category.
- Configure one or more notification schedules.
- View the reminder's current status.
- Complete or cancel a reminder.
- See whether local notification scheduling succeeded or needs attention.

A reminder does not have to represent a task. Some reminders are informational prompts and may not need a completion workflow.

### 6.2 Notification schedules

A reminder may have one or more schedules, such as:
- A single notification at a specified date and time.
- Several advance reminders before a deadline.
- A repeating interval.
- A repeating schedule until acknowledged.
- A repeating schedule until completed.
- A repeating schedule until a configured end time or maximum number of repetitions.

Repetition behavior must be configurable for each reminder. Avoid a single global rule that forces every reminder to repeat.

Each schedule should define, as applicable:
- Start date/time.
- Repeat interval or calendar rule.
- End condition.
- Maximum repetition count, if configured.
- Sound/vibration preference, subject to platform capabilities.
- Enabled/disabled state.

The system must distinguish a schedule's intended behavior from what the operating system actually delivered.

### 6.3 Acknowledgment and completion

These are separate actions.

**Acknowledge**
- Records that the user has seen or acknowledged the reminder.
- Does not automatically mark the task complete.
- May stop a repeat-until-acknowledged schedule.
- Must not stop schedules configured to continue until completion unless the user explicitly changes that behavior.

**Complete**
- Marks the relevant reminder or occurrence as completed.
- Stops future notifications for that completed occurrence, subject to recurrence rules.
- For recurring reminders, preserves the completed occurrence and calculates the next occurrence according to its recurrence mode.

The UI and notification actions must use clear labels. Do not use “Done” as a synonym for “Acknowledge” unless it truly completes the task.

### 6.4 Snooze

Users should be able to snooze a notification. Suggested defaults:
- 5 minutes
- 10 minutes
- 15 minutes
- 30 minutes
- 1 hour
- Tomorrow
- Custom date/time

The user should be able to configure whether snooze is unlimited or limited per reminder. Snoozing must not silently alter the underlying recurrence rule.

### 6.5 Recurring reminders

Support two recurrence modes, selectable per reminder:

**Fixed schedule**
- Examples: every weekday at 8:00 AM; every month on the 15th.
- The next occurrence is based on the recurrence rule, not completion time.
- If an occurrence is missed or left incomplete, apply the reminder's configured missed-occurrence policy.

**Completion-based**
- Examples: remind me 7 days after I complete this task.
- The next occurrence is calculated from the completion timestamp.
- If the current occurrence is not completed, do not silently generate a new completion-based cycle.

Recurrence rules should eventually support:
- Daily and selected weekdays.
- Weekly.
- Monthly and yearly.
- Every N days/weeks/months.
- Custom time-of-day rules.

For the first implementation, start with one-time, daily, and weekly rules. Expand only after the basic recurrence behavior is tested.

### 6.6 Tasks

Tasks are optional supporting records. A task may have zero or more reminders, and a reminder may exist without a task.

Task capabilities:
- Title and optional description.
- Pending, in-progress, completed, cancelled, and archived states.
- Optional due date, category, and priority.
- Optional links to reminders.

Do not force every reminder to be a task.

### 6.7 Categories and priorities

Provide a small set of default categories, such as Personal, Work, Finance, Health, Household, Shopping, and Other. Users can create and edit their own categories.

Priority values:
- Low
- Normal
- High
- Urgent

Priority must not be used to bypass OS notification settings or imply guaranteed delivery.

### 6.8 Dashboard and calendar

Initial dashboard:
- Due today
- Upcoming
- Overdue
- Recently completed

Calendar views can be implemented after the reminder engine is stable.

### 6.9 Notification history

Where observable, record:
- Notification scheduled.
- Scheduling failed.
- Notification action received.
- Acknowledged.
- Snoozed.
- Completed.
- Cancelled or rescheduled.

Do not claim a notification was displayed or read if the platform does not provide reliable evidence. “Scheduled” and “delivered/displayed” are different states.

### 6.10 Privacy

- Lock-screen content is private by default.
- Notification previews should use generic text or a privacy-safe title by default.
- Full reminder details may be shown only when the user explicitly changes the privacy setting.
- Avoid placing sensitive reminder details in remote push payloads.
- Explain that operating-system settings and device behavior can affect notification presentation.

## 7. Non-functional requirements

### Reliability
- Reminder data must persist across app restarts.
- Changing or deleting a reminder must reconcile its scheduled notifications.
- Scheduling failures must be visible to the user.
- The app must not silently discard local changes.

### Performance
- Creating or editing a local reminder should not wait for a network request.
- Lists should load from the local database.
- Notification recalculation should be scoped to affected reminders where practical.

### Privacy and security
- Store local data using appropriate device protections.
- Store authentication credentials in secure device storage when accounts are introduced.
- Enforce user ownership on every backend request.
- Use HTTPS for backend communication.

### Accessibility and usability
- Make notification actions understandable.
- Use clear status labels for pending, acknowledged, completed, and overdue states.
- Provide a visible explanation when notification permission is disabled.

## 8. MVP scope

### Required for first usable MVP
- Expo React Native app in JavaScript.
- SQLite persistence.
- Create, edit, list, and delete reminders.
- One-time local notifications.
- Notification permission handling.
- Acknowledge and complete as separate actions.
- Snooze.
- Basic daily and weekly recurrence.
- Private lock-screen notification content.
- Basic dashboard.
- Scheduling status and failure feedback.

### Later releases
- Advanced custom recurrence.
- Configurable repeat-until conditions and escalation.
- Task management enhancements.
- Calendar and detailed history.
- Accounts and cloud sync.
- Multi-device synchronization.
- Remote push notifications.
- Attachments, location-based reminders, widgets, and other enhancements.

## 9. Out of scope for initial MVP

- Mandatory account registration.
- Cloud dependency for local reminders.
- Team collaboration or shared reminders.
- Complex workflow automation.
- Guaranteed alarm delivery regardless of OS settings.
- Backend-driven remote push as the primary mechanism for a user's own scheduled reminders.

## 10. Acceptance criteria for the product

The MVP is acceptable only when:
1. A user can create and persist a reminder without signing in.
2. A local notification can be scheduled for a reminder.
3. Acknowledgment does not mark the reminder completed.
4. Completion stops the appropriate future notifications.
5. Snooze creates a later notification without corrupting the original schedule.
6. Basic recurrence creates the expected next occurrence.
7. Reminder data remains available after app restart.
8. Notification permission and scheduling problems are surfaced clearly.
9. Lock-screen notification content is privacy-safe by default.
10. Core reminder creation and scheduling work without internet access.
