// Pays travellers. Two callers:
//  1. The buyer confirming receipt early: POST { orderId } with their auth token.
//  2. A scheduled job (pg_cron + pg_net, every hour) with the service role key and no body:
//     releases every 'delivered' order whose auto_release_at has passed.
import { z } from 'zod';
import { admin, logEvent, requireUser, stripe } from '../_shared/clients.ts';
import { env } from '../_shared/env.ts';
import { handle, HttpError, json } from '../_shared/http.ts';

const body = z.object({ orderId: z.uuid() }).partial();

async function release(orderId: string, actorRole: 'buyer' | 'system', actorId?: string) {
  const { data: o } = await admin.from('orders')
    .select('id, status, traveller_id, traveller_fee_cents, stripe_charge_id, stripe_transfer_id, profiles!orders_traveller_id_fkey(stripe_account_id, completed_deliveries)')
    .eq('id', orderId).single();
  if (!o || o.status !== 'delivered' || o.stripe_transfer_id) return false;
  const traveller = Array.isArray(o.profiles) ? o.profiles[0] : o.profiles;
  if (!traveller?.stripe_account_id) throw new HttpError(409, 'Traveller has no payout account');

  // source_transaction ties the transfer to the buyer's charge, so it waits for those funds to settle.
  const transfer = await stripe.transfers.create({
    amount: o.traveller_fee_cents,
    currency: 'usd',
    destination: traveller.stripe_account_id,
    transfer_group: o.id,
    source_transaction: o.stripe_charge_id!,
    metadata: { order_id: o.id },
  }, { idempotencyKey: `payout-${o.id}` });

  await admin.from('orders').update({ status: 'completed', stripe_transfer_id: transfer.id }).eq('id', o.id);
  await admin.from('profiles').update({ completed_deliveries: (traveller.completed_deliveries ?? 0) + 1 }).eq('id', o.traveller_id);
  await logEvent(o.id, 'delivered', 'completed', actorRole, actorId, `Transfer ${transfer.id}`);
  return true;
}

Deno.serve(handle(async (req) => {
  const { orderId } = body.parse(await req.json().catch(() => ({})));
  const isScheduler = req.headers.get('Authorization') === `Bearer ${env('SUPABASE_SERVICE_ROLE_KEY')}`;

  if (orderId) {
    const user = await requireUser(req);
    const { data: o } = await admin.from('orders').select('buyer_id').eq('id', orderId).single();
    if (o?.buyer_id !== user.id) throw new HttpError(404, 'Order not found');
    return json({ released: await release(orderId, 'buyer', user.id) });
  }

  if (!isScheduler) throw new HttpError(403, 'Not allowed');
  const { data: due } = await admin.from('orders').select('id')
    .eq('status', 'delivered').lte('auto_release_at', new Date().toISOString()).limit(100);
  const results = [];
  for (const { id } of due ?? []) {
    try {
      results.push({ id, released: await release(id, 'system') });
    } catch (e) {
      results.push({ id, error: (e as Error).message });
    }
  }
  return json({ results });
}));
