export const TOUR_MODAL_ROUTES = new Set(['/reminders/new', '/tasks/new']);

export const TOUR_STEPS = [
  {
    id: 'welcome',
    route: '/(tabs)',
    targetId: null,
    eyebrow: 'Welcome to RemindMe',
    title: 'Let’s take a quick interactive tour',
    body: 'I’ll walk you through every button and field step by step—showing how Reminders and Tasks work. Everything stays 100% private and offline on your device.',
    useBrandMark: true,
    icon: 'home',
  },
  {
    id: 'dashboard-greeting',
    route: '/(tabs)',
    targetId: 'dashboard-greeting',
    eyebrow: 'Home · Profile',
    title: 'Your personal greeting',
    body: 'Tap your greeting or the R mark anytime to add your name so RemindMe greets you personally.',
    icon: 'person',
  },
  {
    id: 'dashboard-kpi',
    route: '/(tabs)',
    targetId: 'dashboard-kpi',
    eyebrow: 'Home · Overview',
    title: 'See what needs attention first',
    body: 'Overdue shows missed reminders, Due today shows what is left today, and Upcoming shows future items. Tap any card to jump straight to that list.',
    icon: 'home',
  },
  {
    id: 'dashboard-quick-add',
    route: '/(tabs)',
    targetId: 'dashboard-quick-add',
    eyebrow: 'Home · Create',
    title: 'Quick add a reminder',
    body: 'Tap this button whenever you want to create a new reminder. Tap Next and I’ll open the New reminder screen for you!',
    icon: 'add_alert',
  },
  {
    id: 'reminder-title',
    route: '/reminders/new',
    targetId: 'reminder-form-title',
    scrollId: 'reminder-form-scroll',
    eyebrow: 'New reminder · Step 1',
    title: 'Give your reminder a title',
    body: 'Type what you want to remember—like “Take vitamins” or “Pay electricity bill”. This is the only required field.',
    icon: 'edit',
  },
  {
    id: 'reminder-description',
    route: '/reminders/new',
    targetId: 'reminder-form-description',
    scrollId: 'reminder-form-scroll',
    eyebrow: 'New reminder · Step 2',
    title: 'Add optional notes',
    body: 'Need extra context like an account number, address, or short checklist? Drop it here so it’s waiting when the alert fires.',
    icon: 'info',
  },
  {
    id: 'reminder-datetime',
    route: '/reminders/new',
    targetId: 'reminder-form-datetime',
    scrollId: 'reminder-form-scroll',
    eyebrow: 'New reminder · Step 3',
    title: 'Pick the date and time',
    body: 'Tap Date and Time to choose exactly when RemindMe should notify you. You can clear it anytime if you just want an unscheduled note.',
    icon: 'schedule',
  },
  {
    id: 'reminder-meta',
    route: '/reminders/new',
    targetId: 'reminder-form-meta',
    scrollId: 'reminder-form-scroll',
    eyebrow: 'New reminder · Step 4',
    title: 'Priority, category & linked task',
    body: 'Mark how important this reminder is, assign a category like Health or Finance, or link it to one of your Tasks.',
    icon: 'label',
  },
  {
    id: 'reminder-notifications',
    route: '/reminders/new',
    targetId: 'reminder-form-notifications',
    scrollId: 'reminder-form-scroll',
    eyebrow: 'New reminder · Step 5',
    title: 'Repeating follow-up alerts',
    body: 'By default it alerts once. Tap here if you want RemindMe to keep nudging you every few minutes until you Acknowledge or Complete it.',
    icon: 'notifications_active',
  },
  {
    id: 'reminder-recurrence',
    route: '/reminders/new',
    targetId: 'reminder-form-recurrence',
    scrollId: 'reminder-form-scroll',
    eyebrow: 'New reminder · Step 6',
    title: 'Recurring schedules',
    body: 'Need it daily, weekly, or monthly? Choose fixed calendar repeats or “after completion” repeats (great for chores like watering plants).',
    icon: 'repeat',
  },
  {
    id: 'reminder-save',
    route: '/reminders/new',
    targetId: 'reminder-form-save',
    eyebrow: 'New reminder · Save',
    title: 'Tap Save when you’re ready',
    body: 'When creating a real reminder, tap Save right here to schedule its alert. Tap Next to continue without saving any test data.',
    icon: 'check',
  },
  {
    id: 'reminders-filters',
    route: '/(tabs)/reminders',
    targetId: 'reminders-filters',
    eyebrow: 'Reminders tab',
    title: 'Filter & act on reminders',
    body: 'Filter by Active alerts, Overdue, Today, Acknowledged, Completed, or Archived. Remember: Acknowledge means “I saw it” (stays open), Remind again snoozes it, and Complete finishes it.',
    icon: 'check_circle',
  },
  {
    id: 'tasks-header',
    route: '/(tabs)/tasks',
    targetId: 'tasks-header',
    eyebrow: 'Tasks tab',
    title: 'How Tasks differ from Reminders',
    body: 'Reminders are timed alerts. Tasks are your to-do checklist (Open → Done) that don’t require an alarm—though you can link reminders to any task.',
    icon: 'task_alt',
  },
  {
    id: 'tasks-add',
    route: '/(tabs)/tasks',
    targetId: 'tasks-add-btn',
    eyebrow: 'Tasks · Create',
    title: 'Create a new task',
    body: 'Tap the + button whenever you want to add a task. Tap Next and I’ll show you the New task form!',
    icon: 'add',
  },
  {
    id: 'task-form',
    route: '/tasks/new',
    targetId: 'task-form-title',
    scrollId: 'task-form-scroll',
    eyebrow: 'New task',
    title: 'Add a task & optional due date',
    body: 'Enter a task title, optional notes, due date, priority, and category, then tap Save. If you set a due date, RemindMe will even offer to attach a reminder for you!',
    icon: 'task_alt',
  },
  {
    id: 'settings-walkthrough',
    route: '/(tabs)/settings',
    targetId: 'settings-walkthrough-row',
    scrollId: 'settings-scroll',
    eyebrow: 'Settings · Replay anytime',
    title: 'Customize & replay this guide',
    body: 'Customize Light/Dark mode, notification tones, privacy previews, and full-screen alarms here. You can replay this interactive tour anytime by tapping App walkthrough!',
    icon: 'settings',
  },
];

export function isModalTourRoute(route) {
  return Boolean(route && TOUR_MODAL_ROUTES.has(route));
}

export function clampTourStepIndex(index, total = TOUR_STEPS.length) {
  if (!Number.isFinite(index) || total <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(Math.trunc(index), total - 1));
}

export function getNextTourStepIndex(currentIndex, total = TOUR_STEPS.length) {
  return clampTourStepIndex(currentIndex + 1, total);
}

export function getPrevTourStepIndex(currentIndex, total = TOUR_STEPS.length) {
  return clampTourStepIndex(currentIndex - 1, total);
}

export function isFirstTourStep(index) {
  return clampTourStepIndex(index) === 0;
}

export function isLastTourStep(index, total = TOUR_STEPS.length) {
  return total <= 1 || clampTourStepIndex(index, total) === total - 1;
}
