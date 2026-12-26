import {
  DEFAULT_CURRENCY_CODE,
  formatCurrencyAmount,
  normalizeCurrencyCode,
} from '../currency';
import { REMINDER_STATUSES } from '../reminders/constants';
import { BILLING_CYCLES, REMINDER_TYPES } from '../reminders/types';

export function isFinancialReminder(reminder) {
  return (
    reminder?.reminderType === REMINDER_TYPES.BILL ||
    reminder?.reminderType === REMINDER_TYPES.SUBSCRIPTION
  );
}

export function getMonthUtcBounds(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0, 0);
  return {
    startUtc: start.toISOString(),
    endUtc: end.toISOString(),
  };
}

function toMonthlyEquivalent(amount, billingCycle) {
  if (!Number.isFinite(amount) || amount <= 0) {
    return 0;
  }
  switch (billingCycle) {
    case BILLING_CYCLES.WEEKLY:
      return amount * 4;
    case BILLING_CYCLES.QUARTERLY:
      return amount / 3;
    case BILLING_CYCLES.YEARLY:
      return amount / 12;
    case BILLING_CYCLES.MONTHLY:
    default:
      return amount;
  }
}

function mapTotalsToArray(totalsMap) {
  return Array.from(totalsMap.entries())
    .filter(([, total]) => total > 0)
    .map(([currency, total]) => {
      const rounded = Math.round(total * 100) / 100;
      return {
        currency,
        total: rounded,
        formatted: formatCurrencyAmount(rounded, currency),
      };
    });
}

/**
 * Summarizes monthly bills & subscriptions for the Dashboard.
 * Groups totals by currency so mixed-currency reminders are never summed together.
 */
export function buildMonthlyBillsSummary(
  reminders = [],
  completedOccurrencesThisMonth = [],
  { currencyCode = DEFAULT_CURRENCY_CODE, now = new Date() } = {}
) {
  const defaultCurrency = normalizeCurrencyCode(currencyCode);
  const financialReminders = reminders.filter(
    (r) =>
      isFinancialReminder(r) &&
      r.status !== REMINDER_STATUSES.ARCHIVED &&
      r.status !== REMINDER_STATUSES.CANCELLED
  );

  if (financialReminders.length === 0) {
    return {
      hasFinancialReminders: false,
      activeCount: 0,
      dueThisMonthCount: 0,
      paidThisMonthCount: 0,
      estimatedMonthlyByCurrency: [],
      paidThisMonthByCurrency: [],
    };
  }

  const { startUtc, endUtc } = getMonthUtcBounds(now);
  const monthStartMs = new Date(startUtc).getTime();
  const monthEndMs = new Date(endUtc).getTime();

  const reminderById = new Map(financialReminders.map((r) => [r.id, r]));
  const activeFinancial = financialReminders.filter(
    (r) => r.status === REMINDER_STATUSES.ACTIVE
  );

  let dueThisMonthCount = 0;
  const estimatedByCurrency = new Map();

  for (const r of activeFinancial) {
    const meta = r.typeMetadata ?? {};
    const currency = normalizeCurrencyCode(meta.currency || defaultCurrency);

    if (r.dueAtUtc) {
      const dueMs = new Date(r.dueAtUtc).getTime();
      // Count anything due before the end of this month (includes overdue unpaid bills)
      if (!Number.isNaN(dueMs) && dueMs < monthEndMs) {
        dueThisMonthCount += 1;
      }
    }

    const numericAmount = Number(meta.amount);
    if (Number.isFinite(numericAmount) && numericAmount > 0) {
      const monthly =
        r.reminderType === REMINDER_TYPES.SUBSCRIPTION
          ? toMonthlyEquivalent(numericAmount, meta.billingCycle)
          : numericAmount;
      estimatedByCurrency.set(
        currency,
        (estimatedByCurrency.get(currency) ?? 0) + monthly
      );
    }
  }

  const paidByCurrency = new Map();
  let paidThisMonthCount = 0;

  for (const occ of completedOccurrencesThisMonth) {
    const reminder = reminderById.get(occ.reminderId);
    if (!reminder) {
      continue;
    }
    if (!occ.completedAtUtc) {
      continue;
    }
    const completedMs = new Date(occ.completedAtUtc).getTime();
    if (Number.isNaN(completedMs) || completedMs < monthStartMs || completedMs >= monthEndMs) {
      continue;
    }

    paidThisMonthCount += 1;
    const occMeta = occ.completionMetadata ?? {};
    const remMeta = reminder.typeMetadata ?? {};
    const currency = normalizeCurrencyCode(
      occMeta.currency || remMeta.currency || defaultCurrency
    );
    const rawAmount =
      occMeta.actualAmount !== null && occMeta.actualAmount !== undefined
        ? occMeta.actualAmount
        : remMeta.amount;
    const numericAmount = Number(rawAmount);
    if (Number.isFinite(numericAmount) && numericAmount > 0) {
      paidByCurrency.set(
        currency,
        (paidByCurrency.get(currency) ?? 0) + numericAmount
      );
    }
  }

  return {
    hasFinancialReminders: true,
    activeCount: activeFinancial.length,
    dueThisMonthCount,
    paidThisMonthCount,
    estimatedMonthlyByCurrency: mapTotalsToArray(estimatedByCurrency),
    paidThisMonthByCurrency: mapTotalsToArray(paidByCurrency),
  };
}
