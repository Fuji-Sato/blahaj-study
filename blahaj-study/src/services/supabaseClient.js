import { createClient } from '@supabase/supabase-js';

// Set these in .env (local) or Vercel → Project → Settings → Environment Variables.
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** null when the env vars are missing → the app runs in on-device mode. */
export const supabase =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      })
    : null;

export const cloudEnabled = !!supabase;
