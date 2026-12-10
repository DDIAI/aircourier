// Creates (once) a Stripe Connect Express account for a traveller and returns an onboarding link.
// Express accounts work for travellers in the US, UK, EEA, Canada and Switzerland.
// Travellers elsewhere (for example Trinidad and Tobago) need Stripe Global Payouts instead;
// confirm eligibility with Stripe before enabling those countries.
import { z } from 'zod';
import { admin, requireUser, stripe } from '../_shared/clients.ts';
import { env } from '../_shared/env.ts';
import { handle, HttpError, json } from '../_shared/http.ts';

const CONNECT_COUNTRIES = ['US', 'GB', 'CA', 'IE', 'FR', 'DE', 'NL', 'ES', 'IT', 'CH'] as const;
const body = z.object({ country: z.enum(CONNECT_COUNTRIES) });

Deno.serve(handle(async (req) => {
  const user = await requireUser(req);
  const { data: profile } = await admin.from('profiles').select('stripe_account_id, identity_status').eq('id', user.id).single();
  if (profile?.identity_status !== 'verified') throw new HttpError(409, 'Verify your identity first');

  let accountId = profile.stripe_account_id as string | null;
  if (!accountId) {
    const { country } = body.parse(await req.json());
    const account = await stripe.accounts.create({
      type: 'express',
      country,
      email: user.email,
      business_type: 'individual',
      capabilities: { transfers: { requested: true } },
      metadata: { user_id: user.id },
    }, { idempotencyKey: `connect-${user.id}` });
    accountId = account.id;
    await admin.from('profiles').update({ stripe_account_id: accountId }).eq('id', user.id);
  }

  const appUrl = env('APP_URL');
  const link = await stripe.accountLinks.create({
    account: accountId,
    type: 'account_onboarding',
    refresh_url: `${appUrl}/account/payouts?refresh=1`,
    return_url: `${appUrl}/account/payouts?done=1`,
  });
  return json({ url: link.url });
}));
