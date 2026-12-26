import { getDeviceTimezoneId, toUtcIsoString } from '../../utils/datetime';
import { normalizeCurrencyCode } from '../currency';
import {
  REMINDER_PRIORITIES,
  VALID_REMINDER_PRIORITIES,
} from './constants';
import {
  BILLING_CYCLE_MAP,
  BILLING_CYCLES,
  MAX_ADVANCE_NOTICE_MINUTES,
  REMINDER_TYPES,
  VALID_REMINDER_TYPES,
} from './types';

export const TITLE_MAX_LENGTH = 200;
export const DESCRIPTION_MAX_LENGTH = 2000;
export const METADATA_TEXT_MAX_LENGTH = 160;

function trimOptionalText(value, maxLength = METADATA_TEXT_MAX_LENGTH) {
  if (value === null || value === undefined) {
    return null;
  }
  const str = String(value).trim();
  if (!str) {
    return null;
  }
  return str.slice(0, maxLength);
}

function parseOptionalAmount(rawValue) {
  if (rawValue === null || rawValue === undefined || rawValue === '') {
    return { valid: true, value: null };
  }
  const cleaned =
    typeof rawValue === 'string' ? rawValue.replace(/,/g, '').trim() : rawValue;
  if (cleaned === '') {
    return { valid: true, value: null };
  }
  const numeric = Number(cleaned);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return { valid: false, value: null };
  }
  return { valid: true, value: Math.round(numeric * 100) / 100 };
}

function parseOptionalNonNegativeInt(rawValue) {
  if (rawValue === null || rawValue === undefined || rawValue === '') {
    return { valid: true, value: null };
  }
  const parsed = Number.parseInt(String(rawValue).trim(), 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { valid: false, value: null };
  }
  return { valid: true, value: parsed };
}

export function validateTypeMetadata(reminderType, rawMeta, errors) {
  if (reminderType === REMINDER_TYPES.GENERAL || !rawMeta) {
    return null;
  }

  if (typeof rawMeta !== 'object' || Array.isArray(rawMeta)) {
    errors.typeMetadata = 'Reminder details must be an object.';
    return null;
  }

  switch (reminderType) {
    case REMINDER_TYPES.BILL: {
      const amountResult = parseOptionalAmount(rawMeta.amount);
      if (!amountResult.valid) {
        errors.amount = 'Amount must be a valid non-negative number.';
      }
      return {
        provider: trimOptionalText(rawMeta.provider),
        amount: amountResult.value,
        currency: rawMeta.currency ? normalizeCurrencyCode(rawMeta.currency) : null,
        isVariableAmount: Boolean(rawMeta.isVariableAmount),
        accountReference: trimOptionalText(rawMeta.accountReference),
        autoPay: Boolean(rawMeta.autoPay),
      };
    }

    case REMINDER_TYPES.SUBSCRIPTION: {
      const amountResult = parseOptionalAmount(rawMeta.amount);
      if (!amountResult.valid) {
        errors.amount = 'Amount must be a valid non-negative number.';
      }
      const billingCycle =
        rawMeta.billingCycle && BILLING_CYCLE_MAP[rawMeta.billingCycle]
          ? rawMeta.billingCycle
          : BILLING_CYCLES.MONTHLY;
      return {
        provider: trimOptionalText(rawMeta.provider),
        amount: amountResult.value,
        currency: rawMeta.currency ? normalizeCurrencyCode(rawMeta.currency) : null,
        billingCycle,
        autoRenew: rawMeta.autoRenew !== undefined ? Boolean(rawMeta.autoRenew) : true,
        manageUrl: trimOptionalText(rawMeta.manageUrl, 300),
      };
    }

    case REMINDER_TYPES.MEDICATION: {
      const refillResult = parseOptionalNonNegativeInt(rawMeta.refillCount);
      if (!refillResult.valid) {
        errors.refillCount = 'Remaining count must be a whole number (0 or more).';
      }
      return {
        dosage: trimOptionalText(rawMeta.dosage),
        instructions: trimOptionalText(rawMeta.instructions),
        refillCount: refillResult.value,
      };
    }

    case REMINDER_TYPES.BIRTHDAY: {
      let originYear = null;
      if (
        rawMeta.originYear !== null &&
        rawMeta.originYear !== undefined &&
        String(rawMeta.originYear).trim() !== ''
      ) {
        const parsedYear = Number.parseInt(String(rawMeta.originYear).trim(), 10);
        if (!Number.isInteger(parsedYear) || parsedYear < 1900 || parsedYear > 2100) {
          errors.originYear = 'Year must be between 1900 and 2100.';
        } else {
          originYear = parsedYear;
        }
      }
      const eventKind =
        rawMeta.eventKind === 'anniversary' ? 'anniversary' : 'birthday';
      return {
        personName: trimOptionalText(rawMeta.personName),
        originYear,
        eventKind,
      };
    }

    case REMINDER_TYPES.MAINTENANCE: {
      return {
        assetName: trimOptionalText(rawMeta.assetName),
        intervalNote: trimOptionalText(rawMeta.intervalNote),
        serviceProvider: trimOptionalText(rawMeta.serviceProvider),
      };
    }

    default:
      return null;
  }
}

/**
 * Validates and normalizes user input for creating or updating a reminder.
 * Returns { isValid, errors, normalized }.
 */
export function validateReminderInput(input = {}) {
  const errors = {};

  const rawTitle = typeof input.title === 'string' ? input.title.trim() : '';
  if (!rawTitle) {
    errors.title = 'Title is required.';
  } else if (rawTitle.length > TITLE_MAX_LENGTH) {
    errors.title = `Title must be ${TITLE_MAX_LENGTH} characters or fewer.`;
  }

  let normalizedDescription = null;
  if (input.description !== null && input.description !== undefined) {
    if (typeof input.description !== 'string') {
      errors.description = 'Description must be text.';
    } else {
      const trimmed = input.description.trim();
      if (trimmed.length > DESCRIPTION_MAX_LENGTH) {
        errors.description = `Description must be ${DESCRIPTION_MAX_LENGTH} characters or fewer.`;
      } else {
        normalizedDescription = trimmed.length > 0 ? trimmed : null;
      }
    }
  }

  const priority = input.priority ?? REMINDER_PRIORITIES.NORMAL;
  if (!VALID_REMINDER_PRIORITIES.includes(priority)) {
    errors.priority = 'Priority must be low, normal, high, or urgent.';
  }

  const reminderType = input.reminderType ?? REMINDER_TYPES.GENERAL;
  if (!VALID_REMINDER_TYPES.includes(reminderType)) {
    errors.reminderType = 'Reminder type is invalid.';
  }

  let categoryId = null;
  if (input.categoryId !== null && input.categoryId !== undefined && input.categoryId !== '') {
    if (typeof input.categoryId !== 'string') {
      errors.categoryId = 'Category identifier must be a string.';
    } else {
      categoryId = input.categoryId.trim();
    }
  }

  let taskId = null;
  if (input.taskId !== null && input.taskId !== undefined && input.taskId !== '') {
    if (typeof input.taskId !== 'string') {
      errors.taskId = 'Task identifier must be a string.';
    } else {
      taskId = input.taskId.trim();
    }
  }

  const dueAtUtc = toUtcIsoString(input.dueAtUtc);
  if (dueAtUtc === undefined) {
    errors.dueAtUtc = 'Due date/time is invalid.';
  }

  let advanceNoticeMinutes = null;
  if (
    input.advanceNoticeMinutes !== null &&
    input.advanceNoticeMinutes !== undefined &&
    input.advanceNoticeMinutes !== ''
  ) {
    const parsedMinutes = Number(input.advanceNoticeMinutes);
    if (
      !Number.isInteger(parsedMinutes) ||
      parsedMinutes <= 0 ||
      parsedMinutes > MAX_ADVANCE_NOTICE_MINUTES
    ) {
      errors.advanceNoticeMinutes =
        'Advance notice must be between 1 minute and 30 days.';
    } else {
      advanceNoticeMinutes = parsedMinutes;
    }
  }

  let timezoneId = getDeviceTimezoneId();
  if (input.timezoneId !== undefined && input.timezoneId !== null && input.timezoneId !== '') {
    if (typeof input.timezoneId !== 'string' || !input.timezoneId.trim()) {
      errors.timezoneId = 'Timezone identifier must be a non-empty string.';
    } else {
      timezoneId = input.timezoneId.trim();
    }
  }

  const typeMetadata = VALID_REMINDER_TYPES.includes(reminderType)
    ? validateTypeMetadata(reminderType, input.typeMetadata, errors)
    : null;

  const isValid = Object.keys(errors).length === 0;

  return {
    isValid,
    errors,
    normalized: isValid
      ? {
          title: rawTitle,
          description: normalizedDescription,
          priority,
          reminderType,
          typeMetadata,
          advanceNoticeMinutes,
          categoryId,
          taskId,
          dueAtUtc,
          timezoneId,
        }
      : null,
  };
}
