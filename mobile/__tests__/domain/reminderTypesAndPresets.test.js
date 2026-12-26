import {
  DEFAULT_CURRENCY_CODE,
  formatCurrencyAmount,
  normalizeCurrencyCode,
} from '../../src/domain/currency';
import {
  buildInitialValuesFromPreset,
  REMINDER_PRESETS,
} from '../../src/domain/reminders/presets';
import {
  formatAdvanceNoticeLabel,
  formatReminderTypeSummary,
  getReminderTypeDetailRows,
  REMINDER_TYPES,
} from '../../src/domain/reminders/types';
import {
  getGlobalCurrencyPreference,
  setGlobalCurrencyPreference,
} from '../../src/features/settings/currency';

function createMetaDb() {
  const store = new Map();
  return {
    runAsync: jest.fn(async (_sql, params) => {
      const [key, value, updatedAt] = params;
      store.set(key, { key, value, updated_at_utc: updatedAt });
      return { changes: 1 };
    }),
    getFirstAsync: jest.fn(async (_sql, params) => store.get(params[0]) ?? null),
  };
}

describe('currency domain and global preference', () => {
  test('defaults to PHP and formats amounts cleanly', () => {
    expect(DEFAULT_CURRENCY_CODE).toBe('PHP');
    expect(normalizeCurrencyCode('invalid')).toBe('PHP');
    expect(normalizeCurrencyCode('usd')).toBe('USD');
    expect(formatCurrencyAmount(549, 'PHP')).toBe('₱549');
    expect(formatCurrencyAmount(3250.5, 'PHP')).toBe('₱3,250.50');
    expect(formatCurrencyAmount(19.99, 'USD')).toBe('$19.99');
    expect(formatCurrencyAmount(1500, 'JPY')).toBe('¥1,500');
  });

  test('persists global currency preference in app_meta with PHP default', async () => {
    const db = createMetaDb();
    expect(await getGlobalCurrencyPreference(db)).toBe('PHP');
    await setGlobalCurrencyPreference(db, 'USD');
    expect(await getGlobalCurrencyPreference(db)).toBe('USD');
  });
});

describe('reminder types and presets', () => {
  test('formats summaries for specialized reminder types', () => {
    expect(
      formatReminderTypeSummary(
        {
          title: 'Netflix',
          reminderType: REMINDER_TYPES.SUBSCRIPTION,
          typeMetadata: {
            provider: 'Netflix',
            amount: 549,
            billingCycle: 'monthly',
            autoRenew: true,
          },
        },
        'PHP'
      )
    ).toBe('₱549/mo · Auto-renew');

    expect(
      formatReminderTypeSummary(
        {
          title: 'Electricity Bill',
          reminderType: REMINDER_TYPES.BILL,
          typeMetadata: {
            provider: 'Meralco',
            amount: 3200,
            isVariableAmount: true,
            autoPay: false,
          },
        },
        'PHP'
      )
    ).toBe('~₱3,200 · Meralco');

    expect(
      formatReminderTypeSummary(
        {
          title: "Mom's Birthday",
          reminderType: REMINDER_TYPES.BIRTHDAY,
          dueAtUtc: '2026-08-15T08:00:00.000Z',
          typeMetadata: {
            personName: 'Mom',
            originYear: 1970,
            eventKind: 'birthday',
          },
        },
        'PHP'
      )
    ).toBe('Mom · Turns 56');
  });

  test('builds detail rows and advance notice labels', () => {
    const rows = getReminderTypeDetailRows(
      {
        title: 'Electricity Bill',
        reminderType: REMINDER_TYPES.BILL,
        typeMetadata: {
          provider: 'Meralco',
          amount: 3200,
          isVariableAmount: true,
          accountReference: 'CAN-9912',
          autoPay: false,
        },
      },
      'PHP'
    );
    expect(rows).toEqual([
      { label: 'Biller / Provider', value: 'Meralco' },
      { label: 'Estimated amount', value: '₱3,200' },
      { label: 'Account / Ref #', value: 'CAN-9912' },
      { label: 'Auto-pay', value: 'Manual payment' },
    ]);

    expect(formatAdvanceNoticeLabel(4320)).toBe('3 days before');
    expect(formatAdvanceNoticeLabel(10080)).toBe('1 week before');
  });

  test('builds initial values from a quick preset with matched category and global currency', () => {
    const netflix = REMINDER_PRESETS.find((p) => p.id === 'sub_netflix');
    const values = buildInitialValuesFromPreset(netflix, {
      categories: [{ id: 'cat-fin', name: 'Finance' }],
      currencyCode: 'PHP',
    });

    expect(values.title).toBe('Netflix');
    expect(values.reminderType).toBe(REMINDER_TYPES.SUBSCRIPTION);
    expect(values.categoryId).toBe('cat-fin');
    expect(values.advanceNoticeMinutes).toBe(4320);
    expect(values.typeMetadata.currency).toBe('PHP');
    expect(values.recurrence.frequency).toBe('monthly');
  });
});
