// Shared helpers for the Vercel functions in /api. Files starting with "_" are not routes.
import { createClient } from '@supabase/supabase-js';

const env = k => process.env[k] || '';

// True for keys that can't bypass RLS: new-style publishable keys, or a legacy JWT whose role isn't service_role.
function publicKey(key) {
  if (key.startsWith('sb_publishable_')) return true;
  const part = key.split('.')[1];
  if (!part) return false;
  try {
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '='));
    return JSON.parse(json).role !== 'service_role';
  } catch { return false; }
}

export function serviceClient() {
  const url = env('SUPABASE_URL') || env('VITE_SUPABASE_URL');
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return null;
  if (publicKey(key)) {
    console.error('[awora] SUPABASE_SERVICE_ROLE_KEY holds the public (anon/publishable) key; set it to the service_role / secret key');
    return null;
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const config = {
  notify: () => env('ORDER_NOTIFY_EMAIL') || 'eleenehovak@gmail.com',
  from: () => env('RESEND_FROM') || 'Awora <onboarding@resend.dev>',
  resendKey: () => env('RESEND_API_KEY'),
  site: () => (env('SITE_URL') || '').replace(/\/$/, '')
};

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  return (Array.isArray(fwd) ? fwd[0] : fwd || '').split(',')[0].trim() || req.socket?.remoteAddress || '';
}

// True when the request carries the session token of a user listed in `admins`.
export async function isAdminRequest(db, req) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return false;
  const { data } = await db.auth.getUser(auth.slice(7));
  if (!data?.user) return false;
  const { data: row } = await db.from('admins').select('user_id').eq('user_id', data.user.id).maybeSingle();
  return !!row;
}

export async function sendEmail({ to, subject, html, replyTo }) {
  const key = config.resendKey();
  if (!key) { console.warn('[awora] RESEND_API_KEY not set, email skipped'); return { skipped: true }; }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: config.from(), to: [to], subject, html, ...(replyTo ? { reply_to: replyTo } : {}) })
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Resend ${r.status}: ${JSON.stringify(body)}`);
  return body;
}
