import { buildMonthlyBillsSummary } from '../../src/domain/dashboard/spending';
import { REMINDER_STATUSES } from '../../src/domain/reminders/constants';
import { BILLING_CYCLES, REMINDER_TYPES } from '../../src/domain/reminders/types';

describe('buildMonthlyBillsSummary', () => {
  const now = new Date('2026-12-15T08:00:00.000Z');

  test('returns hasFinancialReminders=false when no bills or subscriptions exist', () => {
    const summary = buildMonthlyBillsSummary(
      [
        {
          id: 'r1',
          title: 'Buy milk',
          status: REMINDER_STATUSES.ACTIVE,
          reminderType: REMINDER_TYPES.GENERAL,
        },
      ],
      [],
      { currencyCode: 'PHP', now }
    );

    expect(summary.hasFinancialReminders).toBe(false);
    expect(summary.activeCount).toBe(0);
    expect(summary.estimatedMonthlyByCurrency).toEqual([]);
  });

  test('computes estimated monthly total and actual paid total using PHP default', () => {
    const reminders = [
      {
        id: 'bill-elec',
        title: 'Electricity Bill',
        status: REMINDER_STATUSES.ACTIVE,
        reminderType: REMINDER_TYPES.BILL,
        dueAtUtc: '2026-12-20T08:00:00.000Z',
        typeMetadata: {
          provider: 'Meralco',
          amount: 3000,
          isVariableAmount: true,
        },
      },
      {
        id: 'sub-netflix',
        title: 'Netflix',
        status: REMINDER_STATUSES.ACTIVE,
        reminderType: REMINDER_TYPES.SUBSCRIPTION,
        dueAtUtc: '2026-12-28T08:00:00.000Z',
        typeMetadata: {
          provider: 'Netflix',
          amount: 549,
          currency: 'PHP',
          billingCycle: BILLING_CYCLES.MONTHLY,
        },
      },
      {
        id: 'sub-yearly',
        title: 'Cloud Backup',
        status: REMINDER_STATUSES.ACTIVE,
        reminderType: REMINDER_TYPES.SUBSCRIPTION,
        dueAtUtc: '2027-03-01T08:00:00.000Z',
        typeMetadata: {
          provider: 'Cloud',
          amount: 1200,
          currency: 'PHP',
          billingCycle: BILLING_CYCLES.YEARLY,
        },
      },
    ];

    const completedOccurrences = [
      {
        id: 'occ-1',
        reminderId: 'bill-elec',
        completedAtUtc: '2026-12-10T09:00:00.000Z',
        completionMetadata: {
          actualAmount: 3420.5,
          currency: 'PHP',
          note: 'Paid via GCash',
        },
      },
      {
        id: 'occ-old',
        reminderId: 'bill-elec',
        completedAtUtc: '2026-11-10T09:00:00.000Z', // Previous month -> ignored
        completionMetadata: {
          actualAmount: 2900,
          currency: 'PHP',
        },
      },
    ];

    const summary = buildMonthlyBillsSummary(reminders, completedOccurrences, {
      currencyCode: 'PHP',
      now,
    });

    expect(summary.hasFinancialReminders).toBe(true);
    expect(summary.activeCount).toBe(3);
    expect(summary.dueThisMonthCount).toBe(2); // elec + netflix (yearly is in March 2027)
    expect(summary.paidThisMonthCount).toBe(1);
    // 3000 + 549 + (1200 / 12) = 3649
    expect(summary.estimatedMonthlyByCurrency).toEqual([
      { currency: 'PHP', total: 3649, formatted: '₱3,649' },
    ]);
    expect(summary.paidThisMonthByCurrency).toEqual([
      { currency: 'PHP', total: 3420.5, formatted: '₱3,420.50' },
    ]);
  });

  test('keeps mixed currencies separated without summing them together', () => {
    const reminders = [
      {
        id: 'r-php',
        title: 'Rent',
        status: REMINDER_STATUSES.ACTIVE,
        reminderType: REMINDER_TYPES.BILL,
        dueAtUtc: '2026-12-25T08:00:00.000Z',
        typeMetadata: { amount: 15000, currency: 'PHP' },
      },
      {
        id: 'r-usd',
        title: 'Domain',
        status: REMINDER_STATUSES.ACTIVE,
        reminderType: REMINDER_TYPES.SUBSCRIPTION,
        dueAtUtc: '2026-12-26T08:00:00.000Z',
        typeMetadata: {
          amount: 12,
          currency: 'USD',
          billingCycle: BILLING_CYCLES.MONTHLY,
        },
      },
    ];

    const summary = buildMonthlyBillsSummary(reminders, [], {
      currencyCode: 'PHP',
      now,
    });

    expect(summary.estimatedMonthlyByCurrency).toEqual([
      { currency: 'PHP', total: 15000, formatted: '₱15,000' },
      { currency: 'USD', total: 12, formatted: '$12' },
    ]);
  });
});
