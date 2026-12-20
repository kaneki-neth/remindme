import * as Crypto from 'expo-crypto';

/**
 * Generates a device-local RFC 4122 UUID v4 string.
 * Used as primary keys for records that will later synchronize.
 */
export function generateUuid() {
  return Crypto.randomUUID();
}
