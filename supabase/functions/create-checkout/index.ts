// Buyer pays for a matched order. Funds land in the platform balance and are only
// transferred to the traveller after delivery (see release-payouts).
import { z } from 'zod';
import { canTransition } from '@aircourier/core';
import { admin, logEvent, requireUser, stripe } from '../_shared/clients.ts';
import { env } from '../_shared/env.ts';
import { handle, HttpError, json } from '../_shared/http.ts';

const body = z.object({ orderId: z.uuid() });

Deno.serve(handle(async (req) => {
  const user = await requireUser(req);
  const { orderId } = body.parse(await req.json());

  const { data: order } = await admin.from('orders').select('*, requests(item_name)').eq('id', orderId).single();
  if (!order || order.buyer_id !== user.id) throw new HttpError(404, 'Order not found');
  if (!canTransition(order.status, 'payment_pending', 'buyer') && order.status !== 'payment_pending') {
    throw new HttpError(409, `Order is ${order.status}`);
  }

  const appUrl = env('APP_URL');
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: user.email,
    client_reference_id: order.id,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: order.traveller_fee_cents,
          product_data: { name: `Traveller delivery fee: ${order.requests?.item_name ?? 'item'}` },
        },
      },
      {
        quantity: 1,
        price_data: { currency: 'usd', unit_amount: order.platform_fee_cents, product_data: { name: 'AirCourier service fee' } },
      },
    ],
    payment_intent_data: { transfer_group: order.id, metadata: { order_id: order.id } },
    metadata: { order_id: order.id },
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60, // 1 hour
    success_url: `${appUrl}/orders/${order.id}?paid=1`,
    cancel_url: `${appUrl}/orders/${order.id}`,
  }, { idempotencyKey: `checkout-${order.id}-${order.updated_at}` });

  if (order.status === 'matched') {
    await admin.from('orders').update({ status: 'payment_pending', stripe_checkout_session_id: session.id }).eq('id', order.id);
    await logEvent(order.id, 'matched', 'payment_pending', 'buyer', user.id);
  } else {
    await admin.from('orders').update({ stripe_checkout_session_id: session.id }).eq('id', order.id);
  }
  return json({ url: session.url });
}));
