import { APP_CONFIG } from '@/config/app';

const INT_FMT = new Intl.NumberFormat('en-US');

/**
 * Exact integer-poisha money arithmetic to guarantee zero JS floating-point drift.
 */
export function toPoisha(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0;
  const num = typeof value === 'string' ? Number(value.replace(/,/g, '').trim()) : value;
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function fromPoisha(poisha: number): number {
  return Math.round(poisha) / 100;
}

export function roundMoney(value: number): number {
  return fromPoisha(toPoisha(value));
}

export function sumMoney(values: Array<number | string | null | undefined>): number {
  const totalPoisha = values.reduce<number>((acc, val) => acc + toPoisha(val), 0);
  return fromPoisha(totalPoisha);
}

/**
 * Calculates exact fee in BDT from a transfer amount + percentage (e.g. 5000 * 1.85% = 92.50).
 */
export function calculatePercentFee(amount: number, percent: number): number {
  if (!Number.isFinite(amount) || !Number.isFinite(percent) || amount <= 0 || percent <= 0) {
    return 0;
  }
  const amountPoisha = toPoisha(amount);
  const feePoisha = Math.round((amountPoisha * percent) / 100);
  return fromPoisha(feePoisha);
}

/**
 * Formats a BDT amount into whole integer part + muted 2-digit poisha suffix
 * matching the Tally° / Nothing OS design language (e.g. ৳48,260 + .40).
 */
export function splitMoneyParts(value: number | string | null | undefined): {
  sign: string;
  symbol: string;
  whole: string;
  fraction: string;
  hasFraction: boolean;
} {
  const poisha = toPoisha(value);
  const sign = poisha < 0 ? '-' : '';
  const absPoisha = Math.abs(poisha);
  const wholeNum = Math.floor(absPoisha / 100);
  const fracNum = absPoisha % 100;

  // Standard 3-digit grouping matches the reference screenshots cleanly & reads clearly with English digits
  const whole = INT_FMT.format(wholeNum);
  const fraction = `.${String(fracNum).padStart(2, '0')}`;

  return {
    sign,
    symbol: APP_CONFIG.currencySymbol,
    whole,
    fraction,
    hasFraction: fracNum > 0,
  };
}

export function formatMoney(
  value: number | string | null | undefined,
  options?: { showDecimals?: 'always' | 'nonzero' | 'never'; showPlus?: boolean }
): string {
  const mode = options?.showDecimals ?? 'nonzero';
  const parts = splitMoneyParts(value);
  const poisha = toPoisha(value);
  const prefix = parts.sign || (options?.showPlus && poisha > 0 ? '+' : '');

  if (mode === 'never') {
    return `${prefix}${parts.symbol}${parts.whole}`;
  }
  if (mode === 'nonzero' && !parts.hasFraction) {
    return `${prefix}${parts.symbol}${parts.whole}`;
  }
  return `${prefix}${parts.symbol}${parts.whole}${parts.fraction}`;
}

export function formatCompactMoney(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_00_00_000) {
    return `${sign}${APP_CONFIG.currencySymbol}${(abs / 1_00_00_000).toFixed(1)}Cr`;
  }
  if (abs >= 1_00_000) {
    return `${sign}${APP_CONFIG.currencySymbol}${(abs / 1_00_000).toFixed(1)}L`;
  }
  if (abs >= 10_000) {
    return `${sign}${APP_CONFIG.currencySymbol}${(abs / 1_000).toFixed(1)}k`;
  }
  return formatMoney(value, { showDecimals: 'nonzero' });
}
