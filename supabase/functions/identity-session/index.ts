// Starts a Stripe Identity check (ID document + selfie). The result arrives by webhook;
// AirCourier stores only the status, never the ID images.
import { admin, requireUser, stripe } from '../_shared/clients.ts';
import { env } from '../_shared/env.ts';
import { handle, json } from '../_shared/http.ts';

Deno.serve(handle(async (req) => {
  const user = await requireUser(req);
  const session = await stripe.identity.verificationSessions.create({
    type: 'document',
    options: { document: { require_matching_selfie: true, require_live_capture: true } },
    metadata: { user_id: user.id },
    return_url: `${env('APP_URL')}/account/verify?done=1`,
  });
  await admin.from('identity_verifications').insert({ user_id: user.id, provider_session_id: session.id, status: 'pending' });
  await admin.from('profiles').update({ identity_status: 'pending' }).eq('id', user.id).neq('identity_status', 'verified');
  // Web uses the hosted url; the mobile SDK uses client_secret.
  return json({ url: session.url, clientSecret: session.client_secret });
}));
