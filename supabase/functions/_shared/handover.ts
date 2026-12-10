import { env } from './env.ts';

const enc = new TextEncoder();

/**
 * The buyer's 6-digit handover code is derived from the order id with a server secret,
 * so it never has to be stored. Only its SHA-256 hash is written to the order, which the
 * advance_order() SQL function checks when the traveller hands the item over.
 */
export async function handoverCode(orderId: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(env('HANDOVER_CODE_SECRET')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(orderId)));
  const n = ((sig[0]! << 24) | (sig[1]! << 16) | (sig[2]! << 8) | sig[3]!) >>> 0;
  return String(n % 1_000_000).padStart(6, '0');
}

export async function sha256Hex(s: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
  return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('');
}
