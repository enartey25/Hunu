/** Small helpers the store parsers share: prices, discounts, and JSON buried in pages. */
import type { StoreListing } from './storeSources';
import { ParsedPrice } from './priceParser';
import { toUSD } from './currency';

export type Json = Record<string, any>;

export function makePrice(amount: unknown, currency: string): ParsedPrice | undefined {
  const value = typeof amount === 'number' ? amount : parseFloat(String(amount ?? '').replace(/,/g, ''));
  const code = currency.toUpperCase();
  const amountUSD = toUSD(value, code);
  if (!(value > 0) || amountUSD === undefined) return undefined;
  return {
    amount: value,
    currency: code,
    amountUSD,
    raw: `${code} ${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    index: 0
  };
}

/**
 * The discount a store states: its previous price and the markdown against it. Empty
 * when the store gives no previous price, or one that is not above the current price.
 */
export function markdown(price: ParsedPrice | undefined, listPrice: ParsedPrice | undefined): Pick<StoreListing, 'listPrice' | 'discountPercent'> {
  if (!price || !listPrice || listPrice.currency !== price.currency || !(listPrice.amount > price.amount)) return {};
  const percent = Math.round((1 - price.amount / listPrice.amount) * 100);
  return percent >= 1 && percent < 100 ? { listPrice, discountPercent: percent } : {};
}

/** Cuts the JSON array that follows `marker` out of a page, by matching brackets. */
export function sliceJsonArray(text: string, marker: string): string | undefined {
  const at = text.indexOf(marker);
  if (at < 0) return undefined;
  const start = at + marker.length - 1;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '[' || ch === '{') depth++;
    else if (ch === ']' || ch === '}') {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return undefined;
}

export function parseJson(text: string | undefined): any {
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function hostOf(origin: string): string {
  return origin.replace(/^https?:\/\//, '').replace(/^www\./, '');
}
