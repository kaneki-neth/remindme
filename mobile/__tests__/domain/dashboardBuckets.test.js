import { buildDashboardSections } from '../../src/domain/dashboard/buckets';
import { REMINDER_STATUSES } from '../../src/domain/reminders/constants';
import { TASK_STATUSES } from '../../src/domain/tasks/constants';

describe('dashboard bucketing and filtering', () => {
  const now = new Date(2026, 11, 24, 12, 0, 0, 0); // Dec 24, 2026 12:00 local

  const reminders = [
    {
      id: 'rem-overdue',
      title: 'Overdue bill',
      status: REMINDER_STATUSES.ACTIVE,
      priority: 'urgent',
      categoryId: 'cat-bills',
      categoryName: 'Bills',
      dueAtUtc: new Date(2026, 11, 24, 9, 0, 0, 0).toISOString(),
      updatedAtUtc: now.toISOString(),
    },
    {
      id: 'rem-today',
      title: 'Call dentist',
      status: REMINDER_STATUSES.ACTIVE,
      priority: 'high',
      categoryId: 'cat-health',
      categoryName: 'Health',
      dueAtUtc: new Date(2026, 11, 24, 16, 0, 0, 0).toISOString(),
      updatedAtUtc: now.toISOString(),
    },
    {
      id: 'rem-completed-recent',
      title: 'Morning meds',
      status: REMINDER_STATUSES.COMPLETED,
      priority: 'normal',
      categoryId: 'cat-health',
      categoryName: 'Health',
      dueAtUtc: new Date(2026, 11, 23, 8, 0, 0, 0).toISOString(),
      updatedAtUtc: new Date(2026, 11, 23, 8, 5, 0, 0).toISOString(),
    },
    {
      id: 'rem-completed-old',
      title: 'Old completed',
      status: REMINDER_STATUSES.COMPLETED,
      priority: 'low',
      categoryId: null,
      dueAtUtc: new Date(2026, 11, 1, 8, 0, 0, 0).toISOString(),
      updatedAtUtc: new Date(2026, 11, 1, 8, 5, 0, 0).toISOString(),
    },
  ];

  const tasks = [
    {
      id: 'task-upcoming',
      title: 'Book flights',
      status: TASK_STATUSES.IN_PROGRESS,
      priority: 'normal',
      categoryId: 'cat-personal',
      categoryName: 'Personal',
      dueAtUtc: new Date(2026, 11, 26, 10, 0, 0, 0).toISOString(),
      completedAtUtc: null,
      updatedAtUtc: now.toISOString(),
    },
    {
      id: 'task-nodue',
      title: 'Clean garage',
      status: TASK_STATUSES.PENDING,
      priority: 'low',
      categoryId: 'cat-personal',
      categoryName: 'Personal',
      dueAtUtc: null,
      completedAtUtc: null,
      updatedAtUtc: now.toISOString(),
    },
    {
      id: 'task-completed-recent',
      title: 'Submit report',
      status: TASK_STATUSES.COMPLETED,
      priority: 'high',
      categoryId: 'cat-work',
      categoryName: 'Work',
      dueAtUtc: null,
      completedAtUtc: new Date(2026, 11, 24, 10, 0, 0, 0).toISOString(),
      updatedAtUtc: new Date(2026, 11, 24, 10, 0, 0, 0).toISOString(),
    },
  ];

  test('buckets reminders and tasks into overdue, today, upcoming, and recentlyCompleted', () => {
    const sections = buildDashboardSections({ reminders, tasks, now });

    expect(sections.overdue.map((i) => i.id)).toEqual(['rem-overdue']);
    expect(sections.today.map((i) => i.id)).toEqual(['rem-today']);
    expect(sections.upcoming.map((i) => i.id)).toEqual(['task-upcoming', 'task-nodue']);
    expect(sections.recentlyCompleted.map((i) => i.id)).toEqual([
      'task-completed-recent',
      'rem-completed-recent',
    ]);
  });

  test('filters sections by categoryId and priority', () => {
    const healthOnly = buildDashboardSections({
      reminders,
      tasks,
      now,
      categoryId: 'cat-health',
    });
    expect(healthOnly.today.map((i) => i.id)).toEqual(['rem-today']);
    expect(healthOnly.recentlyCompleted.map((i) => i.id)).toEqual(['rem-completed-recent']);
    expect(healthOnly.overdue).toHaveLength(0);
    expect(healthOnly.upcoming).toHaveLength(0);

    const highPriorityOnly = buildDashboardSections({
      reminders,
      tasks,
      now,
      priority: 'high',
    });
    expect(highPriorityOnly.today.map((i) => i.id)).toEqual(['rem-today']);
    expect(highPriorityOnly.recentlyCompleted.map((i) => i.id)).toEqual([
      'task-completed-recent',
    ]);
  });
});
