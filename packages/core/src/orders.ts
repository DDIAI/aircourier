/**
 * Order (match) lifecycle. Every change is applied by the server (Edge Function / SQL function),
 * never directly by the apps. `actor` says who is allowed to request each transition.
 *
 *   matched -> payment_pending -> paid -> shipped_to_traveller -> traveller_received
 *     -> in_transit -> (posted_locally) -> delivered -> completed
 *   any paid-or-later state (before completed) -> disputed
 *   matched / payment_pending / paid / shipped_to_traveller -> cancelled
 */
export const ORDER_STATUSES = [
  'matched',
  'payment_pending',
  'paid',
  'shipped_to_traveller',
  'traveller_received',
  'in_transit',
  'posted_locally',
  'delivered',
  'completed',
  'disputed',
  'cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type Actor = 'buyer' | 'traveller' | 'system' | 'admin';

interface Transition {
  from: OrderStatus;
  to: OrderStatus;
  actors: readonly Actor[];
}

const T = (from: OrderStatus, to: OrderStatus, ...actors: Actor[]): Transition => ({ from, to, actors });

export const TRANSITIONS: readonly Transition[] = [
  T('matched', 'payment_pending', 'buyer'), // buyer opens checkout
  T('payment_pending', 'paid', 'system'), // Stripe webhook only
  T('payment_pending', 'matched', 'system'), // checkout expired
  T('paid', 'shipped_to_traveller', 'buyer'), // buyer adds retailer tracking
  T('shipped_to_traveller', 'traveller_received', 'traveller'), // with inspection photos + receipt check
  T('traveller_received', 'in_transit', 'traveller', 'system'), // departure date reached
  T('in_transit', 'posted_locally', 'traveller'), // optional local-post leg with tracking number
  T('in_transit', 'delivered', 'traveller'), // in-person handover, requires buyer's code
  T('posted_locally', 'delivered', 'buyer'), // buyer confirms receipt
  T('delivered', 'completed', 'system', 'buyer'), // payout released
  // Cancellations (refund rules in refunds.ts)
  T('matched', 'cancelled', 'buyer', 'traveller'),
  T('payment_pending', 'cancelled', 'buyer', 'traveller'),
  T('paid', 'cancelled', 'buyer', 'traveller'),
  T('shipped_to_traveller', 'cancelled', 'traveller'),
  // Disputes freeze funds
  ...(['paid', 'shipped_to_traveller', 'traveller_received', 'in_transit', 'posted_locally', 'delivered'] as const).map(
    (s) => T(s, 'disputed', 'buyer', 'traveller'),
  ),
  T('disputed', 'completed', 'admin'), // resolved in traveller's favour
  T('disputed', 'cancelled', 'admin'), // resolved with refund
];

export function canTransition(from: OrderStatus, to: OrderStatus, actor: Actor): boolean {
  return TRANSITIONS.some((t) => t.from === from && t.to === to && (t.actors.includes(actor) || actor === 'admin'));
}

export function nextStatuses(from: OrderStatus, actor: Actor): OrderStatus[] {
  return TRANSITIONS.filter((t) => t.from === from && (t.actors.includes(actor) || actor === 'admin')).map((t) => t.to);
}

/** States in which the traveller's private delivery address is visible to the buyer. */
export const ADDRESS_VISIBLE_STATUSES: readonly OrderStatus[] = [
  'paid',
  'shipped_to_traveller',
  'traveller_received',
  'in_transit',
  'posted_locally',
  'delivered',
  'disputed',
];

export const FUNDS_HELD_STATUSES: readonly OrderStatus[] = ADDRESS_VISIBLE_STATUSES;
