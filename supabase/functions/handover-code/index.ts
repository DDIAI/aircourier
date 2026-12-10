// Shows the buyer their 6-digit code. They give it to the traveller at handover;
// the traveller enters it to mark the order delivered.
import { z } from 'zod';
import { admin, requireUser } from '../_shared/clients.ts';
import { handoverCode } from '../_shared/handover.ts';
import { handle, HttpError, json } from '../_shared/http.ts';

const body = z.object({ orderId: z.uuid() });

Deno.serve(handle(async (req) => {
  const user = await requireUser(req);
  const { orderId } = body.parse(await req.json());
  const { data: o } = await admin.from('orders').select('buyer_id, status').eq('id', orderId).single();
  if (o?.buyer_id !== user.id) throw new HttpError(404, 'Order not found');
  if (!['paid', 'shipped_to_traveller', 'traveller_received', 'in_transit'].includes(o.status)) {
    throw new HttpError(409, 'No handover code for this order now');
  }
  return json({ code: await handoverCode(orderId) });
}));
