import Stripe from 'stripe';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from './env.ts';
import { HttpError } from './http.ts';

export const stripe = new Stripe(env('STRIPE_SECRET_KEY'), {
  httpClient: Stripe.createFetchHttpClient(),
});

/** Service-role client: bypasses RLS. Only use after checking who the caller is. */
export const admin: SupabaseClient = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false },
});

/** Returns the signed-in user for this request, or throws 401. */
export async function requireUser(req: Request) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer /, '');
  if (!token) throw new HttpError(401, 'Sign in required');
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'Sign in required');
  return data.user;
}

export async function requireAdmin(req: Request) {
  const user = await requireUser(req);
  const { data } = await admin.from('profiles').select('is_admin').eq('id', user.id).single();
  if (!data?.is_admin) throw new HttpError(403, 'Admins only');
  return user;
}

export async function logEvent(orderId: string, from: string | null, to: string, actorRole: string, actorId?: string, note?: string) {
  await admin.from('order_events').insert({ order_id: orderId, from_status: from, to_status: to, actor_role: actorRole, actor_id: actorId ?? null, note: note ?? null });
}
