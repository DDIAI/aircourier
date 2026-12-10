import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const MIGRATIONS = join(import.meta.dirname, '../../../supabase/migrations');
const BUYER = '00000000-0000-0000-0000-00000000000b';
const TRAVELLER = '00000000-0000-0000-0000-00000000000a';

let db: PGlite;
const as = async <T = Record<string, unknown>>(uid: string, sql: string, params: unknown[] = []) => {
  await db.exec(`set request.jwt.claim.sub = '${uid}'; set role authenticated;`);
  try {
    return await db.query<T>(sql, params);
  } finally {
    await db.exec('reset role;');
  }
};

let tripId: string;
let requestId: string;
let orderId: string;

beforeAll(async () => {
  db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(readFileSync(join(import.meta.dirname, 'supabase-stub.sql'), 'utf8'));
  for (const f of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(join(MIGRATIONS, f), 'utf8'));
  }
  await db.exec(`insert into auth.users values ('${BUYER}'), ('${TRAVELLER}');
    update profiles set identity_status = 'verified';
    update profiles set payouts_enabled = true where id = '${TRAVELLER}';`);

  tripId = (
    await as<{ id: string }>(TRAVELLER, `insert into trips (traveller_id, origin, destination, departs_on, arrives_on, capacity_kg, traveller_fee_cents)
      values ($1, 'MIA', 'POS', '2027-01-10', '2027-01-10', 10, 4000) returning id`, [TRAVELLER])
  ).rows[0]!.id;
  await as(TRAVELLER, `insert into trip_addresses values ($1, '123 Example St, Miami')`, [tripId]);
  requestId = (
    await as<{ id: string }>(BUYER, `insert into requests (buyer_id, origin, destination, item_name, category, item_value_cents, weight_kg)
      values ($1, 'MIA', 'POS', 'Headphones', 'Electronics', 30000, 1.5) returning id`, [BUYER])
  ).rows[0]!.id;
});

describe('order workflow', () => {
  it('only the traveller can accept onto their trip, and fees are computed server-side', async () => {
    await expect(as(BUYER, 'select accept_request($1, $2)', [requestId, tripId])).rejects.toThrow();
    orderId = (await as<{ id: string }>(TRAVELLER, 'select accept_request($1, $2) as id', [requestId, tripId])).rows[0]!.id;
    const o = (await db.query<{ platform_fee_cents: number; buyer_total_cents: number }>(
      'select platform_fee_cents, buyer_total_cents from orders where id = $1', [orderId])).rows[0]!;
    expect(o).toEqual({ platform_fee_cents: 1800, buyer_total_cents: 5800 });
  });

  it('hides the traveller address until the buyer has paid', async () => {
    expect((await as(BUYER, 'select * from trip_addresses where trip_id = $1', [tripId])).rows).toHaveLength(0);
    // Payment is confirmed by the Stripe webhook (service role); simulate it.
    await db.query(`update orders set status = 'paid', handover_code_hash = encode(extensions.digest('123456', 'sha256'), 'hex') where id = $1`, [orderId]);
    expect((await as(BUYER, 'select * from trip_addresses where trip_id = $1', [tripId])).rows).toHaveLength(1);
  });

  it('does not let clients edit orders or privileged profile fields directly', async () => {
    expect((await as(BUYER, `update orders set status = 'completed' where id = $1 returning id`, [orderId])).rows).toHaveLength(0);
    await expect(as(BUYER, 'update profiles set is_admin = true where id = $1', [BUYER])).rejects.toThrow(/permission denied/);
  });

  it('requires the declaration before receipt, and the buyer code for handover', async () => {
    await as(BUYER, `select advance_order($1, 'shipped_to_traveller', null, '1Z999')`, [orderId]);
    await expect(as(TRAVELLER, `select advance_order($1, 'traveller_received')`, [orderId])).rejects.toThrow();
    await as(TRAVELLER, `select record_declaration($1, array[$2])`, [orderId, `${orderId}/photo1.jpg`]);
    await as(TRAVELLER, `select advance_order($1, 'traveller_received')`, [orderId]);
    await as(TRAVELLER, `select advance_order($1, 'in_transit')`, [orderId]);
    await expect(as(TRAVELLER, `select advance_order($1, 'delivered', null, null, '000000')`, [orderId])).rejects.toThrow();
    await as(TRAVELLER, `select advance_order($1, 'delivered', null, null, '123456')`, [orderId]);
    const n = (await db.query<{ n: number }>('select count(*)::int as n from order_events where order_id = $1', [orderId])).rows[0]!.n;
    expect(n).toBe(5);
  });

  it('reveals reviews only once both sides have submitted', async () => {
    await db.query(`update orders set status = 'completed' where id = $1`, [orderId]);
    await as(BUYER, 'select submit_review($1, 5::smallint, $2)', [orderId, 'Great']);
    const before = (await db.query<{ rating_count: number }>('select rating_count from profiles where id = $1', [TRAVELLER])).rows[0]!;
    expect(before.rating_count).toBe(0);
    await as(TRAVELLER, 'select submit_review($1, 4::smallint)', [orderId]);
    const after = (await db.query('select rating_sum, rating_count from profiles where id = $1', [TRAVELLER])).rows[0];
    expect(after).toEqual({ rating_sum: 5, rating_count: 1 });
  });
});
