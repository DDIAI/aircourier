import type { Cents } from './money.ts';

/**
 * Tiered platform fee on the declared item value (carried over from the old BringIt rules).
 *   $0 – $50      -> $5 flat
 *   $50.01 – $150 -> 8%
 *   $150.01 – $500 -> 6%
 *   $500.01 – $1,000 -> 5%
 *   over $1,000   -> 4%
 * A floor (MIN_PLATFORM_FEE) keeps small orders from losing money after Stripe fees.
 */
export const FEE_TIERS: ReadonlyArray<{ upTo: Cents; rate: number | null; flat?: Cents }> = [
  { upTo: 5_000, rate: null, flat: 500 },
  { upTo: 15_000, rate: 0.08 },
  { upTo: 50_000, rate: 0.06 },
  { upTo: 100_000, rate: 0.05 },
  { upTo: Number.POSITIVE_INFINITY, rate: 0.04 },
];

export const MIN_PLATFORM_FEE: Cents = 500;

export function platformFee(itemValue: Cents): Cents {
  if (!Number.isInteger(itemValue) || itemValue < 0) {
    throw new RangeError('itemValue must be a non-negative integer number of cents');
  }
  const tier = FEE_TIERS.find((t) => itemValue <= t.upTo)!;
  const fee = tier.rate === null ? tier.flat! : Math.round(itemValue * tier.rate);
  return Math.max(fee, MIN_PLATFORM_FEE);
}

export interface OrderQuote {
  itemValue: Cents;
  travellerFee: Cents;
  platformFee: Cents;
  /** What the buyer is charged by AirCourier. The item itself is bought by the buyer from the retailer. */
  buyerTotal: Cents;
  /** What is transferred to the traveller on successful delivery. */
  travellerPayout: Cents;
}

export function quoteOrder(itemValue: Cents, travellerFee: Cents): OrderQuote {
  if (!Number.isInteger(travellerFee) || travellerFee < 0) {
    throw new RangeError('travellerFee must be a non-negative integer number of cents');
  }
  const fee = platformFee(itemValue);
  return {
    itemValue,
    travellerFee,
    platformFee: fee,
    buyerTotal: travellerFee + fee,
    travellerPayout: travellerFee,
  };
}
