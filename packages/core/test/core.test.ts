import { describe, expect, it } from 'vitest';
import {
  bayesianRating,
  canAddToTrip,
  canTransition,
  createRequestSchema,
  createTripSchema,
  platformFee,
  quoteOrder,
  rankTrips,
  refundOnCancel,
} from '../src/index.ts';

describe('platformFee', () => {
  it.each([
    [2_500, 500], // $25 -> $5 flat
    [5_000, 500], // $50 -> $5 flat
    [10_000, 800], // $100 -> 8%
    [30_000, 1_800], // $300 -> 6%
    [80_000, 4_000], // $800 -> 5%
    [150_000, 6_000], // $1,500 -> 4%
  ])('value %i cents -> fee %i cents', (value, fee) => {
    expect(platformFee(value)).toBe(fee);
  });

  it('never drops below the minimum fee', () => {
    expect(platformFee(5_100)).toBe(500); // 8% of $51 = $4.08 -> floored to $5
  });

  it('rejects fractional cents', () => {
    expect(() => platformFee(10.5)).toThrow(RangeError);
  });
});

describe('quoteOrder', () => {
  it('charges the buyer traveller fee + platform fee and pays the traveller their fee', () => {
    expect(quoteOrder(30_000, 4_000)).toEqual({
      itemValue: 30_000,
      travellerFee: 4_000,
      platformFee: 1_800,
      buyerTotal: 5_800,
      travellerPayout: 4_000,
    });
  });
});

describe('canAddToTrip', () => {
  const trip = { capacityKg: 10, usedKg: 6, committedValue: 250_000 };
  it('accepts an item that fits', () => expect(canAddToTrip(trip, { weightKg: 3, value: 40_000 })).toEqual({ ok: true }));
  it('rejects items over $1,500', () =>
    expect(canAddToTrip(trip, { weightKg: 1, value: 150_001 })).toEqual({ ok: false, reason: 'item_value_too_high' }));
  it('rejects when trip value would pass $3,000', () =>
    expect(canAddToTrip(trip, { weightKg: 1, value: 60_000 })).toEqual({ ok: false, reason: 'trip_value_exceeded' }));
  it('rejects when there is no room', () =>
    expect(canAddToTrip(trip, { weightKg: 5, value: 1_000 })).toEqual({ ok: false, reason: 'not_enough_space' }));
});

describe('order transitions', () => {
  it('only the webhook (system) can mark an order paid', () => {
    expect(canTransition('payment_pending', 'paid', 'buyer')).toBe(false);
    expect(canTransition('payment_pending', 'paid', 'system')).toBe(true);
  });
  it('buyer cannot cancel once the traveller has the item', () => {
    expect(canTransition('traveller_received', 'cancelled', 'buyer')).toBe(false);
  });
  it('either side can dispute after payment', () => {
    expect(canTransition('in_transit', 'disputed', 'buyer')).toBe(true);
    expect(canTransition('in_transit', 'disputed', 'traveller')).toBe(true);
  });
  it('cannot skip steps', () => {
    expect(canTransition('paid', 'delivered', 'traveller')).toBe(false);
  });
});

describe('refundOnCancel', () => {
  it('refunds the buyer in full when the traveller cancels', () => expect(refundOnCancel('paid', 'traveller', 5_800)).toBe(5_800));
  it('keeps 2% when the buyer cancels after paying', () => expect(refundOnCancel('paid', 'buyer', 5_800)).toBe(5_684));
  it('does not allow cancelling once the item is with the traveller', () =>
    expect(refundOnCancel('traveller_received', 'buyer', 5_800)).toBeNull());
});

describe('bayesianRating', () => {
  it('ranks many good reviews above one perfect review', () => {
    expect(bayesianRating(4.8 * 40, 40)).toBeGreaterThan(bayesianRating(5, 1));
  });
});

describe('rankTrips', () => {
  const today = new Date('2027-01-01T00:00:00Z');
  const base = {
    origin: 'MIA',
    destination: 'POS',
    capacityKg: 15,
    usedKg: 0,
    committedValue: 0,
    travellerFee: 4_000,
    travellerRatingSum: 0,
    travellerRatingCount: 0,
  };
  const trips = [
    { ...base, id: 'late', departsOn: '2027-02-20' },
    { ...base, id: 'soon', departsOn: '2027-01-05' },
    { ...base, id: 'other-route', origin: 'JFK', departsOn: '2027-01-03' },
    { ...base, id: 'past', departsOn: '2026-12-20' },
  ];
  it('filters out wrong routes and past trips, and prefers sooner departures', () => {
    const ranked = rankTrips(
      { origin: 'MIA', destination: 'POS', neededBy: null, weightKg: 2, value: 20_000 },
      trips,
      today,
    );
    expect(ranked.map((r) => r.trip.id)).toEqual(['soon', 'late']);
  });
  it('drops trips departing after the needed-by date', () => {
    const ranked = rankTrips(
      { origin: 'MIA', destination: 'POS', neededBy: '2027-01-31', weightKg: 2, value: 20_000 },
      trips,
      today,
    );
    expect(ranked.map((r) => r.trip.id)).toEqual(['soon']);
  });
});

describe('schemas', () => {
  it('rejects a trip on a route that is not open', () => {
    const r = createTripSchema.safeParse({
      origin: 'LHR',
      destination: 'POS',
      departsOn: '2027-01-10',
      arrivesOn: '2027-01-10',
      capacityKg: 10,
      travellerFeeCents: 4_000,
    });
    expect(r.success).toBe(false);
  });
  it('requires the buyer to accept the prohibited items rules', () => {
    const r = createRequestSchema.safeParse({
      origin: 'MIA',
      destination: 'POS',
      itemName: 'Headphones',
      category: 'Electronics',
      itemValueCents: 30_000,
      weightKg: 0.5,
      neededBy: null,
      acceptsProhibitedItemsRules: false,
    });
    expect(r.success).toBe(false);
  });
});
