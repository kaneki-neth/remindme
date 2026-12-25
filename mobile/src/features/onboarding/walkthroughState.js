import { getMeta, setMeta } from '../../repositories/appMetaRepository';

export const WALKTHROUGH_COMPLETED_META_KEY =
  'onboarding_walkthrough_completed_v1';

export async function hasCompletedWalkthrough(db) {
  if (!db) {
    return false;
  }
  const record = await getMeta(db, WALKTHROUGH_COMPLETED_META_KEY);
  if (!record?.value) {
    return false;
  }
  if (record.value === '1' || record.value === 'true') {
    return true;
  }
  try {
    const parsed = JSON.parse(record.value);
    return Boolean(parsed && parsed.completed === true);
  } catch {
    return false;
  }
}

export async function markWalkthroughCompleted(db, { now = new Date() } = {}) {
  if (!db) {
    return null;
  }
  const payload = {
    completed: true,
    completedAtUtc: now.toISOString(),
  };
  await setMeta(db, WALKTHROUGH_COMPLETED_META_KEY, JSON.stringify(payload));
  return payload;
}

export async function resetWalkthrough(db) {
  if (!db) {
    return;
  }
  await setMeta(db, WALKTHROUGH_COMPLETED_META_KEY, '');
}
