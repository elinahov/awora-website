import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from './supabase.js';
import { useAuth } from './auth.jsx';
import { useCart } from '../cart.jsx';

// Records, for signed-in customers only, each page they open and what their cart holds,
// so the admin Users page can show visits, last seen and waiting carts.
// Needs supabase/2026-12-users.sql; until then the calls fail quietly. Admin pages are skipped.

function device() {
  if (typeof navigator === 'undefined') return '';
  const ua = navigator.userAgent;
  const os = /iPad/.test(ua) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Android phone' : 'Android tablet')
    : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Other';
  const br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return br ? `${os} · ${br}` : os;
}

export function useActivity(lang) {
  const { user } = useAuth() || {};
  const { items } = useCart();
  const { pathname } = useLocation();
  const uid = user?.id;
  const admin = /\/admin(\/|$)/.test(pathname);

  useEffect(() => {
    if (!supabase || !uid || admin) return;
    supabase.rpc('track_visit', { p_path: pathname, p_lang: lang, p_device: device() }).then(() => {}, () => {});
  }, [uid, pathname, lang, admin]);

  const sent = useRef(null);
  useEffect(() => {
    if (!supabase || !uid) return;
    const slim = items.map(i => ({ slug: i.slug, code: i.code, qty: i.qty, price: i.price }));
    const key = `${uid}:${JSON.stringify(slim)}`;
    if (sent.current === key) return;
    const t = setTimeout(() => {
      sent.current = key;
      supabase.rpc('save_cart', { p_items: slim }).then(() => {}, () => {});
    }, 1200);
    return () => clearTimeout(t);
  }, [uid, items]);
}
