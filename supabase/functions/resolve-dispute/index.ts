// Admin decides a dispute: refund the buyer (fully or partly) or release payment to the traveller.
import { z } from 'zod';
import { admin, logEvent, requireAdmin, stripe } from '../_shared/clients.ts';
import { handle, HttpError, json } from '../_shared/http.ts';

const body = z.discriminatedUnion('outcome', [
  z.object({ orderId: z.uuid(), outcome: z.literal('refund_buyer'), refundCents: z.number().int().positive(), note: z.string().min(5) }),
  z.object({ orderId: z.uuid(), outcome: z.literal('pay_traveller'), note: z.string().min(5) }),
]);

Deno.serve(handle(async (req) => {
  const adminUser = await requireAdmin(req);
  const input = body.parse(await req.json());
  const { data: o } = await admin.from('orders').select('*, profiles!orders_traveller_id_fkey(stripe_account_id)').eq('id', input.orderId).single();
  if (!o || o.status !== 'disputed') throw new HttpError(409, 'Order is not in dispute');

  if (input.outcome === 'refund_buyer') {
    if (input.refundCents > o.buyer_total_cents) throw new HttpError(400, 'Refund is more than was paid');
    const r = await stripe.refunds.create({ payment_intent: o.stripe_payment_intent_id, amount: input.refundCents }, { idempotencyKey: `dispute-${o.id}` });
    await admin.from('orders').update({ status: 'cancelled', stripe_refund_id: r.id }).eq('id', o.id);
    await logEvent(o.id, 'disputed', 'cancelled', 'admin', adminUser.id, input.note);
  } else {
    const traveller = Array.isArray(o.profiles) ? o.profiles[0] : o.profiles;
    const t = await stripe.transfers.create({
      amount: o.traveller_fee_cents, currency: 'usd', destination: traveller.stripe_account_id,
      transfer_group: o.id, source_transaction: o.stripe_charge_id,
    }, { idempotencyKey: `dispute-payout-${o.id}` });
    await admin.from('orders').update({ status: 'completed', stripe_transfer_id: t.id }).eq('id', o.id);
    await logEvent(o.id, 'disputed', 'completed', 'admin', adminUser.id, input.note);
  }
  await admin.from('disputes').update({
    resolution: input.note, resolved_by: adminUser.id, resolved_at: new Date().toISOString(),
    refund_cents: input.outcome === 'refund_buyer' ? input.refundCents : 0,
  }).eq('order_id', o.id);
  return json({ ok: true });
}));
