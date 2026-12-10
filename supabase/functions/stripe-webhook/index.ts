// Receives Stripe events. Deploy with --no-verify-jwt (Stripe signs requests instead).
import type Stripe from 'stripe';
import { admin, logEvent, stripe } from '../_shared/clients.ts';
import { env } from '../_shared/env.ts';
import { handoverCode, sha256Hex } from '../_shared/handover.ts';

Deno.serve(async (req) => {
  const signature = req.headers.get('Stripe-Signature');
  if (!signature) return new Response('No signature', { status: 400 });

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(await req.text(), signature, env('STRIPE_WEBHOOK_SECRET'));
  } catch {
    return new Response('Bad signature', { status: 400 });
  }

  // Idempotency: Stripe may deliver the same event more than once.
  const { error: dup } = await admin.from('stripe_events').insert({ id: event.id, type: event.type });
  if (dup) return new Response('Already processed', { status: 200 });

  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const s = event.data.object;
        if (s.payment_status !== 'paid') break;
        const orderId = s.metadata?.order_id;
        if (!orderId) break;
        const pi = await stripe.paymentIntents.retrieve(s.payment_intent as string);
        const { data: order } = await admin.from('orders').select('status').eq('id', orderId).single();
        if (order?.status !== 'payment_pending') break;
        await admin.from('orders').update({
          status: 'paid',
          stripe_payment_intent_id: pi.id,
          stripe_charge_id: pi.latest_charge as string,
          handover_code_hash: await sha256Hex(await handoverCode(orderId)),
        }).eq('id', orderId);
        await logEvent(orderId, 'payment_pending', 'paid', 'system', undefined, `Stripe ${pi.id}`);
        break;
      }
      case 'checkout.session.expired': {
        const orderId = event.data.object.metadata?.order_id;
        if (!orderId) break;
        const { data } = await admin.from('orders').update({ status: 'matched' })
          .eq('id', orderId).eq('status', 'payment_pending').select('id');
        if (data?.length) await logEvent(orderId, 'payment_pending', 'matched', 'system', undefined, 'Checkout expired');
        break;
      }
      case 'account.updated': {
        const a = event.data.object;
        await admin.from('profiles').update({ payouts_enabled: a.payouts_enabled === true })
          .eq('stripe_account_id', a.id);
        break;
      }
      case 'identity.verification_session.verified':
      case 'identity.verification_session.requires_input':
      case 'identity.verification_session.canceled': {
        const v = event.data.object;
        const status = v.status === 'verified' ? 'verified' : v.status === 'canceled' ? 'unverified' : 'failed';
        const { data } = await admin.from('identity_verifications')
          .update({ status, last_error: v.last_error?.code ?? null })
          .eq('provider_session_id', v.id).select('user_id').single();
        if (data) await admin.from('profiles').update({ identity_status: status }).eq('id', data.user_id);
        break;
      }
      case 'charge.dispute.created': {
        // A card chargeback: freeze the order so no payout is released.
        const d = event.data.object;
        const { data: order } = await admin.from('orders').select('id, status').eq('stripe_charge_id', d.charge as string).single();
        if (order && order.status !== 'completed' && order.status !== 'disputed') {
          await admin.from('orders').update({ status: 'disputed', auto_release_at: null }).eq('id', order.id);
          await logEvent(order.id, order.status, 'disputed', 'system', undefined, `Card dispute ${d.id}`);
        }
        break;
      }
    }
  } catch (e) {
    // Let Stripe retry: remove the idempotency marker.
    await admin.from('stripe_events').delete().eq('id', event.id);
    console.error(e);
    return new Response('Handler failed', { status: 500 });
  }
  return new Response('ok', { status: 200 });
});
