import type { SupabaseClient } from '@supabase/supabase-js';
import {
  createRequestSchema,
  createTripSchema,
  nextStatuses,
  rankTrips,
  type CreateRequestInput,
  type CreateTripInput,
  type OrderStatus,
} from '@aircourier/core';
import type { Message, Order, OrderEvent, PrivateProfile, Profile, Request, Review, Trip } from './types.ts';

const PUBLIC_PROFILE = 'id, display_alias, avatar_path, identity_status, rating_sum, rating_count, completed_deliveries';
const ORDER_SELECT = `*, request:requests(item_name, category, product_url), trip:trips(origin, destination, departs_on, arrives_on),
  buyer:profiles!orders_buyer_id_fkey(${PUBLIC_PROFILE}), traveller:profiles!orders_traveller_id_fkey(${PUBLIC_PROFILE})`;

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

/** Thin, typed wrapper over Supabase used by both apps. All writes that matter go through SQL or Edge Functions. */
export function createApi(sb: SupabaseClient) {
  const fn = async <T>(name: string, body: Record<string, unknown> = {}): Promise<T> => {
    const { data, error } = await sb.functions.invoke<T>(name, { body });
    if (error) {
      // Edge Functions return { error } JSON; surface that message when present.
      const ctx = (error as { context?: Response }).context;
      const msg = ctx && typeof ctx.json === 'function' ? (await ctx.json().catch(() => null))?.error : null;
      throw new Error(msg ?? error.message);
    }
    return data as T;
  };

  const userId = async () => {
    const { data } = await sb.auth.getUser();
    if (!data.user) throw new Error('Please sign in');
    return data.user.id;
  };

  return {
    // ---- auth ----
    sendCode: async (email: string) => must(await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } })),
    verifyCode: async (email: string, token: string) => must(await sb.auth.verifyOtp({ email, token, type: 'email' })),
    signOut: () => sb.auth.signOut(),

    // ---- profile ----
    myProfile: async () => {
      const id = await userId();
      const [p, priv] = await Promise.all([
        sb.from('profiles').select('*').eq('id', id).single(),
        sb.from('profile_private').select('*').eq('id', id).single(),
      ]);
      return { profile: must(p) as Profile, private: must(priv) as PrivateProfile };
    },
    updateProfile: async (patch: Partial<Pick<Profile, 'display_alias' | 'bio' | 'home_country'>>) => {
      const id = await userId();
      must(await sb.from('profiles').update(patch).eq('id', id));
    },
    updatePrivate: async (patch: Partial<Pick<PrivateProfile, 'full_name' | 'phone'>>) => {
      const id = await userId();
      must(await sb.from('profile_private').update(patch).eq('id', id));
    },
    acceptTerms: async (version: string) => {
      const id = await userId();
      must(await sb.from('user_consents').insert([
        { user_id: id, document: 'terms', version },
        { user_id: id, document: 'traveller_rules', version },
      ]));
    },
    startIdentityCheck: () => fn<{ url: string; clientSecret: string }>('identity-session'),
    startPayoutSetup: (country: string) => fn<{ url: string }>('connect-onboarding', { country }),

    // ---- trips ----
    openTrips: async () =>
      must(await sb.from('trips').select(`*, traveller:profiles!trips_traveller_id_fkey(${PUBLIC_PROFILE})`)
        .eq('status', 'open').gte('departs_on', new Date().toISOString().slice(0, 10))
        .order('departs_on').limit(100)) as Trip[],
    myTrips: async () => {
      const id = await userId();
      return must(await sb.from('trips').select('*').eq('traveller_id', id).order('departs_on', { ascending: false })) as Trip[];
    },
    createTrip: async (input: CreateTripInput & { address: string }) => {
      const t = createTripSchema.parse(input);
      const id = await userId();
      const trip = must(await sb.from('trips').insert({
        traveller_id: id, origin: t.origin, destination: t.destination, departs_on: t.departsOn,
        arrives_on: t.arrivesOn, capacity_kg: t.capacityKg, traveller_fee_cents: t.travellerFeeCents,
      }).select('id').single()) as { id: string };
      must(await sb.from('trip_addresses').insert({ trip_id: trip.id, address: input.address }));
      return trip.id;
    },
    tripAddress: async (tripId: string) =>
      ((await sb.from('trip_addresses').select('address').eq('trip_id', tripId).maybeSingle()).data?.address as string | undefined) ?? null,

    // ---- requests ----
    openRequests: async () =>
      must(await sb.from('requests').select(`*, buyer:profiles!requests_buyer_id_fkey(${PUBLIC_PROFILE})`)
        .eq('status', 'open').order('created_at', { ascending: false }).limit(100)) as Request[],
    myRequests: async () => {
      const id = await userId();
      return must(await sb.from('requests').select('*').eq('buyer_id', id).order('created_at', { ascending: false })) as Request[];
    },
    createRequest: async (input: CreateRequestInput) => {
      const r = createRequestSchema.parse(input);
      const id = await userId();
      return (must(await sb.from('requests').insert({
        buyer_id: id, origin: r.origin, destination: r.destination, item_name: r.itemName,
        product_url: r.productUrl ?? null, category: r.category, item_value_cents: r.itemValueCents,
        weight_kg: r.weightKg, needed_by: r.neededBy, max_traveller_fee_cents: r.maxTravellerFeeCents ?? null,
      }).select('id').single()) as { id: string }).id;
    },
    cancelRequest: async (requestId: string) => must(await sb.from('requests').update({ status: 'cancelled' }).eq('id', requestId)),

    /** Trips that can carry a request, best first. */
    matchesFor: async (req: Request) => {
      const trips = must(await sb.from('trips').select(`*, traveller:profiles!trips_traveller_id_fkey(${PUBLIC_PROFILE})`)
        .eq('status', 'open').eq('origin', req.origin).eq('destination', req.destination)) as Trip[];
      return rankTrips({
        origin: req.origin, destination: req.destination, neededBy: req.needed_by, weightKg: Number(req.weight_kg),
        value: req.item_value_cents, maxTravellerFee: req.max_traveller_fee_cents ?? undefined,
      }, trips.map((t) => ({
        id: t.id, origin: t.origin, destination: t.destination, departsOn: t.departs_on,
        capacityKg: Number(t.capacity_kg), usedKg: Number(t.used_kg), committedValue: t.committed_value_cents,
        travellerFee: t.traveller_fee_cents, travellerRatingSum: t.traveller?.rating_sum ?? 0,
        travellerRatingCount: t.traveller?.rating_count ?? 0,
      }))).map(({ trip, score }) => ({ trip: trips.find((t) => t.id === trip.id)!, score }));
    },
    acceptRequest: async (requestId: string, tripId: string) =>
      must(await sb.rpc('accept_request', { p_request_id: requestId, p_trip_id: tripId })) as string,

    // ---- orders ----
    myOrders: async () => {
      const id = await userId();
      return must(await sb.from('orders').select(ORDER_SELECT).or(`buyer_id.eq.${id},traveller_id.eq.${id}`)
        .order('updated_at', { ascending: false })) as Order[];
    },
    order: async (orderId: string) => must(await sb.from('orders').select(ORDER_SELECT).eq('id', orderId).single()) as Order,
    orderEvents: async (orderId: string) =>
      must(await sb.from('order_events').select('*').eq('order_id', orderId).order('created_at')) as OrderEvent[],
    advance: async (orderId: string, to: OrderStatus, opts: { note?: string; tracking?: string; handoverCode?: string } = {}) =>
      must(await sb.rpc('advance_order', {
        p_order_id: orderId, p_to: to, p_note: opts.note ?? null, p_tracking: opts.tracking ?? null,
        p_handover_code: opts.handoverCode ?? null,
      })),
    uploadEvidence: async (orderId: string, file: Blob | ArrayBuffer, ext: string, contentType: string) => {
      const path = `${orderId}/${crypto.randomUUID()}.${ext}`;
      must(await sb.storage.from('order-evidence').upload(path, file, { contentType }));
      return path;
    },
    recordDeclaration: async (orderId: string, photoPaths: string[]) =>
      must(await sb.rpc('record_declaration', { p_order_id: orderId, p_photo_paths: photoPaths })),
    openDispute: async (orderId: string, reason: string) =>
      must(await sb.rpc('open_dispute', { p_order_id: orderId, p_reason: reason })),
    pay: (orderId: string) => fn<{ url: string }>('create-checkout', { orderId }),
    handoverCode: (orderId: string) => fn<{ code: string }>('handover-code', { orderId }),
    confirmAndRelease: (orderId: string) => fn<{ released: boolean }>('release-payouts', { orderId }),
    cancelOrder: (orderId: string, reason?: string) => fn<{ refundedCents: number }>('cancel-order', { orderId, reason }),

    // ---- chat ----
    messages: async (orderId: string) =>
      must(await sb.from('messages').select('*').eq('order_id', orderId).order('created_at').limit(500)) as Message[],
    sendMessage: async (orderId: string, body: string) => {
      const id = await userId();
      must(await sb.from('messages').insert({ order_id: orderId, sender_id: id, body }));
    },
    /** Live updates for one order's chat and status. Returns an unsubscribe function. */
    watchOrder: (orderId: string, onChange: (what: 'message' | 'order') => void) => {
      const ch = sb.channel(`order-${orderId}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `order_id=eq.${orderId}` }, () => onChange('message'))
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${orderId}` }, () => onChange('order'))
        .subscribe();
      return () => { void sb.removeChannel(ch); };
    },

    // ---- reviews ----
    myReviewFor: async (orderId: string) => {
      const id = await userId();
      return (await sb.from('reviews').select('*').eq('order_id', orderId).eq('reviewer_id', id).maybeSingle()).data as Review | null;
    },
    submitReview: async (orderId: string, stars: number, comment?: string) =>
      must(await sb.rpc('submit_review', { p_order_id: orderId, p_stars: stars, p_comment: comment ?? null })),

    // ---- admin ----
    disputes: async () =>
      must(await sb.from('disputes').select('*, order:orders(id, status, buyer_total_cents, traveller_fee_cents)')
        .is('resolved_at', null).order('created_at')) as Array<{ id: string; order_id: string; reason: string; created_at: string; order: Pick<Order, 'id' | 'status' | 'buyer_total_cents' | 'traveller_fee_cents'> }>,
    resolveDispute: (input: { orderId: string; outcome: 'refund_buyer'; refundCents: number; note: string } | { orderId: string; outcome: 'pay_traveller'; note: string }) =>
      fn<{ ok: boolean }>('resolve-dispute', input),
  };
}

export type Api = ReturnType<typeof createApi>;

/** Which actions the UI should offer for an order, by role. */
export function roleIn(order: Pick<Order, 'buyer_id' | 'traveller_id'>, userId: string): 'buyer' | 'traveller' | null {
  return order.buyer_id === userId ? 'buyer' : order.traveller_id === userId ? 'traveller' : null;
}

export { nextStatuses };
