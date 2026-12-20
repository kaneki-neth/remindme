# 05 – Offline and Cloud Synchronization

## 1. Current product decision

RemindMe is local-first with cloud synchronization introduced later.

The initial MVP does not require a backend or account. A user must be able to create and receive local reminders without signing in or having internet access.

## 2. Local-first requirements

- SQLite is the persistent local data store.
- Screens read reminder data from SQLite-backed repositories.
- Local writes complete without waiting for a network request.
- The notification engine reads local data.
- Reminder scheduling continues if cloud sync is unavailable.
- Local-only users must be told that their data is not automatically backed up to the cloud.

## 3. Prepare for sync without implementing cloud sync early

From the beginning:
- Use UUID identifiers.
- Keep records independent of server-generated integer IDs.
- Include created/updated timestamps.
- Design deletion so it can later be represented as a tombstone.
- Keep domain models independent from UI state.
- Avoid storing essential reminder state only in memory.

Do not build a full sync engine in the MVP merely because the future schema is sync-ready.

## 4. Future sync architecture

When cloud functionality is approved, add:
- Laravel REST API.
- PostgreSQL.
- Optional user registration and login.
- Device registration.
- Outbox queue for local writes.
- Incremental pull cursor.
- Idempotent write operations.
- Conflict detection and resolution.
- Cloud backup and restore.

## 5. Future synchronization flow

### Upload
1. A local change is committed to SQLite.
2. A sync operation is placed in an outbox in the same local transaction.
3. The sync worker uploads pending operations.
4. The server authenticates the account and validates ownership.
5. The server applies the operation idempotently.
6. The client marks the operation accepted.

### Download
1. The client sends its last successful sync cursor.
2. The server returns changes after that cursor.
3. The client applies changes transactionally.
4. The client advances the cursor only after successful application.
5. The client reconciles local notifications affected by downloaded changes.

## 6. Idempotency and retries

Every retryable write should have an idempotency key. Retrying the same operation must not create duplicate reminders or duplicate state transitions.

Use exponential backoff for transient network failures. Do not retry permanent validation or authorization errors indefinitely.

Never silently discard queued operations.

## 7. Conflict strategy

| Conflict | Recommended handling |
|---|---|
| Title/description edited on two devices | Detect version conflict; apply a documented merge or ask user |
| Reminder deleted on one device | Propagate tombstone and cancel local notifications |
| Completion received twice | Idempotently preserve one completion |
| Schedule changed remotely | Replace obsolete local OS notifications |
| Snooze received twice | Idempotency key prevents duplicate snooze |
| Account signed out | Stop account sync; preserve local data unless user explicitly chooses otherwise |

Do not use naive last-write-wins for all reminder fields.

## 8. Account lifecycle

Account is optional.

Future behavior:
- Local mode is available immediately.
- User may create/sign into an account to enable cloud sync.
- Explain what data will be uploaded before enabling sync.
- Signing out should not unexpectedly delete local reminders.
- Account deletion must follow a documented deletion and retention policy.
- Local-only data and cloud-backed data must be clearly distinguishable.

The exact merge behavior when a local-only user signs in on a device with existing cloud data must be designed before account sync is released.

## 9. Push notifications

Remote push is not the primary mechanism for a user's own scheduled reminders.

Use local notifications for schedules stored on the device.

Remote push may later be used for:
- Account/security events.
- Sync-related alerts.
- Changes originating on another device, if the product requires them.
- Optional server-driven events.

A remote push should not be required for a local reminder to trigger.

## 10. Sync acceptance tests (future phase)

- Local changes work offline.
- Reconnecting uploads queued changes.
- Duplicate upload does not duplicate data.
- Incremental pull retrieves missed changes.
- Deleted reminders do not reappear.
- Two devices editing the same reminder produce a defined conflict result.
- Completion on one device eventually updates another.
- A sync failure does not stop local reminders.
- Signing out preserves local data according to the user's choice.
- Account ownership is enforced server-side.
