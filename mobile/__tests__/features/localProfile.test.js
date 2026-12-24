import {
  clearLocalProfile,
  formatGreetingWithName,
  getLocalProfile,
  getProfileInitials,
  saveLocalProfile,
  validateLocalProfileInput,
} from '../../src/features/profile/localProfile';

function createMetaDb() {
  const store = new Map();
  return {
    runAsync: jest.fn(async (_sql, params) => {
      const [key, value, updatedAt] = params;
      store.set(key, { key, value, updated_at: updatedAt });
      return { changes: 1 };
    }),
    getFirstAsync: jest.fn(async (_sql, params) => store.get(params[0]) ?? null),
  };
}

describe('localProfile feature', () => {
  test('validates required displayName and optional email', () => {
    expect(validateLocalProfileInput({ displayName: '   ' }).isValid).toBe(false);
    expect(
      validateLocalProfileInput({ displayName: 'Maya', email: 'not-an-email' }).isValid
    ).toBe(false);

    const ok = validateLocalProfileInput({
      displayName: '  Maya Santos ',
      email: 'maya@example.com',
    });
    expect(ok.isValid).toBe(true);
    expect(ok.normalized).toEqual({
      displayName: 'Maya Santos',
      email: 'maya@example.com',
    });
  });

  test('formats dashboard greeting with first name or time-of-day fallback', () => {
    const morning = new Date(2026, 11, 20, 9, 0, 0);
    const afternoon = new Date(2026, 11, 20, 14, 0, 0);
    const evening = new Date(2026, 11, 20, 20, 0, 0);

    expect(formatGreetingWithName(morning, 'Maya Santos')).toBe('Good morning, Maya');
    expect(formatGreetingWithName(afternoon, 'Maya')).toBe('Good afternoon, Maya');
    expect(formatGreetingWithName(evening, '')).toBe('Good evening');
    expect(formatGreetingWithName(evening, null)).toBe('Good evening');
  });

  test('computes initials cleanly', () => {
    expect(getProfileInitials('Maya')).toBe('MA');
    expect(getProfileInitials('Maya Santos')).toBe('MS');
    expect(getProfileInitials('   ')).toBeNull();
  });

  test('saves, loads, and clears local profile in app_meta', async () => {
    const db = createMetaDb();
    expect(await getLocalProfile(db)).toBeNull();

    const saved = await saveLocalProfile(db, {
      displayName: 'Maya',
      email: 'maya@example.com',
    });
    expect(saved.displayName).toBe('Maya');

    const loaded = await getLocalProfile(db);
    expect(loaded.displayName).toBe('Maya');
    expect(loaded.email).toBe('maya@example.com');

    await clearLocalProfile(db);
    expect(await getLocalProfile(db)).toBeNull();
  });
});
