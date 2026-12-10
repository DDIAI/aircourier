# AirCourier

Verified travellers carry items in their spare luggage allowance and get paid. Rebuild of the
BringIt app, following the [rebuild plan](https://claude.ai/artifact/9axerMYYvN1n99PYa2GYgW).

Launch corridor: Miami / New York / Newark → Port of Spain.

## Layout

| Path | What it is |
| --- | --- |
| `apps/mobile` | Expo SDK 58 app (React Native 0.88, Expo Router) for buyers and travellers |
| `apps/web` | Next.js 16 site: landing, customs rules, trips, orders, admin |
| `packages/core` | Shared business rules: fees, limits, order pipeline, refunds, matching, ratings, Zod schemas |
| `packages/client` | Typed data access used by both apps (queries, SQL functions, Edge Function calls, status copy) |
| `packages/db-tests` | Runs the Supabase migrations in in-memory Postgres and tests the order workflow and access rules |
| `supabase/migrations` | Clean baseline schema with row-level security, workflow functions, storage and scheduled jobs |
| `supabase/functions` | Edge Functions: checkout, Stripe webhook, payouts, Connect onboarding, Identity, handover code, cancel, disputes |

## How money moves

1. Traveller accepts a request (`accept_request` SQL function) → order `matched`.
2. Buyer pays the traveller fee + service fee via Stripe Checkout (`create-checkout`). The charge sits in
   the platform balance (Stripe Connect *separate charges and transfers*).
3. The webhook marks the order `paid`, which reveals the traveller's receiving address to the buyer.
4. Buyer ships to the traveller → traveller inspects, photographs and declares (`record_declaration`) → in transit.
5. Handover in person with the buyer's 6-digit code (`handover-code`), or local post + buyer confirmation → `delivered`.
6. `release-payouts` transfers the traveller fee to their Connect account when the buyer confirms, or
   automatically 3 days after handover / 14 days after posting if nobody disputes.

Apps never write orders directly; every step goes through a SQL function or an Edge Function.

## Getting started

```bash
pnpm install
pnpm test          # core rules + database workflow tests
pnpm typecheck
pnpm --filter @aircourier/web dev
pnpm --filter @aircourier/mobile start
```

### Supabase (new project, not the old BringIt one)

```bash
npx supabase link --project-ref <ref>
npx supabase db push
npx supabase secrets set STRIPE_SECRET_KEY=sk_test_... STRIPE_WEBHOOK_SECRET=whsec_... \
  APP_URL=https://<your-domain> HANDOVER_CODE_SECRET=$(openssl rand -hex 32)
npx supabase functions deploy
```

Then, in the dashboard: enable `pg_cron` and `pg_net`, add Vault secrets `project_url` and
`service_role_key`, and re-run the schedule migration (or run its body in the SQL editor).

### Stripe

- Enable Connect (Express accounts) and Identity on the platform account.
- Webhook endpoint: `https://<ref>.supabase.co/functions/v1/stripe-webhook`, events:
  `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`,
  `account.updated`, `identity.verification_session.verified`, `identity.verification_session.requires_input`,
  `identity.verification_session.canceled`, `charge.dispute.created`.
- Travellers outside the US, UK, EEA, Canada and Switzerland (e.g. Trinidad and Tobago) can't receive Connect
  transfers from a US platform; that needs Stripe Global Payouts. Confirm with Stripe before opening those countries.

### Environment

Copy `.env.example`. Apps only ever get the Supabase URL and publishable key. Stripe keys live only in
Edge Function secrets.

## Keeping rules in step

The platform fee and the order transitions exist in TypeScript (`packages/core`) and in SQL
(`platform_fee_cents`, `advance_order`). Change both together; the tests cover each side.

## Trying it locally without Stripe

Sign in with the email code, then mark your test accounts as verified in the SQL editor
(Stripe Identity and Connect normally do this):

```sql
update profiles set identity_status = 'verified', payouts_enabled = true where id = '<user id>';
```

Payment needs Stripe test keys and the webhook (use `stripe listen --forward-to <functions url>/stripe-webhook`).

## Status

- Phase 0 (foundations): done.
- Phase 1 (core loop screens): built on web and mobile. Sign-in by email code, account with identity
  and payout setup, post trips and requests, ranked matches, accept, pay, ship, inspect and declare
  with photos, handover code, local post option, release payment, cancel, disputes, chat, ratings,
  admin dispute decisions.
- Not yet run against a live Supabase project and Stripe test account; that is the next step.
