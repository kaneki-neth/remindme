# 09 – Developer Onboarding & Build Guide

This guide is for any developer (or AI coding agent) continuing development, testing, or building release binaries for **RemindMe**.

---

## 1. Prerequisites

- **Node.js (LTS)** and **npm** (v10+ recommended)
- **Git**
- **Testing on a phone:** [Expo Go](https://expo.dev/go) installed on Android or iOS (for fast day-to-day UI/local-notification testing)
- **Cloud builds (recommended):** Free [Expo account](https://expo.dev/signup) + `eas-cli`
- **Optional local native builds (without EAS):**
  - Android: Android Studio + Android SDK + JDK 17
  - iOS: macOS + Xcode + CocoaPods

---

## 2. Non-Negotiable Project Rules

Before making changes, review `CURRENT_STATUS.md` and `docs/07_AI_AGENT_GUIDE.md`:

- **JavaScript only (D-02):** Do not introduce `.ts`/`.tsx` files.
- **Mobile only (D-01):** Android and iOS only (no web target).
- **Local-first (D-03, D-10):** Core reminders, tasks, profile, and local notifications must work 100% offline.
- **Acknowledgment ≠ Completion (D-05):** Acknowledging records `acknowledged_at_utc` and never completes a reminder.
- **Private lock-screen previews by default (D-07):** Default notification style is `"RemindMe"` / `"You have a reminder."`.
- **Notification adapter isolation:** Keep all `expo-notifications` calls inside `mobile/src/services/notifications/expoNotificationAdapter.js`.
- **npm peer-dep config:** Keep `mobile/.npmrc` (`legacy-peer-deps=true`) committed so local `npm install` and EAS Build's `npm ci --include=dev` stay in sync.

---

## 3. First-Time Setup & Running Locally

### Clone & install dependencies

```powershell
git clone <repository-url>
cd remind-me/mobile
npm install
```

*(Because `mobile/.npmrc` contains `legacy-peer-deps=true`, plain `npm install` works cleanly without extra flags.)*

### Start the Expo dev server

```powershell
cd mobile
npx expo start
```

- Scan the QR code with **Expo Go** (Android) or the Camera app (iOS).
- Press `a` in the terminal to open in an Android Emulator, or `i` for iOS Simulator (macOS).
- Do **not** press `w` (web is unsupported).
- If Metro cache behaves oddly after installing packages or changing config:
  ```powershell
  npx expo start -c
  ```

---

## 4. Running Automated Tests

All domain logic, repositories, migrations, notification scheduling/reconciliation, calendar helpers, and preferences are covered by Jest (`mobile/__tests__/`).

```powershell
cd mobile
npm test -- --watchAll=false
```

Run a specific test file:

```powershell
cd mobile
npx jest __tests__/domain/notificationSound.test.js
```

Run in watch mode while developing:

```powershell
cd mobile
npm test
```

---

## 5. Building Installable Binaries with EAS Build (Recommended)

EAS Build compiles Android (`.apk` / `.aab`) and iOS (`.ipa`) binaries in the cloud—no local Android Studio or macOS required.

### 5.1 One-time EAS CLI setup

Install `eas-cli` globally (can be run from any directory):

```powershell
npm install -g eas-cli
```

Log in to your Expo account and navigate to `mobile/`:

```powershell
cd mobile
eas login
```

### 5.2 Transferring / building under a different Expo account

If you forked this repo or are building under a **different Expo account**:

1. Update `"package"` (Android) and `"bundleIdentifier"` (iOS) in `mobile/app.json` if you need a unique store identifier (currently `"com.remindme"`).
2. If `mobile/app.json` contains `expo.extra.eas.projectId` from a previous owner, remove that `projectId` entry and re-link to your own Expo account:
   ```powershell
   cd mobile
   eas init
   ```

### 5.3 Build Profiles (`mobile/eas.json`)

| Profile | Purpose | Android Output | Command |
|---|---|---|---|
| `preview` | Direct install on your phone / internal QA | `.apk` | `eas build -p android --profile preview` |
| `development` | Custom Expo Dev Client (needed for native features like bundled custom sounds or widgets) | `.apk` (dev client) | `eas build -p android --profile development` |
| `production` | Google Play Store / Apple App Store release | `.aab` (Android) / `.ipa` (iOS) | `eas build -p android --profile production` |

### 5.4 Triggering builds

**Android installable APK (easiest for testing on a real Android device):**

```powershell
cd mobile
eas build -p android --profile preview
```

**Android Play Store bundle (`.aab`):**

```powershell
cd mobile
eas build -p android --profile production
```

**iOS build** *(requires an active Apple Developer account)*:

```powershell
cd mobile
eas build -p ios --profile preview
```

**Verify lockfile before pushing a build** (catches `npm ci` mismatches locally in seconds):

```powershell
cd mobile
npm ci --include=dev --dry-run
```

When the build completes, EAS outputs a QR code and download URL to install the binary directly on your device.

### 5.5 Over-the-Air (OTA) JS Updates with EAS Update

`expo-updates` is configured with `runtimeVersion: { policy: "appVersion" }` and matching channels (`development`, `preview`, `production`).

1. **One-time APK build** (only needed initially so the installed app includes the native `expo-updates` module, or whenever native dependencies / `app.json` native config / SDK version change):
   ```powershell
   cd mobile
   eas build -p android --profile preview
   ```
2. **Subsequent JavaScript / UI / logic changes** — push over-the-air in ~30 seconds without rebuilding or reinstalling:
   ```powershell
   cd mobile
   # Push to installed preview APK builds
   eas update --branch preview --message "Describe your JS/UI change"

   # Push to production builds
   eas update --branch production --message "Describe your release patch"
   ```

The installed app automatically fetches the new JS bundle on next launch.

---

## 6. Building Locally Without EAS (Optional)

### Android (Windows / macOS / Linux with Android Studio & JDK 17)

```powershell
cd mobile
npx expo prebuild --platform android
npx expo run:android --variant release
```

Or open `mobile/android` in Android Studio and use **Build → Generate Signed Bundle / APK**.

### iOS (macOS + Xcode only)

```bash
cd mobile
npx expo prebuild --platform ios
npx expo run:ios --configuration Release
```

*(Note: Do not commit the generated `mobile/android/` or `mobile/ios/` folders unless the project intentionally transitions out of managed CNG/prebuild.)*

---

## 7. Common Troubleshooting

- **`npm ci` fails on EAS Build with `Missing: react-dom@... from lock file`:**
  - Ensure `mobile/.npmrc` contains `legacy-peer-deps=true` and is tracked in Git.
  - Refresh the lockfile and verify locally:
    ```powershell
    cd mobile
    npm install --package-lock-only
    npm ci --include=dev --dry-run
    ```
- **Expo Go warns about Android remote push notifications removed in SDK 53+:**
  - Expected warning from `expo-notifications` in Expo Go. Local scheduled notifications still work in Expo Go; use an EAS `preview` or `development` build for full native notification testing.
- **Android notification sound doesn't change after editing code:**
  - Android 8+ locks a notification channel's sound once created. RemindMe uses dedicated channel IDs (`reminders_default`, `reminders_default_no_vibrate`, `reminders_silent_vibrate`, `reminders_silent`) in `mobile/src/domain/notifications/sound.js`. If you add new custom sounds in the future, always create a new channel ID per sound.
- **Node.js not found in Windows PowerShell:**
  - Prepend `C:\Program Files\nodejs` to `$env:PATH`:
    ```powershell
    $env:PATH = "C:\Program Files\nodejs;" + $env:PATH
    ```

---

## 8. Continuing Development (Next Phases)

Check `CURRENT_STATUS.md` and `docs/06_ROADMAP_AND_PROGRESS.md` for full milestone tracking:

- **Completed (Local-First App):** Foundation, Reminder CRUD, Local Notifications, Actions & Snooze, Recurrence & Repeat-Until, Tasks & Dashboard, Reliability & Diagnostics, UI Design System (Light/Dark/System + 5 tabs + Calendar + Categories + Notification History + Appearance + Sound/Vibration + Local Profile).
- **Upcoming:**
  - **Phase 8:** Optional Accounts & Backend (Laravel REST API + PostgreSQL)
  - **Phase 9:** Cloud Synchronization (outbox, pull cursor, idempotency, conflict resolution)
  - **Phase 10:** Public Release (store metadata, privacy policy, production release checklist)
  - **Optional Native Enhancements (requires Dev/Production Build):** Bundled custom `.wav` notification tones (`notification_sounds_plan.md` Phase B) and Home/Lock-screen native widgets.
