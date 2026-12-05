import { generateKeyBetween } from 'fractional-indexing';

/** Same rule as the server: a key strictly between two existing ranks. */
export function rankBetween(before?: string | null, after?: string | null): string {
  return generateKeyBetween(before ?? null, after ?? null);
}
