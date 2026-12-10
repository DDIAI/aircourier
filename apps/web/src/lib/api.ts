"use client";

import { createBrowserClient } from "@supabase/ssr";
import { createApi, type Api } from "@aircourier/client";
import type { SupabaseClient } from "@supabase/supabase-js";

let sb: SupabaseClient | null = null;
let api: Api | null = null;

export const isConfigured = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

/** Lazily created so static prerendering never needs Supabase credentials. */
export function supabase(): SupabaseClient {
  if (!sb) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) throw new Error("Supabase is not configured. Copy .env.example to .env.local.");
    sb = createBrowserClient(url, key);
  }
  return sb;
}

export function getApi(): Api {
  if (!api) api = createApi(supabase());
  return api;
}
