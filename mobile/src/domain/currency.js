export const DEFAULT_CURRENCY_CODE = 'PHP';

export const CURRENCY_OPTIONS = [
  { code: 'PHP', symbol: '₱', name: 'Philippine Peso', decimals: 2 },
  { code: 'USD', symbol: '$', name: 'US Dollar', decimals: 2 },
  { code: 'EUR', symbol: '€', name: 'Euro', decimals: 2 },
  { code: 'GBP', symbol: '£', name: 'British Pound', decimals: 2 },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', decimals: 0 },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', decimals: 2 },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', decimals: 2 },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', decimals: 2 },
];

const CURRENCY_MAP = Object.fromEntries(
  CURRENCY_OPTIONS.map((item) => [item.code, item])
);

export const VALID_CURRENCY_CODES = CURRENCY_OPTIONS.map((item) => item.code);

export function normalizeCurrencyCode(code) {
  if (typeof code !== 'string') {
    return DEFAULT_CURRENCY_CODE;
  }
  const upper = code.trim().toUpperCase();
  return CURRENCY_MAP[upper] ? upper : DEFAULT_CURRENCY_CODE;
}

export function getCurrencyInfo(code) {
  const normalized = normalizeCurrencyCode(code);
  return CURRENCY_MAP[normalized];
}

/**
 * Formats a numeric amount using the specified currency code (defaults to PHP).
 * Omits trailing `.00` for whole numbers to keep badges compact.
 */
export function formatCurrencyAmount(amount, currencyCode = DEFAULT_CURRENCY_CODE) {
  if (amount === null || amount === undefined || amount === '') {
    return null;
  }
  const numeric = typeof amount === 'number' ? amount : Number(amount);
  if (!Number.isFinite(numeric)) {
    return null;
  }

  const info = getCurrencyInfo(currencyCode);
  const absValue = Math.abs(numeric);
  const isWhole = Math.abs(absValue - Math.round(absValue)) < 1e-9;
  const fractionDigits = info.decimals === 0 || isWhole ? 0 : info.decimals;

  const formattedNumber = absValue.toLocaleString('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });

  const sign = numeric < 0 ? '-' : '';
  return `${sign}${info.symbol}${formattedNumber}`;
}
