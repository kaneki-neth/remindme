import { DEFAULT_CURRENCY_CODE } from '../currency';
import { RECURRENCE_FREQUENCIES, RECURRENCE_MODES } from '../recurrence/constants';
import { REMINDER_PRIORITIES } from './constants';
import { BILLING_CYCLES, REMINDER_TYPES } from './types';

export const REMINDER_PRESETS = [
  // Bills & Utilities
  {
    id: 'bill_rent',
    label: 'Rent',
    subtitle: 'Monthly housing payment',
    icon: 'home',
    reminderType: REMINDER_TYPES.BILL,
    categoryName: 'Household',
    priority: REMINDER_PRIORITIES.HIGH,
    advanceNoticeMinutes: 4320, // 3 days
    recurrence: {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.MONTHLY,
      intervalValue: 1,
    },
    typeMetadata: {
      provider: 'Landlord',
      isVariableAmount: false,
      autoPay: false,
    },
  },
  {
    id: 'bill_electricity',
    label: 'Electricity Bill',
    subtitle: 'Monthly variable utility',
    icon: 'receipt_long',
    reminderType: REMINDER_TYPES.BILL,
    categoryName: 'Household',
    priority: REMINDER_PRIORITIES.HIGH,
    advanceNoticeMinutes: 4320,
    recurrence: {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.MONTHLY,
      intervalValue: 1,
    },
    typeMetadata: {
      provider: 'Electric Utility',
      isVariableAmount: true,
      autoPay: false,
    },
  },
  {
    id: 'bill_water',
    label: 'Water Bill',
    subtitle: 'Monthly variable utility',
    icon: 'receipt_long',
    reminderType: REMINDER_TYPES.BILL,
    categoryName: 'Household',
    priority: REMINDER_PRIORITIES.NORMAL,
    advanceNoticeMinutes: 4320,
    recurrence: {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.MONTHLY,
      intervalValue: 1,
    },
    typeMetadata: {
      provider: 'Water Utility',
      isVariableAmount: true,
      autoPay: false,
    },
  },
  {
    id: 'bill_internet',
    label: 'Internet Bill',
    subtitle: 'Monthly fiber / broadband',
    icon: 'receipt_long',
    reminderType: REMINDER_TYPES.BILL,
    categoryName: 'Household',
    priority: REMINDER_PRIORITIES.HIGH,
    advanceNoticeMinutes: 4320,
    recurrence: {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.MONTHLY,
      intervalValue: 1,
    },
    typeMetadata: {
      provider: 'ISP',
      isVariableAmount: false,
      autoPay: false,
    },
  },
  {
    id: 'bill_credit_card',
    label: 'Credit Card Bill',
    subtitle: 'Monthly statement due date',
    icon: 'account_balance_wallet',
    reminderType: REMINDER_TYPES.BILL,
    categoryName: 'Finance',
    priority: REMINDER_PRIORITIES.URGENT,
    advanceNoticeMinutes: 4320,
    recurrence: {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.MONTHLY,
      intervalValue: 1,
    },
    typeMetadata: {
      provider: 'Bank',
      isVariableAmount: true,
      autoPay: false,
    },
  },
  {
    id: 'bill_mobile_plan',
    label: 'Mobile Plan',
    subtitle: 'Monthly postpaid / load',
    icon: 'receipt_long',
    reminderType: REMINDER_TYPES.BILL,
    categoryName: 'Finance',
    priority: REMINDER_PRIORITIES.NORMAL,
    advanceNoticeMinutes: 1440,
    recurrence: {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.MONTHLY,
      intervalValue: 1,
    },
    typeMetadata: {
      provider: 'Mobile Carrier',
      isVariableAmount: false,
      autoPay: false,
    },
  },

  // Subscriptions
  {
    id: 'sub_netflix',
    label: 'Netflix',
    subtitle: 'Monthly streaming subscription',
    icon: 'subscriptions',
    reminderType: REMINDER_TYPES.SUBSCRIPTION,
    categoryName: 'Finance',
    priority: REMINDER_PRIORITIES.NORMAL,
    advanceNoticeMinutes: 4320,
    recurrence: {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.MONTHLY,
      intervalValue: 1,
    },
    typeMetadata: {
      provider: 'Netflix',
      billingCycle: BILLING_CYCLES.MONTHLY,
      autoRenew: true,
    },
  },
  {
    id: 'sub_spotify',
    label: 'Spotify',
    subtitle: 'Monthly music subscription',
    icon: 'music_note',
    reminderType: REMINDER_TYPES.SUBSCRIPTION,
    categoryName: 'Finance',
    priority: REMINDER_PRIORITIES.NORMAL,
    advanceNoticeMinutes: 4320,
    recurrence: {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.MONTHLY,
      intervalValue: 1,
    },
    typeMetadata: {
      provider: 'Spotify',
      billingCycle: BILLING_CYCLES.MONTHLY,
      autoRenew: true,
    },
  },
  {
    id: 'sub_youtube',
    label: 'YouTube Premium',
    subtitle: 'Monthly video & music plan',
    icon: 'subscriptions',
    reminderType: REMINDER_TYPES.SUBSCRIPTION,
    categoryName: 'Finance',
    priority: REMINDER_PRIORITIES.NORMAL,
    advanceNoticeMinutes: 4320,
    recurrence: {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.MONTHLY,
      intervalValue: 1,
    },
    typeMetadata: {
      provider: 'YouTube',
      billingCycle: BILLING_CYCLES.MONTHLY,
      autoRenew: true,
    },
  },
  {
    id: 'sub_cloud_storage',
    label: 'Cloud Storage',
    subtitle: 'iCloud / Google One plan',
    icon: 'subscriptions',
    reminderType: REMINDER_TYPES.SUBSCRIPTION,
    categoryName: 'Finance',
    priority: REMINDER_PRIORITIES.NORMAL,
    advanceNoticeMinutes: 4320,
    recurrence: {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.MONTHLY,
      intervalValue: 1,
    },
    typeMetadata: {
      provider: 'Google One / iCloud',
      billingCycle: BILLING_CYCLES.MONTHLY,
      autoRenew: true,
    },
  },
  {
    id: 'sub_gym',
    label: 'Gym Membership',
    subtitle: 'Monthly fitness membership',
    icon: 'subscriptions',
    reminderType: REMINDER_TYPES.SUBSCRIPTION,
    categoryName: 'Health',
    priority: REMINDER_PRIORITIES.NORMAL,
    advanceNoticeMinutes: 4320,
    recurrence: {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.MONTHLY,
      intervalValue: 1,
    },
    typeMetadata: {
      provider: 'Gym',
      billingCycle: BILLING_CYCLES.MONTHLY,
      autoRenew: true,
    },
  },

  // Medication / Health
  {
    id: 'med_vitamins',
    label: 'Daily Vitamins',
    subtitle: 'Daily health supplement',
    icon: 'medication',
    reminderType: REMINDER_TYPES.MEDICATION,
    categoryName: 'Health',
    priority: REMINDER_PRIORITIES.NORMAL,
    advanceNoticeMinutes: null,
    recurrence: {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.DAILY,
      intervalValue: 1,
    },
    typeMetadata: {
      dosage: '1 tablet',
      instructions: 'After breakfast',
    },
  },
  {
    id: 'med_refill',
    label: 'Prescription Refill',
    subtitle: 'Monthly medication restock',
    icon: 'medication',
    reminderType: REMINDER_TYPES.MEDICATION,
    categoryName: 'Health',
    priority: REMINDER_PRIORITIES.HIGH,
    advanceNoticeMinutes: 4320,
    recurrence: {
      mode: RECURRENCE_MODES.COMPLETION_BASED,
      frequency: RECURRENCE_FREQUENCIES.MONTHLY,
      intervalValue: 1,
    },
    typeMetadata: {
      dosage: '',
      instructions: 'Refill at pharmacy',
    },
  },

  // Birthdays & Anniversaries
  {
    id: 'bday_birthday',
    label: 'Birthday',
    subtitle: 'Yearly celebration with age count',
    icon: 'cake',
    reminderType: REMINDER_TYPES.BIRTHDAY,
    categoryName: 'Personal',
    priority: REMINDER_PRIORITIES.NORMAL,
    advanceNoticeMinutes: 1440, // 1 day before
    recurrence: {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.YEARLY,
      intervalValue: 1,
    },
    typeMetadata: {
      eventKind: 'birthday',
    },
  },
  {
    id: 'bday_anniversary',
    label: 'Anniversary',
    subtitle: 'Yearly milestone reminder',
    icon: 'favorite',
    reminderType: REMINDER_TYPES.BIRTHDAY,
    categoryName: 'Personal',
    priority: REMINDER_PRIORITIES.HIGH,
    advanceNoticeMinutes: 4320,
    recurrence: {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.YEARLY,
      intervalValue: 1,
    },
    typeMetadata: {
      eventKind: 'anniversary',
    },
  },

  // Vehicle & Home Maintenance
  {
    id: 'maint_oil_change',
    label: 'Oil Change',
    subtitle: 'Periodic vehicle maintenance',
    icon: 'build',
    reminderType: REMINDER_TYPES.MAINTENANCE,
    categoryName: 'Household',
    priority: REMINDER_PRIORITIES.NORMAL,
    advanceNoticeMinutes: 10080, // 1 week
    recurrence: {
      mode: RECURRENCE_MODES.COMPLETION_BASED,
      frequency: RECURRENCE_FREQUENCIES.MONTHLY,
      intervalValue: 6,
    },
    typeMetadata: {
      assetName: 'Car / Motorcycle',
      intervalNote: 'Every 5,000 km or 6 months',
    },
  },
  {
    id: 'maint_vehicle_reg',
    label: 'Vehicle Registration',
    subtitle: 'Annual renewal reminder',
    icon: 'build',
    reminderType: REMINDER_TYPES.MAINTENANCE,
    categoryName: 'Finance',
    priority: REMINDER_PRIORITIES.HIGH,
    advanceNoticeMinutes: 10080,
    recurrence: {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.YEARLY,
      intervalValue: 1,
    },
    typeMetadata: {
      assetName: 'Vehicle',
      intervalNote: 'Annual registration renewal',
    },
  },
  {
    id: 'maint_ac_cleaning',
    label: 'AC Cleaning',
    subtitle: 'Quarterly home maintenance',
    icon: 'build',
    reminderType: REMINDER_TYPES.MAINTENANCE,
    categoryName: 'Household',
    priority: REMINDER_PRIORITIES.NORMAL,
    advanceNoticeMinutes: 4320,
    recurrence: {
      mode: RECURRENCE_MODES.COMPLETION_BASED,
      frequency: RECURRENCE_FREQUENCIES.MONTHLY,
      intervalValue: 3,
    },
    typeMetadata: {
      assetName: 'Air Conditioner',
      intervalNote: 'Every 3 months',
    },
  },
];

export function buildInitialValuesFromPreset(
  preset,
  { categories = [], currencyCode = DEFAULT_CURRENCY_CODE } = {}
) {
  if (!preset) {
    return null;
  }

  const matchedCategory = preset.categoryName
    ? categories.find(
        (cat) => cat.name?.toLowerCase() === preset.categoryName.toLowerCase()
      )
    : null;

  const isFinancial =
    preset.reminderType === REMINDER_TYPES.BILL ||
    preset.reminderType === REMINDER_TYPES.SUBSCRIPTION;

  const typeMetadata = {
    ...(preset.typeMetadata ?? {}),
    ...(isFinancial ? { currency: currencyCode || DEFAULT_CURRENCY_CODE } : {}),
  };

  return {
    title: preset.label,
    reminderType: preset.reminderType,
    priority: preset.priority ?? REMINDER_PRIORITIES.NORMAL,
    categoryId: matchedCategory?.id ?? null,
    advanceNoticeMinutes: preset.advanceNoticeMinutes ?? null,
    recurrence: preset.recurrence ? { ...preset.recurrence } : null,
    typeMetadata,
  };
}
