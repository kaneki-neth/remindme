# 04 – Notification Engine

## 1. Purpose

The notification engine is RemindMe's most important subsystem. It calculates when notifications should occur, schedules them with the operating system, handles user actions, and reconciles schedules when reminder data changes.

It must work without a backend.

## 2. Core responsibilities

- Calculate eligible notification occurrences.
- Support multiple schedules for one reminder.
- Support configurable repeating behavior.
- Support acknowledgment and completion as separate actions.
- Support snooze.
- Support fixed-schedule and completion-based recurrence.
- Schedule and cancel local notifications.
- Reconcile expected schedules with OS-pending notifications.
- Report permission and scheduling failures.
- Preserve reminder state in SQLite.

## 3. Separation of concepts

### Reminder
The user's reminder definition.

### Occurrence
One instance of a reminder, especially for recurring reminders.

### Notification schedule
A rule that decides when to notify for a reminder or occurrence.

### Notification instance
A specific notification submitted to the operating system.

### Notification action
An action received from the user, such as acknowledge, complete, or snooze.

These must not be represented as one undifferentiated record.

## 4. Repeat-until behavior (finalized)

Repeating notification behavior is configurable per reminder.

Supported end conditions should include:
- Stop after one notification.
- Repeat until acknowledged.
- Repeat until completed.
- Repeat until a configured end date/time.
- Repeat up to a configured maximum count.

Acknowledgment and completion remain separate.

Examples:
- “Remind me every 20 minutes until I acknowledge” stops repeating after acknowledgment, but the reminder remains active.
- “Remind me every 20 minutes until completed” continues after acknowledgment and stops only after completion.
- “Remind me at 9 AM and 5 PM” uses a predefined schedule rather than an interval loop.

The UI must explain the selected end condition.

## 5. Acknowledgment and completion

### Acknowledge
- Record `acknowledged_at`.
- Do not set `completed_at`.
- Stop only schedules whose end condition is acknowledgment.
- Keep schedules configured to continue until completion active.

### Complete
- Record `completed_at` on the relevant occurrence.
- Cancel future notifications for that completed occurrence.
- Recalculate the next occurrence if recurrence is enabled.
- Do not erase past occurrence history.

Notification action labels must be unambiguous.

## 6. Snooze

Snooze creates a separate later notification instance. It must not rewrite the original recurrence rule.

The system should:
1. Receive the snooze action.
2. Validate the requested snooze duration.
3. Persist the snooze record in SQLite.
4. Schedule the snoozed notification.
5. Record scheduling success or failure.
6. Reconcile any obsolete pending notification.

If the user completes the occurrence before the snooze triggers, cancel the snoozed notification.

## 7. Recurrence modes (finalized)

### Fixed-schedule recurrence
Examples:
- Every weekday at 8 AM.
- Every Sunday at 10 AM.
- Every month on a selected date.

The next occurrence is derived from the calendar recurrence rule, not from completion time.

### Completion-based recurrence
Examples:
- Remind me 7 days after I complete this.
- Repeat 30 days after the last completion.

The next occurrence is calculated from the completion timestamp and configured offset. If the current occurrence is not completed, do not silently start another completion-based cycle.

Both modes must be selectable per reminder.

## 8. Rolling scheduling window

Do not attempt to schedule an unlimited number of future notifications.

Recommended algorithm:
1. Load active reminders and schedules.
2. Calculate the next eligible occurrences within a bounded horizon.
3. Retrieve currently pending OS notifications.
4. Compare expected notifications against pending notifications using stable identifiers.
5. Schedule missing notifications.
6. Cancel notifications that are no longer valid.
7. Persist scheduling outcomes.

The actual horizon and number of pending notifications must be chosen after checking the current Expo, Android, and iOS capabilities. Do not invent platform limits.

## 9. Reconciliation triggers

Run reconciliation:
- After creating a reminder.
- After editing a reminder or schedule.
- After acknowledgment or completion.
- After snoozing or rescheduling.
- On app launch.
- When the app returns to foreground.
- After notification permission changes.
- After timezone changes when detected.
- After device restart if platform integration requires explicit rescheduling.

The app should also provide a manual “Review notification setup” or similar diagnostic action.

## 10. Notification privacy

Private lock-screen behavior is the default.

Use privacy-safe notification content, for example:
- Generic title: “RemindMe”
- Generic body: “You have a reminder.”

If the user opts into detailed previews, the app may show reminder text. Do not include sensitive details in remote push payloads by default.

## 11. Platform constraints

Android and iOS control notification delivery and presentation. Behavior may be affected by:
- Notification permissions.
- Focus / Do Not Disturb.
- Battery optimization and background restrictions.
- Exact alarm permission and policy.
- OS scheduling limits.
- Device restart.
- User changes to notification settings.
- App uninstall or data clearing.

The app must not claim that a notification is guaranteed to appear at an exact time under every device condition.

Use Expo Notifications initially if it satisfies the MVP. If advanced exact scheduling, reboot handling, or notification actions require native code, isolate that implementation behind the scheduler adapter and introduce native modules only after a documented capability gap is confirmed.

## 12. Testing requirements

Test at minimum:
- One-time notification.
- Multiple schedules for one reminder.
- Repeat until acknowledged.
- Repeat until completed.
- Acknowledge does not complete.
- Complete cancels relevant future notifications.
- Snooze then complete before snooze triggers.
- Edit time and verify old notification is cancelled.
- Delete reminder and cancel all its notifications.
- App restart and schedule reconciliation.
- Permission denied and later enabled.
- Fixed recurrence.
- Completion-based recurrence.
- Timezone and daylight-saving edge cases where applicable.
- Duplicate notification action handling.

## 13. Implementation boundary

Do not implement the entire engine in one step.

Build in this order:
1. Permission status and one-time scheduling.
2. Cancel and reschedule behavior.
3. Notification action handling.
4. Acknowledgment and completion separation.
5. Snooze.
6. Basic fixed recurrence.
7. Completion-based recurrence.
8. Configurable repeat-until behavior.
9. Rolling window and full reconciliation.
10. Platform-specific hardening.
