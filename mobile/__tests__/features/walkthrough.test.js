import {
  clampStepIndex,
  getNextStepIndex,
  getPrevStepIndex,
  isFirstStep,
  isLastStep,
  WALKTHROUGH_STEPS,
} from '../../src/domain/onboarding/walkthroughSteps';
import {
  hasCompletedWalkthrough,
  markWalkthroughCompleted,
  resetWalkthrough,
  WALKTHROUGH_COMPLETED_META_KEY,
} from '../../src/features/onboarding/walkthroughState';

function createMetaDb() {
  const store = new Map();
  return {
    runAsync: jest.fn(async (_sql, params) => {
      const [key, value, updatedAtUtc] = params;
      store.set(key, { key, value, updated_at_utc: updatedAtUtc });
      return { changes: 1 };
    }),
    getFirstAsync: jest.fn(async (_sql, params) => store.get(params[0]) ?? null),
    store,
  };
}

describe('onboarding walkthrough domain', () => {
  test('defines 5 well-formed steps with unique ids', () => {
    expect(WALKTHROUGH_STEPS.length).toBe(5);
    const ids = new Set(WALKTHROUGH_STEPS.map((s) => s.id));
    expect(ids.size).toBe(WALKTHROUGH_STEPS.length);

    for (const step of WALKTHROUGH_STEPS) {
      expect(step.title.trim().length).toBeGreaterThan(0);
      expect(step.body.trim().length).toBeGreaterThan(0);
      expect(step.eyebrow.trim().length).toBeGreaterThan(0);
      expect(Array.isArray(step.highlights)).toBe(true);
      expect(step.highlights.length).toBeGreaterThan(0);
    }
  });

  test('clamps and navigates step indices safely', () => {
    const total = WALKTHROUGH_STEPS.length;
    expect(clampStepIndex(-3, total)).toBe(0);
    expect(clampStepIndex(99, total)).toBe(total - 1);
    expect(isFirstStep(0)).toBe(true);
    expect(isFirstStep(1)).toBe(false);
    expect(isLastStep(total - 1, total)).toBe(true);
    expect(isLastStep(0, total)).toBe(false);
    expect(getNextStepIndex(0, total)).toBe(1);
    expect(getNextStepIndex(total - 1, total)).toBe(total - 1);
    expect(getPrevStepIndex(0, total)).toBe(0);
    expect(getPrevStepIndex(2, total)).toBe(1);
  });
});

describe('onboarding walkthrough persistence', () => {
  test('defaults to not completed and persists completion in app_meta', async () => {
    const db = createMetaDb();
    expect(await hasCompletedWalkthrough(db)).toBe(false);

    const fixedNow = new Date('2026-12-25T16:00:00.000Z');
    const saved = await markWalkthroughCompleted(db, { now: fixedNow });
    expect(saved).toEqual({
      completed: true,
      completedAtUtc: '2026-12-25T16:00:00.000Z',
    });
    expect(db.store.has(WALKTHROUGH_COMPLETED_META_KEY)).toBe(true);
    expect(await hasCompletedWalkthrough(db)).toBe(true);

    await resetWalkthrough(db);
    expect(await hasCompletedWalkthrough(db)).toBe(false);
  });

  test('handles null db gracefully', async () => {
    expect(await hasCompletedWalkthrough(null)).toBe(false);
    expect(await markWalkthroughCompleted(null)).toBeNull();
    await expect(resetWalkthrough(null)).resolves.toBeUndefined();
  });
});
