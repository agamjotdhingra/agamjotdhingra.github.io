import { createClient, SupabaseClient } from '@supabase/supabase-js';

const rawUrl = import.meta.env.VITE_SUPABASE_URL;
const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Clean up whitespace, enclosing quotes, or accidental placeholder brackets
const supabaseUrl = typeof rawUrl === 'string'
  ? rawUrl.trim().replace(/^["']|["']$/g, '').replace(/[<>]/g, '')
  : undefined;

const supabaseAnonKey = typeof rawKey === 'string'
  ? rawKey.trim().replace(/^["']|["']$/g, '')
  : undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  !supabaseUrl.includes('your-project-id') &&
  !supabaseAnonKey.includes('your-anon-key')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured && supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    })
  : null;

/**
 * Supabase returns plain error objects (PostgrestError / AuthError) that are
 * NOT `instanceof Error`, so `err instanceof Error ? err.message : fallback`
 * hides the real cause. This extracts a readable message from any shape.
 */
export function getErrorMessage(err: unknown, fallback: string): string {
  if (!err) return fallback;
  if (typeof err === 'string') return err;
  if (typeof err === 'object') {
    const e = err as { message?: unknown; details?: unknown; hint?: unknown; code?: unknown };
    const message = typeof e.message === 'string' ? e.message : '';
    if (e.code === '42501' || /row-level security/i.test(message)) {
      return 'Permission denied by the database. Your admin session may have expired: sign out and sign in again. If it persists, run migration_v1.3.sql in the Supabase SQL editor.';
    }
    if (/JWT expired|invalid JWT|refresh token/i.test(message)) {
      return 'Your admin session expired. Please sign out and sign in again.';
    }
    if (/Failed to fetch|NetworkError|Load failed/i.test(message)) {
      return 'Could not reach Supabase. The project may be paused (free tier pauses after ~7 days idle) — restore it from the Supabase dashboard.';
    }
    const parts = [message, typeof e.details === 'string' ? e.details : '', typeof e.hint === 'string' ? e.hint : '']
      .filter(Boolean);
    if (parts.length) return parts.join(' — ');
  }
  return fallback;
}

/**
 * Makes sure the admin's access token is valid before a write. A tab left open
 * for a while can hold an expired JWT; without this, writes go out as `anon`
 * and are rejected by row-level security.
 */
export async function ensureFreshSession(): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not configured.');
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const session = data.session;
  if (!session) throw new Error('You are signed out. Please sign in again.');
  const expiresSoon = !session.expires_at || session.expires_at * 1000 - Date.now() < 60_000;
  if (expiresSoon) {
    const { error: refreshErr } = await supabase.auth.refreshSession();
    if (refreshErr) throw new Error('Your admin session expired. Please sign out and sign in again.');
  }
}
