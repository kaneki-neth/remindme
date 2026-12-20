import * as Crypto from 'expo-crypto';
import { generateUuid } from '../../src/utils/uuid';

jest.mock('expo-crypto', () => ({
  randomUUID: jest.fn(() => '550e8400-e29b-41d4-a716-446655440000'),
}));

describe('generateUuid', () => {
  test('returns a valid UUID v4 string from expo-crypto', () => {
    const id = generateUuid();
    expect(Crypto.randomUUID).toHaveBeenCalledTimes(1);
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );
  });
});
