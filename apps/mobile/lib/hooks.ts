import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from './api';

export function useUser() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user ?? null));
    const { subscription } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null)).data;
    return () => subscription.unsubscribe();
  }, []);
  return user;
}

export function useLoad<T>(loader: () => Promise<T>, deps: readonly unknown[] = []) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [tick, setTick] = useState(0);
  const ref = useRef(loader);
  useEffect(() => {
    ref.current = loader;
  });
  const key = JSON.stringify(deps);
  useEffect(() => {
    let alive = true;
    ref.current().then(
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
