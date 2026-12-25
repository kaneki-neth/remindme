export const WALKTHROUGH_STEPS = [
  {
    id: 'welcome',
    eyebrow: 'Welcome',
    title: 'Calm, reliable reminders',
    body: 'RemindMe is 100% local-first and offline. Your reminders, tasks, and schedules stay private on your device with no account required.',
    useBrandMark: true,
    icon: 'home',
    highlights: [
      { icon: 'lock', label: 'Private & offline by default' },
      { icon: 'notifications_active', label: 'Works without cloud or sign-in' },
    ],
  },
  {
    id: 'dashboard',
    eyebrow: 'Daily focus',
    title: 'Everything due at a glance',
    body: 'Your Home dashboard groups what matters right now into Overdue, Due today, and Upcoming cards—so you always know what needs attention first.',
    useBrandMark: false,
    icon: 'home',
    highlights: [
      { icon: 'add_alert', label: 'Tap Quick add reminder to schedule in seconds' },
      { icon: 'calendar', label: 'Switch to Calendar or Tasks anytime from the bottom bar' },
    ],
  },
  {
    id: 'actions',
    eyebrow: 'Core workflow',
    title: 'Acknowledge is not Complete',
    body: 'Seeing an alert does not mean the job is done. RemindMe keeps acknowledgment and completion separate so nothing slips through the cracks.',
    useBrandMark: false,
    icon: 'check_circle',
    highlights: [
      { icon: 'visibility', label: 'Acknowledge — marks "I saw it" while keeping it open' },
      { icon: 'snooze', label: 'Remind again — defers the alert for later' },
      { icon: 'check', label: 'Complete — finishes it and advances recurrence' },
    ],
  },
  {
    id: 'recurrence',
    eyebrow: 'Flexible schedules',
    title: 'Smart recurrence & repeat alerts',
    body: 'Repeat reminders on a fixed calendar schedule or based on when you finish. For important items, turn on repeating nudges until you acknowledge or complete.',
    useBrandMark: false,
    icon: 'repeat',
    highlights: [
      { icon: 'event_repeat', label: 'Fixed or completion-based recurrence' },
      { icon: 'autorenew', label: 'Repeat-until-acknowledged or repeat-until-completed' },
    ],
  },
  {
    id: 'customize',
    eyebrow: 'Make it yours',
    title: 'Personalize alerts & theme',
    body: 'Choose custom notification tones, lock-screen preview style, optional full-screen alarm alerts, and Light or Dark mode in Settings.',
    useBrandMark: false,
    icon: 'notifications_active',
    highlights: [
      { icon: 'music_note', label: 'Built-in gentle tones with live preview' },
      { icon: 'settings', label: 'Replay this walkthrough anytime from Settings' },
    ],
  },
];

export function clampStepIndex(index, total = WALKTHROUGH_STEPS.length) {
  if (!Number.isFinite(index) || total <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(Math.trunc(index), total - 1));
}

export function getNextStepIndex(currentIndex, total = WALKTHROUGH_STEPS.length) {
  return clampStepIndex(currentIndex + 1, total);
}

export function getPrevStepIndex(currentIndex, total = WALKTHROUGH_STEPS.length) {
  return clampStepIndex(currentIndex - 1, total);
}

export function isFirstStep(index) {
  return clampStepIndex(index) === 0;
}

export function isLastStep(index, total = WALKTHROUGH_STEPS.length) {
  return total <= 1 || clampStepIndex(index, total) === total - 1;
}
