# 08 – Reliability & Real-Device Verification Matrix

**Phase:** 7 – Reliability and platform hardening  
**Last updated:** 2026-12-24

RemindMe is local-first: core reminders and local notifications operate without a backend. However, Android and iOS strictly control notification delivery, background execution, and alarm budgets. **RemindMe never claims that the operating system guarantees exact delivery under all device conditions.**

---

## 1. Platform Constraints & Known Limitations

| Area | Android | iOS | RemindMe Mitigation |
|---|---|---|---|
| **Pending alert limit** | OEM-dependent AlarmManager limits (commonly 50–500) | Hard OS cap of **64** pending local notifications per app | Rolling 7-day horizon with a **48-alert global cap** (`DEFAULT_MAX_GLOBAL_NOTIFICATIONS = 48`), sorted chronologically with reserved slots for active snoozes. |
| **App restart / force-close** | Scheduled `DATE` notifications remain queued in OS unless cleared by OEM killer or force-stop | Pending local notifications survive app termination | Reconciles DB vs. OS pending queue automatically on every launch and foreground resume (`runReliabilityCheckAndReconcile`), plus manual **Reconcile Now** in Settings. |
| **Device reboot** | Android clears AlarmManager alarms on reboot unless a native `BOOT_COMPLETED` receiver reschedules them | iOS persists scheduled local notifications across reboot, but does not silently wake JS | In Expo Go / pure JS, RemindMe reconciles immediately on next app open. Guaranteed silent post-reboot Android rescheduling requires a **Development Build** with native boot receiver (deferred until Phase 10 release build if needed). |
| **Doze / Battery Optimization / Focus / DND** | Doze mode and OEM battery savers (Xiaomi, Samsung, Oppo, Huawei) can delay non-exact alarms | Focus / Do Not Disturb can silence or defer delivery | Clear user disclosure in Settings + **System Settings** deep link (`Linking.openSettings()`) so users can adjust notification & battery settings. |
| **Notification permission changes** | User may revoke or grant permission in OS Settings at any time | User may revoke or grant permission in OS Settings at any time | Detects permission changes on foreground resume, reconciles immediately when granted, and records `scheduling_failed` events with clear UI status when denied. |
| **Timezone & DST changes** | Device timezone change updates `Intl.DateTimeFormat().resolvedOptions().timeZone` | Same | Detects timezone drift on launch/foreground, realigns active **fixed-schedule** recurrences to preserve local wall-clock time, and leaves **one-time** reminders at their exact UTC instant. |
| **Expo Go vs. Development Build** | Expo Go logs a warning that *Android remote push* was removed in SDK 53+; local scheduled notifications still work | Local scheduled notifications and action categories work in Expo Go | Keep all notification calls isolated in `expoNotificationAdapter.js`; switch to an Expo Development Build before production release (Phase 10). |

---

## 2. Real-Device Verification Matrix

Run each scenario on a physical **Android** device and a physical **iOS** device (or note simulator limitations where physical hardware is required).

| # | Scenario | Expected Result | Android | iOS |
|---|---|---|---|---|
| 1 | **One-time notification (private default)** | Notification triggers near due time showing generic `"RemindMe"` / `"You have a reminder."` when detail toggle is OFF. | [ ] | [ ] |
| 2 | **Detailed notification opt-in** | Enabling detail toggle in Settings shows reminder title on newly scheduled alerts. | [ ] | [ ] |
| 3 | **Acknowledge ≠ Complete** | Tapping **Acknowledge** (from banner or detail) records `acknowledged_at_utc`, keeps reminder `active`, and never marks it complete. | [ ] | [ ] |
| 4 | **Repeat until acknowledged** | Repeats on configured interval; tapping **Acknowledge** cancels remaining queued repeats while keeping reminder `active`. | [ ] | [ ] |
| 5 | **Repeat until completed** | Repeats continue even after **Acknowledge**; tapping **Complete** cancels all remaining repeats. | [ ] | [ ] |
| 6 | **Snooze + Complete before snooze fires** | Snooze creates a separate later alert without altering recurrence; completing before snooze fires cancels the snoozed alert. | [ ] | [ ] |
| 7 | **Edit & Delete cancellation** | Editing due time cancels the obsolete OS alert and schedules the new one; deleting cancels all scheduled and snoozed alerts. | [ ] | [ ] |
| 8 | **Fixed & Completion-based recurrence** | Completing a recurring reminder preserves the completed occurrence in history, keeps reminder `active`, and schedules the next occurrence. | [ ] | [ ] |
| 9 | **App restart / cold launch** | Force-close and reopen app: SQLite records persist, Settings diagnostics shows 0 drift, and pending alerts match DB. | [ ] | [ ] |
| 10 | **Permission revoke → re-grant** | Revoke permission in OS Settings → return to app (status shows Denied, failures logged); re-grant in OS Settings → return to app (auto-reconciles and reschedules). | [ ] | [ ] |
| 11 | **Timezone change** | Change device timezone in OS Settings → return to app: fixed-schedule recurring reminder realigns to local wall-clock time; one-time reminder preserves exact UTC instant. | [ ] | [ ] |
| 12 | **Device reboot** | Reboot device: record whether scheduled alerts fire before reopening app, and confirm reopening app reconciles any missing OS alerts. | [ ] | [ ] |
| 13 | **Offline mode (Airplane Mode)** | Create, edit, acknowledge, snooze, complete reminders & tasks, and run diagnostics with zero network connectivity. | [ ] | [ ] |
