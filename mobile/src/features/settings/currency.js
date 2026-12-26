import {
  DEFAULT_CURRENCY_CODE,
  normalizeCurrencyCode,
} from '../../domain/currency';
import { getMeta, setMeta } from '../../repositories/appMetaRepository';

export const GLOBAL_CURRENCY_META_KEY = 'global_currency_code';

export async function getGlobalCurrencyPreference(db) {
  if (!db) {
    return DEFAULT_CURRENCY_CODE;
  }
  const record = await getMeta(db, GLOBAL_CURRENCY_META_KEY);
  return normalizeCurrencyCode(record?.value ?? DEFAULT_CURRENCY_CODE);
}

export async function setGlobalCurrencyPreference(db, currencyCode) {
  const normalized = normalizeCurrencyCode(currencyCode);
  if (db) {
    await setMeta(db, GLOBAL_CURRENCY_META_KEY, normalized);
  }
  return normalized;
}
