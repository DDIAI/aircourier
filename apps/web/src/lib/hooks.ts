"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import type { Profile } from "@aircourier/client";
import { getApi, isConfigured, supabase } from "./api";

export function useUser() {
  // undefined while loading; null when signed out (or Supabase isn't configured)
  const [user, setUser] = useState<User | null | undefined>(() => (isConfigured() ? undefined : null));
  useEffect(() => {
    if (!isConfigured()) return;
    const sb = supabase();
    sb.auth.getUser().then(({ data }) => setUser(data.user ?? null));
    const { subscription } = sb.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null)).data;
    return () => subscription.unsubscribe();
  }, []);
  return user;
}

/** Runs an async loader when `deps` change, exposing data, error and a reload function. */
export function useLoad<T>(loader: () => Promise<T>, deps: readonly unknown[] = []) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [tick, setTick] = useState(0);
  const loaderRef = useRef(loader);
  useEffect(() => {
    loaderRef.current = loader;
  });
  const key = JSON.stringify(deps);
  useEffect(() => {
    let alive = true;
    loaderRef.current().then(
      (data) => alive && setState({ data, loading: false }),
      (e: Error) => alive && setState((s) => ({ ...s, error: e.message, loading: false })),
    );
    return () => {
      alive = false;
    };
  }, [key, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

export function useProfile() {
  return useLoad<{ profile: Profile } | null>(async () => {
    const { data } = await supabase().auth.getUser();
    if (!data.user) return null;
    return getApi().myProfile();
  });
}

/** Wraps an action with busy/error state for buttons and forms. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const run = useCallback(async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(undefined);
    try {
      await fn();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run };
}
