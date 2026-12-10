/** All money is handled as integer minor units (cents) to avoid floating-point errors. */
export type Cents = number;

export const toCents = (usd: number): Cents => Math.round(usd * 100);
export const fromCents = (cents: Cents): number => cents / 100;

export function formatUsd(cents: Cents): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
}
