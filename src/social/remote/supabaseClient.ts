import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL, isRemoteConfigured } from './config';

let client: SupabaseClient | null = null;

/** Lazily create the shared Supabase client (null when unconfigured). */
export function getSupabase(): SupabaseClient | null {
  if (!isRemoteConfigured()) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true },
    });
  }
  return client;
}
