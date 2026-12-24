import { getMeta, setMeta } from '../../repositories/appMetaRepository';
import { getTimeOfDayGreeting } from '../../utils/datetime';

export const LOCAL_PROFILE_META_KEY = 'local_user_profile';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLocalProfileInput({ displayName = '', email = '' } = {}) {
  const errors = {};
  const trimmedName = String(displayName ?? '').trim();
  const trimmedEmail = String(email ?? '').trim();

  if (!trimmedName) {
    errors.displayName = 'Name is required.';
  } else if (trimmedName.length > 60) {
    errors.displayName = 'Name must be 60 characters or fewer.';
  }

  if (trimmedEmail && !EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = 'Enter a valid email address or leave it blank.';
  } else if (trimmedEmail.length > 120) {
    errors.email = 'Email must be 120 characters or fewer.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      displayName: trimmedName,
      email: trimmedEmail || null,
    },
  };
}

export function getProfileInitials(displayName) {
  const trimmed = String(displayName ?? '').trim();
  if (!trimmed) {
    return null;
  }
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatGreetingWithName(date = new Date(), displayName = null) {
  const base = getTimeOfDayGreeting(date);
  const trimmed = String(displayName ?? '').trim();
  if (!trimmed) {
    return base;
  }
  const firstName = trimmed.split(/\s+/)[0];
  return `${base}, ${firstName}`;
}

export async function getLocalProfile(db) {
  if (!db) {
    return null;
  }
  const record = await getMeta(db, LOCAL_PROFILE_META_KEY);
  if (!record?.value) {
    return null;
  }
  try {
    const parsed = JSON.parse(record.value);
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }
    return {
      displayName: parsed.displayName ?? '',
      email: parsed.email ?? null,
      updatedAtUtc: parsed.updatedAtUtc ?? record.updatedAt ?? null,
    };
  } catch {
    return null;
  }
}

export async function saveLocalProfile(db, input, { now = new Date() } = {}) {
  const { isValid, errors, normalized } = validateLocalProfileInput(input);
  if (!isValid) {
    const err = new Error('Profile validation failed.');
    err.errors = errors;
    throw err;
  }

  const profile = {
    ...normalized,
    updatedAtUtc: now.toISOString(),
  };
  await setMeta(db, LOCAL_PROFILE_META_KEY, JSON.stringify(profile), now);
  return profile;
}

export async function clearLocalProfile(db, { now = new Date() } = {}) {
  await setMeta(db, LOCAL_PROFILE_META_KEY, '', now);
}
