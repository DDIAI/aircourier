import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { createApi } from '@aircourier/client';

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'http://localhost:54321',
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? 'missing-key',
  { auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } },
);

export const api = createApi(supabase);
