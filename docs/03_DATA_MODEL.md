# 03 – Data Model

## 1. Design principles

- Use UUID primary keys generated on the device.
- Keep reminder definitions separate from their schedules and occurrences.
- Keep acknowledgment separate from completion.
- Preserve occurrence history for recurring reminders.
- Store money-free reminder data with appropriate timestamps and timezone information.
- Design local SQLite records so they can later synchronize with PostgreSQL.
- Use soft deletion/tombstones when cloud synchronization is introduced.

This is a conceptual model, not a final migration specification. The agent must propose exact columns, indexes, constraints, and SQLite-compatible types before implementation.

## 2. Core entities

### reminders

Represents the thing the user wants to remember.

Suggested fields:
- `id` UUID
- `title`
- `description` nullable
- `status` (active, completed, cancelled, archived)
- `priority` (low, normal, high, urgent)
- `category_id` nullable
- `due_at_utc` nullable
- `timezone_id`
- `created_at`
- `updated_at`
- `deleted_at` nullable
- `sync_status` (local-only, pending, synced, conflict) when sync is introduced

### reminder_schedules

A reminder may have multiple notification schedules.

Suggested fields:
- `id` UUID
- `reminder_id`
- `schedule_type` (one-time, interval, calendar, advance, overdue)
- `starts_at_utc` nullable
- `timezone_id`
- `interval_value` nullable
- `interval_unit` nullable
- `end_condition` (none, acknowledged, completed, end-date, max-count)
- `ends_at_utc` nullable
- `max_occurrences` nullable
- `enabled`
- `created_at`
- `updated_at`

Do not assume this exact shape is sufficient for every recurrence rule. The agent should propose a clear representation before migrations.

### recurrence_rules

Stores the recurrence behavior for a reminder.

Suggested fields:
- `id` UUID
- `reminder_id`
- `mode` (fixed_schedule, completion_based)
- `frequency` (daily, weekly, monthly, yearly, interval, custom)
- `interval_value`
- `weekdays` or normalized recurrence detail
- `time_of_day`
- `timezone_id`
- `start_date`
- `end_date` nullable
- `created_at`
- `updated_at`

For the first implementation, support a small, testable subset. Do not build a complex recurrence-rule language prematurely.

### reminder_occurrences

Represents an individual occurrence of a reminder, especially for recurring reminders.

Suggested fields:
- `id` UUID
- `reminder_id`
- `scheduled_for_utc`
- `timezone_id`
- `status` (pending, acknowledged, completed, skipped, cancelled, overdue)
- `acknowledged_at` nullable
- `completed_at` nullable
- `created_at`
- `updated_at`

A fixed recurrence can have several occurrences over time. Completion-based recurrence creates the next occurrence after the previous one is completed.

### notification_events

Records notification-related operations and observable outcomes.

Suggested fields:
- `id` UUID
- `reminder_id`
- `occurrence_id` nullable
- `schedule_id` nullable
- `device_notification_id` nullable
- `event_type` (planned, scheduled, scheduling_failed, action_received, acknowledged, snoozed, cancelled)
- `occurred_at`
- `details` nullable

Do not record `delivered` unless the platform provides reliable delivery evidence. A notification being scheduled is not proof it was displayed.

### snooze_records

Suggested fields:
- `id` UUID
- `reminder_id`
- `occurrence_id` nullable
- `original_notification_id` nullable
- `snoozed_until_utc`
- `created_at`
- `status` (active, triggered, cancelled)

### categories

Suggested fields:
- `id` UUID
- `name`
- `icon` nullable
- `is_default`
- `created_at`
- `updated_at`

### tasks (optional supporting entity)

Suggested fields:
- `id` UUID
- `title`
- `description` nullable
- `status` (pending, in_progress, completed, cancelled, archived)
- `due_at_utc` nullable
- `priority`
- `category_id` nullable
- `created_at`
- `updated_at`

A task may have reminders, but a reminder does not have to belong to a task. The relationship should be finalized based on the chosen UX; do not force a one-to-one relationship without justification.

## 3. Relationships

```mermaid
erDiagram
    CATEGORIES ||--o{ REMINDERS : categorizes
    REMINDERS ||--o{ REMINDER_SCHEDULES : has
    REMINDERS ||--o| RECURRENCE_RULES : follows
    REMINDERS ||--o{ REMINDER_OCCURRENCES : generates
    REMINDERS ||--o{ NOTIFICATION_EVENTS : records
    REMINDERS ||--o{ SNOOZE_RECORDS : has
    REMINDERS }o--o{ TASKS : may_link_to
```

The task relationship is conceptual and may be simplified for MVP.

## 4. State distinctions

Do not combine these into one status field:

- Reminder lifecycle: active, completed, cancelled, archived.
- Occurrence lifecycle: pending, acknowledged, completed, skipped, cancelled, overdue.
- Notification schedule state: enabled, disabled, scheduling status.
- Notification event: scheduled, action received, acknowledged, snoozed, cancelled, scheduling failed.

Acknowledgment is not completion.

A reminder can remain active after one occurrence is acknowledged. A recurring reminder can have a completed occurrence and a future pending occurrence.

## 5. Time and timezone rules

- Store actual instants in UTC.
- Store the IANA timezone identifier associated with the user's intended schedule.
- A calendar recurrence such as “every day at 8 AM” should remain at 8 AM in the selected timezone when daylight-saving or timezone rules change.
- A one-time instant should remain the same instant unless the user edits it.
- Define and test behavior for timezone changes before claiming it is supported.

## 6. Local and cloud schema alignment

The SQLite and PostgreSQL schemas should represent the same domain concepts, but they do not need identical physical types.

When cloud sync is added:
- Preserve client-generated UUIDs.
- Add server timestamps/version fields where needed.
- Add tombstones for deletions.
- Add an outbox/sync-operation record.
- Add idempotency keys for retried writes.
- Never trust a client-supplied user ID for ownership.

## 7. Decisions to defer

Do not decide these by assumption during MVP:
- Whether one task can have many reminders (recommended) or a different relationship.
- Whether users can share reminders with other people.
- Whether reminders can have attachments.
- Detailed recurrence behavior for the 29th, 30th, or 31st of a month.
- What happens to missed fixed-schedule occurrences.
- Whether completion-based recurrence uses completion time or a user-selected offset anchor.
- Data retention and export policy for public release.

Raise these decisions when the relevant phase is reached.
