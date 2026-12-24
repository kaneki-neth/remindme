# RemindMe – Development Documentation

**Product:** RemindMe  
**Positioning:** Reminder-first personal productivity app  
**Tagline:** Never miss what matters.  
**Status:** Product direction finalized; implementation not yet started.

## Purpose of this documentation

This documentation is the shared source of truth for the developer, the product owner, and any AI coding agent working on RemindMe.

The project must be built incrementally. An agent must not attempt to implement the entire application in one pass.

## Product decisions (finalized)

| Area | Decision |
|---|---|
| Platforms | Android and iOS |
| Language | JavaScript; do not introduce TypeScript without approval |
| Mobile framework | React Native + Expo |
| Data strategy | Local-first, cloud synchronization later |
| Core behavior | Reminders and notifications are the primary product feature |
| Notification repetition | Configurable per reminder |
| Acknowledgment vs completion | Separate actions and states |
| Recurrence | Fixed-schedule and completion-based, configurable per reminder |
| Lock-screen privacy | Private by default; hide sensitive reminder details |
| Account requirement | Optional; local use without account, sign-in for cloud sync |
| Backend | Laravel REST API, introduced in a later phase |
| Local database | SQLite |
| Cloud database | PostgreSQL |
| Initial audience | Personal use, designed to support a future public release |

## Recommended reading order

1. `01_PRODUCT_REQUIREMENTS.md` – what the product must do.
2. `02_SYSTEM_ARCHITECTURE.md` – how the app is structured.
3. `03_DATA_MODEL.md` – core records and relationships.
4. `04_NOTIFICATION_ENGINE.md` – the most important technical subsystem.
5. `05_OFFLINE_AND_CLOUD_SYNC.md` – local-first behavior and future synchronization.
6. `06_ROADMAP_AND_PROGRESS.md` – phase-by-phase delivery and progress tracking.
7. `07_AI_AGENT_GUIDE.md` – rules for AI-assisted development.
8. `08_RELIABILITY_AND_DEVICE_MATRIX.md` – real-device notification reliability test matrix.
9. `09_DEVELOPER_AND_BUILD_GUIDE.md` – developer onboarding, local dev, testing, and EAS/local build commands.

## How to use these files

- Keep this `docs/` directory in the project repository.
- Read the product and architecture documents before implementation.
- At the start of each phase, ask the agent to inspect the repository and prepare a plan.
- Approve the plan before allowing code changes.
- Work on one phase or approved subtask at a time.
- Update the progress tracker after each reviewed milestone.
- If a product rule is unclear, stop and ask instead of inventing behavior.

## Scope boundary

The first release should prove that local reminders can be created, scheduled, acted upon, and retained reliably. Cloud accounts, cross-device sync, remote push, and advanced features come later.

The app must not depend on a server or internet connection to create and trigger a normal local reminder.
