import {
  clampTourStepIndex,
  getNextTourStepIndex,
  getPrevTourStepIndex,
  isFirstTourStep,
  isLastTourStep,
  isModalTourRoute,
  TOUR_STEPS,
} from '../../src/domain/onboarding/tourSteps';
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

describe('interactive spotlight tour domain', () => {
  test('defines 16 well-formed steps with unique ids and valid routes', () => {
    expect(TOUR_STEPS.length).toBe(16);
    const ids = new Set(TOUR_STEPS.map((s) => s.id));
    expect(ids.size).toBe(TOUR_STEPS.length);

    for (const step of TOUR_STEPS) {
      expect(step.route.startsWith('/')).toBe(true);
      expect(step.title.trim().length).toBeGreaterThan(0);
      expect(step.body.trim().length).toBeGreaterThan(0);
      expect(step.eyebrow.trim().length).toBeGreaterThan(0);
    }

    expect(isModalTourRoute('/reminders/new')).toBe(true);
    expect(isModalTourRoute('/tasks/new')).toBe(true);
    expect(isModalTourRoute('/(tabs)')).toBe(false);
  });

  test('clamps and navigates tour step indices safely', () => {
    const total = TOUR_STEPS.length;
    expect(clampTourStepIndex(-2, total)).toBe(0);
    expect(clampTourStepIndex(99, total)).toBe(total - 1);
    expect(isFirstTourStep(0)).toBe(true);
    expect(isFirstTourStep(2)).toBe(false);
    expect(isLastTourStep(total - 1, total)).toBe(true);
    expect(isLastTourStep(0, total)).toBe(false);
    expect(getNextTourStepIndex(0, total)).toBe(1);
    expect(getNextTourStepIndex(total - 1, total)).toBe(total - 1);
    expect(getPrevTourStepIndex(0, total)).toBe(0);
    expect(getPrevTourStepIndex(4, total)).toBe(3);
  });
});

describe('onboarding walkthrough domain', () => {
  test('defines 5 well-formed steps with unique ids', () => {
    expect(WALKTHROUGH_STEPS.length).toBe(5);
    const ids = new Set(WALKTHROUGH_STEPS.map((s) => s.id));
    expect(ids.size).toBe(WALKTHROUGH_STEPS.length);
    expect(clampStepIndex(-1, 5)).toBe(0);
    expect(getNextStepIndex(0, 5)).toBe(1);
    expect(getPrevStepIndex(2, 5)).toBe(1);
    expect(isFirstStep(0)).toBe(true);
    expect(isLastStep(4, 5)).toBe(true);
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
