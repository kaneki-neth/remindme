import { REMINDER_STATUSES } from '../reminders/constants';
import { OPEN_TASK_STATUSES, TASK_STATUSES } from '../tasks/constants';

export const DEFAULT_RECENT_DAYS = 7;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function endOfLocalDay(date) {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    23,
    59,
    59,
    999
  );
}

function matchesFilters(item, { categoryId, priority }) {
  if (categoryId && item.categoryId !== categoryId) {
    return false;
  }
  if (priority && item.priority !== priority) {
    return false;
  }
  return true;
}

function toDashboardItem(raw, itemType) {
  return {
    itemType,
    id: raw.id,
    title: raw.title,
    description: raw.description ?? null,
    status: raw.status,
    priority: raw.priority,
    categoryId: raw.categoryId ?? null,
    categoryName: raw.categoryName ?? null,
    dueAtUtc: raw.dueAtUtc ?? null,
    completedAtUtc: raw.completedAtUtc ?? (raw.status === 'completed' ? raw.updatedAtUtc : null),
    updatedAtUtc: raw.updatedAtUtc,
    raw,
  };
}

function sortByDueAsc(a, b) {
  if (a.dueAtUtc && b.dueAtUtc) {
    return new Date(a.dueAtUtc).getTime() - new Date(b.dueAtUtc).getTime();
  }
  if (a.dueAtUtc) {
    return -1;
  }
  if (b.dueAtUtc) {
    return 1;
  }
  return a.title.localeCompare(b.title);
}

function sortByCompletedDesc(a, b) {
  const aMs = a.completedAtUtc ? new Date(a.completedAtUtc).getTime() : 0;
  const bMs = b.completedAtUtc ? new Date(b.completedAtUtc).getTime() : 0;
  return bMs - aMs;
}

/**
 * Organizes reminders and tasks into Dashboard sections:
 * - overdue: active reminders / open tasks with dueAtUtc < now
 * - today: active reminders / open tasks due between now and end of local today
 * - upcoming: active reminders / open tasks due after today (or without due date)
 * - recentlyCompleted: completed reminders / tasks finished within the last `recentDays`
 */
export function buildDashboardSections({
  reminders = [],
  tasks = [],
  now = new Date(),
  recentDays = DEFAULT_RECENT_DAYS,
  categoryId = null,
  priority = null,
} = {}) {
  const nowMs = now.getTime();
  const todayEndMs = endOfLocalDay(now).getTime();
  const recentCutoffMs = nowMs - recentDays * MS_PER_DAY;

  const overdue = [];
  const today = [];
  const upcoming = [];
  const recentlyCompleted = [];

  const allItems = [
    ...reminders.map((r) => toDashboardItem(r, 'reminder')),
    ...tasks.map((t) => toDashboardItem(t, 'task')),
  ];

  for (const item of allItems) {
    if (!matchesFilters(item, { categoryId, priority })) {
      continue;
    }

    const isCompleted =
      (item.itemType === 'reminder' && item.status === REMINDER_STATUSES.COMPLETED) ||
      (item.itemType === 'task' && item.status === TASK_STATUSES.COMPLETED);

    if (isCompleted) {
      const doneMs = item.completedAtUtc ? new Date(item.completedAtUtc).getTime() : NaN;
      if (!Number.isNaN(doneMs) && doneMs >= recentCutoffMs && doneMs <= nowMs + MS_PER_DAY) {
        recentlyCompleted.push(item);
      }
      continue;
    }

    const isOpen =
      (item.itemType === 'reminder' && item.status === REMINDER_STATUSES.ACTIVE) ||
      (item.itemType === 'task' && OPEN_TASK_STATUSES.includes(item.status));

    if (!isOpen) {
      continue;
    }

    if (!item.dueAtUtc) {
      upcoming.push(item);
      continue;
    }

    const dueMs = new Date(item.dueAtUtc).getTime();
    if (Number.isNaN(dueMs)) {
      upcoming.push(item);
    } else if (dueMs < nowMs) {
      overdue.push(item);
    } else if (dueMs <= todayEndMs) {
      today.push(item);
    } else {
      upcoming.push(item);
    }
  }

  overdue.sort(sortByDueAsc);
  today.sort(sortByDueAsc);
  upcoming.sort(sortByDueAsc);
  recentlyCompleted.sort(sortByCompletedDesc);

  return {
    overdue,
    today,
    upcoming,
    recentlyCompleted,
    counts: {
      overdue: overdue.length,
      today: today.length,
      upcoming: upcoming.length,
      recentlyCompleted: recentlyCompleted.length,
    },
  };
}
