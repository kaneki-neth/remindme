# 07 – AI Agent Development Guide

## 1. Role of the AI agent

The AI coding agent is an implementation assistant, not the product owner.

The human product owner:
- Controls scope and priorities.
- Approves architecture and data-model changes.
- Resolves unclear product behavior.
- Reviews implementation and test evidence.
- Decides when a phase is complete.

The agent:
- Inspects the repository.
- Explains its proposed approach.
- Implements only approved work.
- Tests its changes.
- Reports limitations and decisions needed.

## 2. Mandatory rules

1. Work on one approved phase or subtask at a time.
2. Read relevant files in `docs/` before planning.
3. Inspect the existing repository before proposing changes.
4. Do not assume the repository is empty.
5. Do not make broad changes outside the approved scope.
6. Do not introduce TypeScript; use JavaScript unless explicitly approved.
7. Do not add dependencies without explaining why and checking compatibility.
8. Do not implement future phases opportunistically.
9. Do not invent unresolved business rules.
10. Stop and ask before destructive migrations, major architecture changes, or changes to reminder lifecycle semantics.
11. Do not claim tests pass unless they were actually executed.
12. Keep local reminders independent from backend availability.
13. Keep notification-library calls behind the notification adapter.
14. Do not claim that the OS guarantees exact notification delivery.

## 3. Required workflow

### Step A – Inspect
Report:
- Current branch and working tree state.
- Existing framework and package versions.
- Current folder structure.
- Existing screens, database, and notification code.
- Existing tests and test commands.
- Relevant documentation reviewed.

Do not overwrite or discard uncommitted user changes.

### Step B – Plan
Before coding, provide:
- Goal and scope.
- Proposed implementation steps.
- Files to add/change.
- Dependencies to add/remove and why.
- Database or migration changes.
- Platform-specific considerations.
- Tests to write/run.
- Risks and assumptions.
- Questions requiring owner decisions.

### Step C – Wait for approval
Do not start implementation until the product owner approves the plan when the task involves multiple files, schema changes, notification behavior, security, or architecture.

### Step D – Implement
- Keep changes small and cohesive.
- Follow existing project conventions.
- Use JavaScript.
- Add tests for business rules.
- Keep UI separate from domain logic.
- Preserve local-first behavior.
- Avoid unnecessary abstractions.

### Step E – Verify
Run the relevant tests and checks. Report exact commands and actual output summaries.

For mobile notification work, distinguish:
- Automated tests.
- Simulator/emulator tests.
- Physical-device tests.
- Platform behavior that cannot be fully tested in the current environment.

### Step F – Report and stop
At the end, report:
- What was implemented.
- Files changed.
- Dependencies changed.
- Database changes.
- Tests executed and results.
- Manual verification still required.
- Known issues and limitations.
- Decisions needed from the owner.
- Recommended next small task.

Then stop. Do not continue into the next phase automatically.

## 4. Stop-and-ask conditions

Stop and ask the product owner if:
- A requirement is ambiguous.
- A proposed change alters acknowledgment/completion behavior.
- Recurrence semantics are unclear.
- Notification behavior differs between Android and iOS.
- A dependency requires a native configuration change with project-wide impact.
- A migration may delete or transform user data.
- A change would make local reminders depend on the backend.
- Security or privacy implications are unclear.
- The implementation requires changing a finalized product decision.

## 5. Testing expectations

Depending on the phase, include:
- Unit tests for recurrence calculations and state transitions.
- Repository/database tests.
- Component or screen tests where valuable.
- Notification adapter tests with a mock implementation.
- Integration tests for scheduling reconciliation.
- Real-device verification for platform notification behavior.
- Future API authorization and sync idempotency tests.

Critical scenarios include:
- Acknowledge does not complete.
- Complete cancels the correct future notifications.
- Snooze does not corrupt recurrence.
- Duplicate notification actions do not create duplicate state changes.
- Editing a reminder cancels obsolete OS notifications.
- Local reminder behavior works without network.
- App restart does not lose reminder records.
- Sync failure in a future phase does not stop local reminders.

## 6. Prompt template – start a phase

Use this prompt and replace the phase number:

```text
We are working on RemindMe. Read README.md and the relevant documentation
in docs/ before doing anything.

We are starting Phase [NUMBER] from docs/06_ROADMAP_AND_PROGRESS.md.

First inspect the repository and report the current implementation state.
Do not modify files yet.

Then prepare a detailed but focused implementation plan:
- Scope and acceptance criteria
- Files to add/change
- Dependencies and reasons
- Database changes
- Android/iOS considerations
- Tests and manual verification
- Risks, assumptions, and questions

Use JavaScript, not TypeScript.
Do not implement future phases.
Wait for my approval before coding.
```

## 7. Prompt template – implementation approval

```text
I approve the proposed plan with these notes:
[INSERT NOTES]

Implement only the approved scope. Do not expand into later phases.
Keep changes small and explain important decisions.
Run the relevant tests and report exact commands and results.
Do not claim a test passed unless it was executed.
At the end, summarize changed files, known issues, manual checks,
and decisions needed. Stop for my review.
```

## 8. Prompt template – review and progress update

```text
Review the implementation against the phase acceptance criteria in docs/.
Do not change code yet.

Report:
- Which criteria are met and the evidence
- Which criteria are not met
- Tests actually executed and results
- Manual Android/iOS checks still required
- Bugs, risks, and technical debt
- Whether this is READY FOR REVIEW or still IN PROGRESS

Suggest updates to docs/06_ROADMAP_AND_PROGRESS.md, but do not mark
the phase DONE until I approve it.
```

## 9. Code quality expectations

- Prefer simple, readable JavaScript.
- Use meaningful names.
- Validate data at application boundaries.
- Use transactions for related database updates.
- Keep timestamps and timezone handling explicit.
- Handle notification scheduling failures.
- Avoid duplicated scheduling logic.
- Avoid storing critical data only in Zustand or component state.
- Document non-obvious platform workarounds.
- Keep secrets out of source control.

## 10. Definition of done

A task is done only when:
- Approved scope is implemented.
- Acceptance criteria are checked.
- Relevant tests are executed.
- Platform-specific manual checks are reported.
- No unexplained out-of-scope changes remain.
- Documentation/progress tracker is updated after owner review.
