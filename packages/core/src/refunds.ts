import type { Cents } from './money.ts';
import type { OrderStatus } from './orders.ts';

export const BUYER_LATE_CANCEL_FEE_RATE = 0.02;

/**
 * Cancellation policy (from the old app):
 *  - before payment: free, nothing to refund
 *  - buyer cancels after paying, before shipping to traveller: full refund minus 2%
 *  - traveller cancels at any point: full refund
 *  - once the traveller has the item: no cancellation; complete or dispute
 */
export function refundOnCancel(status: OrderStatus, cancelledBy: 'buyer' | 'traveller', amountPaid: Cents): Cents | null {
  if (status === 'matched' || status === 'payment_pending') return 0;
  if (cancelledBy === 'traveller' && (status === 'paid' || status === 'shipped_to_traveller')) return amountPaid;
  if (cancelledBy === 'buyer' && status === 'paid') {
    return amountPaid - Math.round(amountPaid * BUYER_LATE_CANCEL_FEE_RATE);
  }
  return null; // not cancellable
}
