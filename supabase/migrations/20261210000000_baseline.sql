-- AirCourier baseline schema
-- Replaces the ~100 incremental BringIt migrations with one clean starting point.
-- Principles:
--   * Apps may read through row-level security, but every change to an order, payment,
--     verification or rating goes through a SECURITY DEFINER function or an Edge Function
--     using the service role.
--   * Money is stored as integer cents.
--   * The traveller's receiving address is only visible to a buyer once that buyer has paid.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.order_status as enum (
  'matched', 'payment_pending', 'paid', 'shipped_to_traveller', 'traveller_received',
  'in_transit', 'posted_locally', 'delivered', 'completed', 'disputed', 'cancelled'
);
create type public.trip_status as enum ('open', 'full', 'departed', 'completed', 'cancelled');
create type public.request_status as enum ('open', 'matched', 'cancelled', 'expired');
create type public.verification_status as enum ('unverified', 'pending', 'verified', 'failed');
create type public.evidence_kind as enum ('receipt', 'pickup_photo', 'declaration', 'handover_photo', 'local_post_receipt', 'dispute');

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_alias text not null unique,           -- public name shown to other users
  avatar_path text,
  bio text check (char_length(bio) <= 500),
  home_country char(2),
  -- server-managed columns (no client UPDATE grant)
  identity_status public.verification_status not null default 'unverified',
  stripe_account_id text unique,
  payouts_enabled boolean not null default false,
  is_admin boolean not null default false,
  rating_sum integer not null default 0,
  rating_count integer not null default 0,
  completed_deliveries integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Private contact details: only the user and admins can read them.
create table public.profile_private (
  id uuid primary key references public.profiles (id) on delete cascade,
  full_name text,
  phone text,
  updated_at timestamptz not null default now()
);

create table public.user_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  document text not null,          -- 'terms', 'privacy', 'traveller_rules'
  version text not null,
  accepted_at timestamptz not null default now()
);

create table public.identity_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  provider text not null default 'stripe_identity',
  provider_session_id text not null unique,
  status public.verification_status not null default 'pending',
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Trips and requests
-- ---------------------------------------------------------------------------
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  traveller_id uuid not null references public.profiles (id) on delete cascade,
  origin char(3) not null,
  destination char(3) not null,
  departs_on date not null,
  arrives_on date not null,
  capacity_kg numeric(5,2) not null check (capacity_kg > 0 and capacity_kg <= 46),
  used_kg numeric(5,2) not null default 0,
  committed_value_cents integer not null default 0,
  traveller_fee_cents integer not null check (traveller_fee_cents between 500 and 50000),
  status public.trip_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (arrives_on >= departs_on),
  check (used_kg <= capacity_kg),
  check (committed_value_cents <= 300000)
);

-- Where buyers ship the item. Kept apart so it can be hidden until payment.
create table public.trip_addresses (
  trip_id uuid primary key references public.trips (id) on delete cascade,
  address text not null check (char_length(address) <= 500)
);

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  origin char(3) not null,
  destination char(3) not null,
  item_name text not null check (char_length(item_name) between 2 and 120),
  product_url text check (product_url ~ '^https://'),
  category text not null,
  item_value_cents integer not null check (item_value_cents > 0 and item_value_cents <= 150000),
  weight_kg numeric(5,2) not null check (weight_kg > 0 and weight_kg <= 23),
  needed_by date,
  max_traveller_fee_cents integer,
  status public.request_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Orders (a request carried on a trip)
-- ---------------------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.requests (id),
  trip_id uuid not null references public.trips (id),
  buyer_id uuid not null references public.profiles (id),
  traveller_id uuid not null references public.profiles (id),
  status public.order_status not null default 'matched',
  item_value_cents integer not null,
  weight_kg numeric(5,2) not null,
  traveller_fee_cents integer not null,
  platform_fee_cents integer not null,
  buyer_total_cents integer generated always as (traveller_fee_cents + platform_fee_cents) stored,
  retailer_tracking text,
  local_tracking text,
  handover_code_hash text,
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text unique,
  stripe_charge_id text,
  stripe_transfer_id text unique,
  stripe_refund_id text,
  delivered_at timestamptz,
  auto_release_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (buyer_id <> traveller_id)
);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  actor_id uuid,
  actor_role text not null,
  note text,
  created_at timestamptz not null default now()
);

create table public.order_evidence (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  kind public.evidence_kind not null,
  storage_path text,
  data jsonb not null default '{}'::jsonb,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.messages (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  sender_id uuid not null references public.profiles (id),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  reviewer_id uuid not null references public.profiles (id),
  reviewee_id uuid not null references public.profiles (id),
  stars smallint not null check (stars between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  revealed boolean not null default false,
  created_at timestamptz not null default now(),
  unique (order_id, reviewer_id)
);

create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders (id) on delete cascade,
  opened_by uuid not null references public.profiles (id),
  status_before public.order_status not null,
  reason text not null check (char_length(reason) between 10 and 2000),
  resolution text,
  resolved_by uuid references public.profiles (id),
  refund_cents integer,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- Stripe webhook idempotency
create table public.stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index on public.trips (origin, destination, departs_on) where status = 'open';
create index on public.trips (traveller_id);
create index on public.requests (origin, destination, created_at) where status = 'open';
create index on public.requests (buyer_id);
create index on public.orders (buyer_id);
create index on public.orders (traveller_id);
create index on public.orders (trip_id);
create index on public.orders (auto_release_at) where status = 'delivered';
create index on public.order_events (order_id);
create index on public.order_evidence (order_id);
create index on public.messages (order_id, created_at);
create index on public.reviews (reviewee_id);
create index on public.identity_verifications (user_id);
create index on public.user_consents (user_id);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.trips for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.requests for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.orders for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.identity_verifications for each row execute function public.set_updated_at();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.is_order_party(p_order_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.orders o
    where o.id = p_order_id and auth.uid() in (o.buyer_id, o.traveller_id)
  );
$$;

-- Mirrors platformFee() in packages/core/src/fees.ts. Keep the two in step (tests cover the TS side).
create or replace function public.platform_fee_cents(p_item_value_cents integer) returns integer
language sql immutable set search_path = '' as $$
  select greatest(500, case
    when p_item_value_cents <= 5000 then 500
    when p_item_value_cents <= 15000 then round(p_item_value_cents * 0.08)
    when p_item_value_cents <= 50000 then round(p_item_value_cents * 0.06)
    when p_item_value_cents <= 100000 then round(p_item_value_cents * 0.05)
    else round(p_item_value_cents * 0.04)
  end)::integer;
$$;

-- New auth user -> profile with a random public alias.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_alias)
  values (new.id, 'courier-' || encode(extensions.gen_random_bytes(5), 'hex'));
  insert into public.profile_private (id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Order workflow (user-triggered steps). Payment steps (paid, completed, refunds)
-- are applied by Edge Functions with the service role.
-- ---------------------------------------------------------------------------

-- Traveller accepts an open request onto one of their open trips.
create or replace function public.accept_request(p_request_id uuid, p_trip_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_trip public.trips;
  v_req public.requests;
  v_me public.profiles;
  v_order_id uuid;
begin
  select * into v_me from public.profiles where id = auth.uid();
  if v_me.id is null then raise exception 'not signed in'; end if;
  if v_me.identity_status <> 'verified' then raise exception 'verify your identity first'; end if;
  if not v_me.payouts_enabled then raise exception 'finish payout setup first'; end if;

  select * into v_trip from public.trips where id = p_trip_id for update;
  if v_trip.traveller_id is distinct from v_me.id then raise exception 'not your trip'; end if;
  if v_trip.status <> 'open' then raise exception 'trip is not open'; end if;

  select * into v_req from public.requests where id = p_request_id for update;
  if v_req.status is distinct from 'open' then raise exception 'request is not open'; end if;
  if v_req.buyer_id = v_me.id then raise exception 'cannot carry your own request'; end if;
  if (v_req.origin, v_req.destination) <> (v_trip.origin, v_trip.destination) then raise exception 'route does not match'; end if;
  if v_req.needed_by is not null and v_trip.departs_on > v_req.needed_by then raise exception 'trip departs too late'; end if;
  if v_trip.used_kg + v_req.weight_kg > v_trip.capacity_kg then raise exception 'not enough space'; end if;
  if v_trip.committed_value_cents + v_req.item_value_cents > 300000 then raise exception 'trip value limit reached'; end if;

  update public.trips
     set used_kg = used_kg + v_req.weight_kg,
         committed_value_cents = committed_value_cents + v_req.item_value_cents
   where id = v_trip.id;
  update public.requests set status = 'matched' where id = v_req.id;

  insert into public.orders (request_id, trip_id, buyer_id, traveller_id, item_value_cents, weight_kg,
                             traveller_fee_cents, platform_fee_cents)
  values (v_req.id, v_trip.id, v_req.buyer_id, v_me.id, v_req.item_value_cents, v_req.weight_kg,
          v_trip.traveller_fee_cents, public.platform_fee_cents(v_req.item_value_cents))
  returning id into v_order_id;

  insert into public.order_events (order_id, to_status, actor_id, actor_role)
  values (v_order_id, 'matched', v_me.id, 'traveller');
  return v_order_id;
end $$;

-- Steps a buyer or traveller can take. Mirrors TRANSITIONS in packages/core/src/orders.ts.
create or replace function public.advance_order(
  p_order_id uuid,
  p_to public.order_status,
  p_note text default null,
  p_tracking text default null,
  p_handover_code text default null
) returns public.order_status
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
  v_role text;
  v_ok boolean := false;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.id is null then raise exception 'order not found'; end if;
  v_role := case auth.uid() when v_order.buyer_id then 'buyer' when v_order.traveller_id then 'traveller' else null end;
  if v_role is null then raise exception 'not a party to this order'; end if;

  v_ok := case
    when v_role = 'buyer' and v_order.status = 'paid' and p_to = 'shipped_to_traveller' then true
    when v_role = 'traveller' and v_order.status = 'shipped_to_traveller' and p_to = 'traveller_received' then
      exists (select 1 from public.order_evidence e where e.order_id = v_order.id and e.kind = 'declaration')
    when v_role = 'traveller' and v_order.status = 'traveller_received' and p_to = 'in_transit' then true
    when v_role = 'traveller' and v_order.status = 'in_transit' and p_to = 'posted_locally' then p_tracking is not null
    when v_role = 'traveller' and v_order.status = 'in_transit' and p_to = 'delivered' then
      v_order.handover_code_hash is not null
      and v_order.handover_code_hash = encode(extensions.digest(coalesce(p_handover_code, ''), 'sha256'), 'hex')
    when v_role = 'buyer' and v_order.status = 'posted_locally' and p_to = 'delivered' then true
    else false
  end;
  if not v_ok then raise exception 'cannot move order from % to % as %', v_order.status, p_to, v_role; end if;

  update public.orders set
    status = p_to,
    retailer_tracking = case when p_to = 'shipped_to_traveller' then coalesce(p_tracking, retailer_tracking) else retailer_tracking end,
    local_tracking = case when p_to = 'posted_locally' then p_tracking else local_tracking end,
    delivered_at = case when p_to = 'delivered' then now() else delivered_at end,
    auto_release_at = case when p_to = 'delivered' then now() + interval '3 days'
                           when p_to = 'posted_locally' then now() + interval '14 days'
                           else auto_release_at end
  where id = v_order.id;

  insert into public.order_events (order_id, from_status, to_status, actor_id, actor_role, note)
  values (v_order.id, v_order.status, p_to, auth.uid(), v_role, p_note);
  return p_to;
end $$;

-- Traveller's checklist when the item arrives with them. Required before 'traveller_received'.
create or replace function public.record_declaration(p_order_id uuid, p_photo_paths text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.orders where id = p_order_id and traveller_id = auth.uid()
                 and status = 'shipped_to_traveller') then
    raise exception 'not allowed';
  end if;
  if coalesce(array_length(p_photo_paths, 1), 0) < 1 then raise exception 'add at least one photo'; end if;
  insert into public.order_evidence (order_id, kind, data, created_by)
  values (p_order_id, 'declaration', jsonb_build_object(
    'inspected_contents', true, 'matches_receipt', true, 'no_prohibited_items', true,
    'will_declare_at_customs', true, 'photos', to_jsonb(p_photo_paths)), auth.uid());
end $$;

create or replace function public.open_dispute(p_order_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_order public.orders;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if auth.uid() not in (v_order.buyer_id, v_order.traveller_id) then raise exception 'not allowed'; end if;
  if v_order.status not in ('paid','shipped_to_traveller','traveller_received','in_transit','posted_locally','delivered') then
    raise exception 'cannot dispute in status %', v_order.status;
  end if;
  insert into public.disputes (order_id, opened_by, status_before, reason) values (p_order_id, auth.uid(), v_order.status, p_reason);
  update public.orders set status = 'disputed', auto_release_at = null where id = p_order_id;
  insert into public.order_events (order_id, from_status, to_status, actor_id, actor_role, note)
  values (p_order_id, v_order.status, 'disputed', auth.uid(),
          case when auth.uid() = v_order.buyer_id then 'buyer' else 'traveller' end, p_reason);
end $$;

-- Reviews: only after completion, one per side; both revealed when both are in.
create or replace function public.submit_review(p_order_id uuid, p_stars smallint, p_comment text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_order public.orders; v_reviewee uuid;
begin
  select * into v_order from public.orders where id = p_order_id;
  if v_order.status <> 'completed' then raise exception 'order not completed'; end if;
  v_reviewee := case auth.uid() when v_order.buyer_id then v_order.traveller_id
                                when v_order.traveller_id then v_order.buyer_id end;
  if v_reviewee is null then raise exception 'not allowed'; end if;
  insert into public.reviews (order_id, reviewer_id, reviewee_id, stars, comment)
  values (p_order_id, auth.uid(), v_reviewee, p_stars, p_comment);
  if (select count(*) from public.reviews where order_id = p_order_id) = 2 then
    perform public.reveal_reviews(p_order_id);
  end if;
end $$;

-- Also called by a scheduled job after LIMITS.reviewRevealDays.
create or replace function public.reveal_reviews(p_order_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in update public.reviews set revealed = true
           where order_id = p_order_id and not revealed returning reviewee_id, stars
  loop
    update public.profiles set rating_sum = rating_sum + r.stars, rating_count = rating_count + 1
    where id = r.reviewee_id;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.profile_private enable row level security;
alter table public.user_consents enable row level security;
alter table public.identity_verifications enable row level security;
alter table public.trips enable row level security;
alter table public.trip_addresses enable row level security;
alter table public.requests enable row level security;
alter table public.orders enable row level security;
alter table public.order_events enable row level security;
alter table public.order_evidence enable row level security;
alter table public.messages enable row level security;
alter table public.reviews enable row level security;
alter table public.disputes enable row level security;
alter table public.stripe_events enable row level security; -- service role only

create policy "profiles are public" on public.profiles for select using (true);
create policy "update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "own private details" on public.profile_private for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());
create policy "update own private details" on public.profile_private for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "own consents" on public.user_consents for select to authenticated using (user_id = (select auth.uid()));
create policy "record own consent" on public.user_consents for insert to authenticated with check (user_id = (select auth.uid()));

create policy "own verifications" on public.identity_verifications for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

create policy "trips are public" on public.trips for select using (true);
create policy "create own trip" on public.trips for insert to authenticated
  with check (traveller_id = (select auth.uid())
              and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.identity_status = 'verified'));
create policy "edit own open trip" on public.trips for update to authenticated
  using (traveller_id = (select auth.uid()) and status = 'open')
  with check (traveller_id = (select auth.uid()));

create policy "address for traveller and paid buyers" on public.trip_addresses for select to authenticated
  using (
    exists (select 1 from public.trips t where t.id = trip_id and t.traveller_id = (select auth.uid()))
    or exists (select 1 from public.orders o where o.trip_id = trip_addresses.trip_id and o.buyer_id = (select auth.uid())
               and o.status in ('paid','shipped_to_traveller','traveller_received','in_transit','posted_locally','delivered','disputed'))
    or public.is_admin()
  );
create policy "traveller sets address" on public.trip_addresses for insert to authenticated
  with check (exists (select 1 from public.trips t where t.id = trip_id and t.traveller_id = (select auth.uid())));
create policy "traveller edits address" on public.trip_addresses for update to authenticated
  using (exists (select 1 from public.trips t where t.id = trip_id and t.traveller_id = (select auth.uid())));

create policy "requests are visible to signed-in users" on public.requests for select to authenticated using (true);
create policy "create own request" on public.requests for insert to authenticated
  with check (buyer_id = (select auth.uid())
              and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.identity_status = 'verified'));
create policy "edit own open request" on public.requests for update to authenticated
  using (buyer_id = (select auth.uid()) and status = 'open')
  with check (buyer_id = (select auth.uid()) and status in ('open', 'cancelled'));

create policy "parties see their orders" on public.orders for select to authenticated
  using ((select auth.uid()) in (buyer_id, traveller_id) or public.is_admin());
-- No insert/update/delete policies: orders change only through the functions above or the service role.

create policy "parties see order events" on public.order_events for select to authenticated
  using (public.is_order_party(order_id) or public.is_admin());
create policy "parties see evidence" on public.order_evidence for select to authenticated
  using (public.is_order_party(order_id) or public.is_admin());
create policy "parties add evidence" on public.order_evidence for insert to authenticated
  with check (created_by = (select auth.uid()) and public.is_order_party(order_id) and kind <> 'declaration');

create policy "parties read messages" on public.messages for select to authenticated
  using (public.is_order_party(order_id) or public.is_admin());
create policy "parties send messages" on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and public.is_order_party(order_id));

create policy "revealed reviews are public" on public.reviews for select
  using (revealed or reviewer_id = (select auth.uid()) or public.is_admin());

create policy "parties see disputes" on public.disputes for select to authenticated
  using (public.is_order_party(order_id) or public.is_admin());

-- ---------------------------------------------------------------------------
-- Column privileges: clients may only edit harmless profile fields.
-- ---------------------------------------------------------------------------
revoke update on public.profiles from anon, authenticated;
grant update (display_alias, avatar_path, bio, home_country) on public.profiles to authenticated;
revoke update on public.trips from anon, authenticated;
grant update (departs_on, arrives_on, capacity_kg, traveller_fee_cents, status) on public.trips to authenticated;
revoke update on public.requests from anon, authenticated;
grant update (item_name, product_url, category, needed_by, max_traveller_fee_cents, status) on public.requests to authenticated;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.reveal_reviews(uuid) from public, anon, authenticated;
revoke execute on function public.accept_request(uuid, uuid) from public, anon;
revoke execute on function public.advance_order(uuid, public.order_status, text, text, text) from public, anon;
revoke execute on function public.record_declaration(uuid, text[]) from public, anon;
revoke execute on function public.open_dispute(uuid, text) from public, anon;
revoke execute on function public.submit_review(uuid, smallint, text) from public, anon;
grant execute on function public.accept_request(uuid, uuid) to authenticated;
grant execute on function public.advance_order(uuid, public.order_status, text, text, text) to authenticated;
grant execute on function public.record_declaration(uuid, text[]) to authenticated;
grant execute on function public.open_dispute(uuid, text) to authenticated;
grant execute on function public.submit_review(uuid, smallint, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: private bucket for receipts and photos, path = <order_id>/<file>
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('order-evidence', 'order-evidence', false)
on conflict (id) do nothing;

create policy "parties read order files" on storage.objects for select to authenticated
  using (bucket_id = 'order-evidence' and public.is_order_party(((storage.foldername(name))[1])::uuid));
create policy "parties upload order files" on storage.objects for insert to authenticated
  with check (bucket_id = 'order-evidence' and public.is_order_party(((storage.foldername(name))[1])::uuid));

-- Realtime for chat and order status
alter publication supabase_realtime add table public.messages, public.orders;
