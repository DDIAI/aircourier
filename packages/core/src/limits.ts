import type { Cents } from './money.ts';

export const LIMITS = {
  maxItemValue: 150_000 as Cents, // $1,500 per item
  maxTripValue: 300_000 as Cents, // $3,000 per trip
  maxItemWeightKg: 23,
  /** Days after confirmed handover/posting with no dispute before funds auto-release. */
  autoReleaseDays: 14,
  /** Days a review stays hidden waiting for the other side, before both are revealed anyway. */
  reviewRevealDays: 14,
} as const;

export interface TripLoad {
  capacityKg: number;
  usedKg: number;
  committedValue: Cents;
}

export type CapacityCheck =
  | { ok: true }
  | { ok: false; reason: 'item_value_too_high' | 'trip_value_exceeded' | 'not_enough_space' | 'item_too_heavy' };

export function canAddToTrip(trip: TripLoad, item: { weightKg: number; value: Cents }): CapacityCheck {
  if (item.value > LIMITS.maxItemValue) return { ok: false, reason: 'item_value_too_high' };
  if (item.weightKg > LIMITS.maxItemWeightKg) return { ok: false, reason: 'item_too_heavy' };
  if (trip.committedValue + item.value > LIMITS.maxTripValue) return { ok: false, reason: 'trip_value_exceeded' };
  if (trip.usedKg + item.weightKg > trip.capacityKg + 1e-9) return { ok: false, reason: 'not_enough_space' };
  return { ok: true };
}
