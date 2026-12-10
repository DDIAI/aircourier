// Cancels an order and refunds according to the policy in @aircourier/core (refundOnCancel).
import { z } from 'zod';
import { canTransition, refundOnCancel } from '@aircourier/core';
import { admin, logEvent, requireUser, stripe } from '../_shared/clients.ts';
import { handle, HttpError, json } from '../_shared/http.ts';

const body = z.object({ orderId: z.uuid(), reason: z.string().max(500).optional() });

Deno.serve(handle(async (req) => {
  const user = await requireUser(req);
  const { orderId, reason } = body.parse(await req.json());
  const { data: o } = await admin.from('orders').select('*').eq('id', orderId).single();
  if (!o) throw new HttpError(404, 'Order not found');
  const role = user.id === o.buyer_id ? 'buyer' : user.id === o.traveller_id ? 'traveller' : null;
  if (!role) throw new HttpError(404, 'Order not found');
  if (!canTransition(o.status, 'cancelled', role)) throw new HttpError(409, `Cannot cancel while ${o.status}`);

  const refund = refundOnCancel(o.status, role, o.buyer_total_cents);
  if (refund === null) throw new HttpError(409, 'This order can no longer be cancelled');

  let refundId: string | null = null;
  if (refund > 0 && o.stripe_payment_intent_id) {
    const r = await stripe.refunds.create({ payment_intent: o.stripe_payment_intent_id, amount: refund }, { idempotencyKey: `cancel-${o.id}` });
    refundId = r.id;
  }
  if (o.status === 'payment_pending' && o.stripe_checkout_session_id) {
    await stripe.checkout.sessions.expire(o.stripe_checkout_session_id).catch(() => undefined);
  }

  await admin.from('orders').update({ status: 'cancelled', stripe_refund_id: refundId }).eq('id', o.id);
  // Free the space on the trip and reopen the request so another traveller can take it.
  const { data: trip } = await admin.from('trips').select('used_kg, committed_value_cents').eq('id', o.trip_id).single();
  if (trip) {
    await admin.from('trips').update({
      used_kg: Math.max(0, Number(trip.used_kg) - Number(o.weight_kg)),
      committed_value_cents: Math.max(0, trip.committed_value_cents - o.item_value_cents),
    }).eq('id', o.trip_id);
  }
  if (role === 'traveller') await admin.from('requests').update({ status: 'open' }).eq('id', o.request_id);
  await logEvent(o.id, o.status, 'cancelled', role, user.id, reason);
  return json({ refundedCents: refund });
}));
