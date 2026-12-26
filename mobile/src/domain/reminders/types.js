import { DEFAULT_CURRENCY_CODE, formatCurrencyAmount } from '../currency';

export const REMINDER_TYPES = {
  GENERAL: 'general',
  BILL: 'bill',
  SUBSCRIPTION: 'subscription',
  MEDICATION: 'medication',
  BIRTHDAY: 'birthday',
  MAINTENANCE: 'maintenance',
};

export const VALID_REMINDER_TYPES = Object.values(REMINDER_TYPES);

export const REMINDER_TYPE_OPTIONS = [
  {
    value: REMINDER_TYPES.GENERAL,
    label: 'General',
    shortLabel: 'General',
    icon: 'notifications',
    description: 'Standard reminder with date, time, and notes.',
  },
  {
    value: REMINDER_TYPES.BILL,
    label: 'Bill & Utility',
    shortLabel: 'Bill',
    icon: 'receipt_long',
    description: 'Rent, electricity, water, internet, or credit card bills.',
  },
  {
    value: REMINDER_TYPES.SUBSCRIPTION,
    label: 'Subscription',
    shortLabel: 'Subscription',
    icon: 'subscriptions',
    description: 'Netflix, Spotify, cloud storage, or recurring memberships.',
  },
  {
    value: REMINDER_TYPES.MEDICATION,
    label: 'Medication',
    shortLabel: 'Medication',
    icon: 'medication',
    description: 'Dosage instructions and refill tracking.',
  },
  {
    value: REMINDER_TYPES.BIRTHDAY,
    label: 'Birthday & Date',
    shortLabel: 'Birthday',
    icon: 'cake',
    description: 'Birthdays and anniversaries with automatic age/year count.',
  },
  {
    value: REMINDER_TYPES.MAINTENANCE,
    label: 'Maintenance',
    shortLabel: 'Maintenance',
    icon: 'build',
    description: 'Vehicle service, AC cleaning, or home upkeep.',
  },
];

export const REMINDER_TYPE_MAP = Object.fromEntries(
  REMINDER_TYPE_OPTIONS.map((item) => [item.value, item])
);

export const BILLING_CYCLES = {
  WEEKLY: 'weekly',
  MONTHLY: 'monthly',
  QUARTERLY: 'quarterly',
  YEARLY: 'yearly',
  CUSTOM: 'custom',
};

export const BILLING_CYCLE_OPTIONS = [
  { value: BILLING_CYCLES.WEEKLY, label: 'Weekly', shortSuffix: '/wk' },
  { value: BILLING_CYCLES.MONTHLY, label: 'Monthly', shortSuffix: '/mo' },
  { value: BILLING_CYCLES.QUARTERLY, label: 'Quarterly', shortSuffix: '/qtr' },
  { value: BILLING_CYCLES.YEARLY, label: 'Yearly', shortSuffix: '/yr' },
  { value: BILLING_CYCLES.CUSTOM, label: 'Custom', shortSuffix: '' },
];

export const BILLING_CYCLE_MAP = Object.fromEntries(
  BILLING_CYCLE_OPTIONS.map((item) => [item.value, item])
);

export const ADVANCE_NOTICE_OPTIONS = [
  { value: null, label: 'None', shortLabel: 'At due time' },
  { value: 30, label: '30 minutes before', shortLabel: '30m before' },
  { value: 60, label: '1 hour before', shortLabel: '1h before' },
  { value: 1440, label: '1 day before', shortLabel: '1 day before' },
  { value: 4320, label: '3 days before', shortLabel: '3 days before' },
  { value: 10080, label: '1 week before', shortLabel: '1 week before' },
];

export const MAX_ADVANCE_NOTICE_MINUTES = 30 * 24 * 60; // 30 days

export function getReminderTypeInfo(type) {
  return REMINDER_TYPE_MAP[type] ?? REMINDER_TYPE_MAP[REMINDER_TYPES.GENERAL];
}

export function formatAdvanceNoticeLabel(minutes) {
  if (!minutes || minutes <= 0) {
    return null;
  }
  const preset = ADVANCE_NOTICE_OPTIONS.find((opt) => opt.value === minutes);
  if (preset) {
    return preset.label;
  }
  if (minutes % 10080 === 0) {
    const weeks = minutes / 10080;
    return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} before`;
  }
  if (minutes % 1440 === 0) {
    const days = minutes / 1440;
    return `${days} ${days === 1 ? 'day' : 'days'} before`;
  }
  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    return `${hours} ${hours === 1 ? 'hour' : 'hours'} before`;
  }
  return `${minutes} min before`;
}

export function formatAdvanceCountdown(minutes) {
  if (!minutes || minutes <= 0) {
    return 'soon';
  }
  if (minutes % 10080 === 0) {
    const weeks = minutes / 10080;
    return `in ${weeks} ${weeks === 1 ? 'week' : 'weeks'}`;
  }
  if (minutes % 1440 === 0) {
    const days = minutes / 1440;
    return `in ${days} ${days === 1 ? 'day' : 'days'}`;
  }
  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    return `in ${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  }
  return `in ${minutes} min`;
}

export function computeMilestoneYears(originYear, referenceDate = new Date()) {
  if (!originYear || !Number.isInteger(originYear)) {
    return null;
  }
  const targetYear = referenceDate.getFullYear();
  const diff = targetYear - originYear;
  return diff >= 0 ? diff : null;
}

/**
 * Returns a concise single-line highlight string for ReminderCard and notifications.
 */
export function formatReminderTypeSummary(
  reminder,
  globalCurrencyCode = DEFAULT_CURRENCY_CODE,
  now = new Date()
) {
  if (!reminder || !reminder.reminderType || reminder.reminderType === REMINDER_TYPES.GENERAL) {
    return null;
  }

  const meta = reminder.typeMetadata ?? {};
  const currency = meta.currency || globalCurrencyCode || DEFAULT_CURRENCY_CODE;

  switch (reminder.reminderType) {
    case REMINDER_TYPES.BILL: {
      const parts = [];
      const amountLabel = formatCurrencyAmount(meta.amount, currency);
      if (amountLabel) {
        parts.push(meta.isVariableAmount ? `~${amountLabel}` : amountLabel);
      } else if (meta.isVariableAmount) {
        parts.push('Variable amount');
      }
      if (meta.provider) {
        parts.push(meta.provider);
      }
      if (meta.autoPay) {
        parts.push('Auto-pay');
      }
      return parts.length > 0 ? parts.join(' · ') : null;
    }

    case REMINDER_TYPES.SUBSCRIPTION: {
      const parts = [];
      const amountLabel = formatCurrencyAmount(meta.amount, currency);
      const cycleInfo = BILLING_CYCLE_MAP[meta.billingCycle];
      if (amountLabel) {
        parts.push(`${amountLabel}${cycleInfo?.shortSuffix ?? ''}`);
      } else if (cycleInfo) {
        parts.push(cycleInfo.label);
      }
      if (meta.provider && meta.provider.toLowerCase() !== (reminder.title ?? '').toLowerCase()) {
        parts.push(meta.provider);
      }
      if (meta.autoRenew) {
        parts.push('Auto-renew');
      }
      return parts.length > 0 ? parts.join(' · ') : null;
    }

    case REMINDER_TYPES.MEDICATION: {
      const parts = [];
      if (meta.dosage) {
        parts.push(meta.dosage);
      }
      if (meta.instructions) {
        parts.push(meta.instructions);
      }
      if (meta.refillCount !== null && meta.refillCount !== undefined) {
        parts.push(`${meta.refillCount} left`);
      }
      return parts.length > 0 ? parts.join(' · ') : null;
    }

    case REMINDER_TYPES.BIRTHDAY: {
      const parts = [];
      if (meta.personName && meta.personName.toLowerCase() !== (reminder.title ?? '').toLowerCase()) {
        parts.push(meta.personName);
      }
      const refDate = reminder.dueAtUtc ? new Date(reminder.dueAtUtc) : now;
      const years = computeMilestoneYears(
        meta.originYear,
        Number.isNaN(refDate.getTime()) ? now : refDate
      );
      if (years !== null && years > 0) {
        parts.push(meta.eventKind === 'anniversary' ? `${years} yrs` : `Turns ${years}`);
      }
      return parts.length > 0 ? parts.join(' · ') : null;
    }

    case REMINDER_TYPES.MAINTENANCE: {
      const parts = [];
      if (meta.assetName) {
        parts.push(meta.assetName);
      }
      if (meta.intervalNote) {
        parts.push(meta.intervalNote);
      }
      if (meta.serviceProvider) {
        parts.push(meta.serviceProvider);
      }
      return parts.length > 0 ? parts.join(' · ') : null;
    }

    default:
      return null;
  }
}

/**
 * Returns structured label/value rows for the Reminder Detail screen.
 */
export function getReminderTypeDetailRows(
  reminder,
  globalCurrencyCode = DEFAULT_CURRENCY_CODE,
  now = new Date()
) {
  if (!reminder || !reminder.reminderType || reminder.reminderType === REMINDER_TYPES.GENERAL) {
    return [];
  }

  const meta = reminder.typeMetadata ?? {};
  const currency = meta.currency || globalCurrencyCode || DEFAULT_CURRENCY_CODE;
  const rows = [];

  switch (reminder.reminderType) {
    case REMINDER_TYPES.BILL: {
      if (meta.provider) rows.push({ label: 'Biller / Provider', value: meta.provider });
      const amountLabel = formatCurrencyAmount(meta.amount, currency);
      if (amountLabel) {
        rows.push({
          label: meta.isVariableAmount ? 'Estimated amount' : 'Amount',
          value: amountLabel,
        });
      } else if (meta.isVariableAmount) {
        rows.push({ label: 'Amount', value: 'Variable (enter when paying)' });
      }
      if (meta.accountReference) {
        rows.push({ label: 'Account / Ref #', value: meta.accountReference });
      }
      rows.push({ label: 'Auto-pay', value: meta.autoPay ? 'Enabled' : 'Manual payment' });
      break;
    }

    case REMINDER_TYPES.SUBSCRIPTION: {
      if (meta.provider) rows.push({ label: 'Service', value: meta.provider });
      const amountLabel = formatCurrencyAmount(meta.amount, currency);
      if (amountLabel) rows.push({ label: 'Price', value: amountLabel });
      if (meta.billingCycle && BILLING_CYCLE_MAP[meta.billingCycle]) {
        rows.push({ label: 'Billing cycle', value: BILLING_CYCLE_MAP[meta.billingCycle].label });
      }
      rows.push({ label: 'Auto-renew', value: meta.autoRenew ? 'On' : 'Off' });
      if (meta.manageUrl) rows.push({ label: 'Manage / Cancel', value: meta.manageUrl });
      break;
    }

    case REMINDER_TYPES.MEDICATION: {
      if (meta.dosage) rows.push({ label: 'Dosage', value: meta.dosage });
      if (meta.instructions) rows.push({ label: 'Instructions', value: meta.instructions });
      if (meta.refillCount !== null && meta.refillCount !== undefined) {
        rows.push({ label: 'Remaining', value: `${meta.refillCount}` });
      }
      break;
    }

    case REMINDER_TYPES.BIRTHDAY: {
      if (meta.personName) rows.push({ label: 'Person / Event', value: meta.personName });
      if (meta.originYear) {
        const refDate = reminder.dueAtUtc ? new Date(reminder.dueAtUtc) : now;
        const years = computeMilestoneYears(
          meta.originYear,
          Number.isNaN(refDate.getTime()) ? now : refDate
        );
        rows.push({
          label: meta.eventKind === 'anniversary' ? 'Started year' : 'Birth year',
          value:
            years !== null && years > 0
              ? `${meta.originYear} (${meta.eventKind === 'anniversary' ? `${years} years` : `turns ${years}`})`
              : String(meta.originYear),
        });
      }
      break;
    }

    case REMINDER_TYPES.MAINTENANCE: {
      if (meta.assetName) rows.push({ label: 'Item / Vehicle', value: meta.assetName });
      if (meta.intervalNote) rows.push({ label: 'Service interval', value: meta.intervalNote });
      if (meta.serviceProvider) rows.push({ label: 'Shop / Provider', value: meta.serviceProvider });
      break;
    }

    default:
      break;
  }

  return rows;
}
