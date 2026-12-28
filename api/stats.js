// POST /api/stats  (admins only, Bearer token)
//   { action: 'site', from, to }  → registrations, orders, revenue, products from Supabase
//   { action: 'ga', from, to }    → Google Analytics 4 reports (Data API, service account)
//   { action: 'users' }           → every account with its orders, visits and cart (admin Users page)
// from/to are YYYY-MM-DD, both included, read as Yerevan days; every number is also given for the
// period of the same length just before (`…Prev`).
// GA needs GA4_PROPERTY_ID, GA_CLIENT_EMAIL, GA_PRIVATE_KEY (see .env.example); without them
// the 'ga' action answers { configured: false } and the dashboard shows setup steps.
import { isAdminRequest, serviceClient } from './_lib.js';

const env = k => process.env[k] || '';
const DAY = 86400000;
const TZ = 4 * 3600000; // Asia/Yerevan, UTC+4 all year
const isoDay = t => new Date(t + TZ).toISOString().slice(0, 10); // the Yerevan date of a timestamp
const dayStart = d => Date.parse(`${d}T00:00:00Z`) - TZ;           // a Yerevan date's first millisecond
const isDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d));

// The asked period, clamped to today and at most two years; default: the last 28 days.
export function rangeOf({ from, to } = {}) {
  const today = isoDay(Date.now());
  if (!isDate(to) || to > today) to = today;
  if (!isDate(from) || from > to) from = isoDay(dayStart(to) - 27 * DAY);
  if (dayStart(to) - dayStart(from) > 730 * DAY) from = isoDay(dayStart(to) - 730 * DAY);
  const n = Math.round((dayStart(to) - dayStart(from)) / DAY) + 1;
  const prevTo = isoDay(dayStart(from) - DAY), prevFrom = isoDay(dayStart(from) - n * DAY);
  return {
    from, to, n, prevFrom, prevTo,
    start: dayStart(from), end: dayStart(to) + DAY, prevStart: dayStart(prevFrom),
    dates: Array.from({ length: n }, (_, i) => isoDay(dayStart(from) + i * DAY))
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed' }); }
  const db = serviceClient();
  if (!db) return res.status(500).json({ error: 'Server is missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY' });
  if (!(await isAdminRequest(db, req))) return res.status(403).json({ error: 'Admins only' });

  const { action } = req.body || {};
  const R = rangeOf(req.body);
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (action === 'site') return res.status(200).json(await siteStats(db, R));
    if (action === 'ga') return res.status(200).json(await gaStats(R));
    if (action === 'users') return res.status(200).json(await userStats(db));
    return res.status(400).json({ error: 'Unknown action' });
  } catch (e) {
    console.error('[awora] stats', e);
    return res.status(502).json({ error: String(e?.message || e) });
  }
}

/* ── Supabase: accounts, orders, products ─────────────────────────────── */

// One zero-filled value per day of the period (oldest first).
const daySeries = R => new Map(R.dates.map(d => [d, 0]));

async function allUsers(db) {
  const users = [];
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < 1000) break;
  }
  return users;
}

export async function siteStats(db, R) {
  const { start: since, end: until, prevStart: prevSince } = R;
  const inCur = t => t >= since && t < until;

  const [users, ordersRes] = await Promise.all([
    allUsers(db),
    db.from('orders').select('*') // '*' so a database without the gift-card columns (gift_amount) still works
      .gte('created_at', new Date(prevSince).toISOString()).lt('created_at', new Date(until).toISOString()).order('created_at', { ascending: true }).limit(10000)
  ]);
  if (ordersRes.error) throw ordersRes.error;

  // accounts
  const created = u => Date.parse(u.created_at);
  const signupsDaily = daySeries(R);
  for (const u of users) { const d = isoDay(created(u)); if (signupsDaily.has(d)) signupsDaily.set(d, signupsDaily.get(d) + 1); }
  const buyerRows = await db.from('orders').select('user_id').not('user_id', 'is', null).limit(50000);
  const buyersEver = buyerRows.error ? null : new Set(buyerRows.data.map(r => r.user_id)).size;

  // orders (cancelled ones are counted but kept out of revenue)
  const all = ordersRes.data || [];
  const cur = all.filter(o => inCur(Date.parse(o.created_at)));
  const prev = all.filter(o => Date.parse(o.created_at) < since);
  const live = list => list.filter(o => o.status !== 'cancelled');
  const paid = o => o.total - (o.gift_amount || 0);
  const sum = (list, f) => list.reduce((s, o) => s + f(o), 0);

  const ordersDaily = daySeries(R), revenueDaily = daySeries(R);
  for (const o of live(cur)) {
    const d = isoDay(Date.parse(o.created_at));
    if (ordersDaily.has(d)) { ordersDaily.set(d, ordersDaily.get(d) + 1); revenueDaily.set(d, revenueDaily.get(d) + paid(o)); }
  }

  const products = new Map(), cities = new Map(), statuses = {};
  for (const o of cur) {
    statuses[o.status] = (statuses[o.status] || 0) + 1;
    if (o.status === 'cancelled') continue;
    cities.set(o.city, (cities.get(o.city) || 0) + 1);
    for (const it of o.items || []) {
      const key = it.slug || it.code || '?';
      const p = products.get(key) || { slug: key, name: it.name?.en || it.name || key, qty: 0, revenue: 0, orders: 0 };
      p.qty += it.qty || 0; p.revenue += (it.price || 0) * (it.qty || 0); p.orders += 1;
      products.set(key, p);
    }
  }
  const top = (m, k = 10) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, k).map(([label, value]) => ({ label, value }));
  const liveCur = live(cur);

  return {
    range: { from: R.from, to: R.to, prevFrom: R.prevFrom, prevTo: R.prevTo, days: R.n },
    users: {
      total: users.length,
      confirmed: users.filter(u => u.email_confirmed_at).length,
      newInRange: users.filter(u => inCur(created(u))).length,
      newPrev: users.filter(u => created(u) >= prevSince && created(u) < since).length,
      activeInRange: users.filter(u => u.last_sign_in_at && inCur(Date.parse(u.last_sign_in_at))).length, // by last sign-in, so a past period only counts those who haven't signed in since
      withOrders: buyersEver ?? null,
      daily: [...signupsDaily].map(([date, value]) => ({ date, value }))
    },
    orders: {
      count: cur.length,
      countPrev: prev.length,
      live: liveCur.length,
      livePrev: live(prev).length,
      revenue: sum(liveCur, paid),
      revenuePrev: sum(live(prev), paid),
      avg: liveCur.length ? Math.round(sum(liveCur, paid) / liveCur.length) : 0,
      pieces: sum(liveCur, o => (o.items || []).reduce((s, i) => s + (i.qty || 0), 0)),
      fromAccounts: liveCur.filter(o => o.user_id).length,
      giftUsed: sum(liveCur, o => o.gift_amount || 0),
      statuses,
      byLang: { hy: liveCur.filter(o => o.lang === 'hy').length, en: liveCur.filter(o => o.lang === 'en').length },
      cities: top(cities),
      daily: [...ordersDaily].map(([date, value]) => ({ date, value })),
      revenueDaily: [...revenueDaily].map(([date, value]) => ({ date, value }))
    },
    products: [...products.values()].sort((a, b) => b.qty - a.qty).slice(0, 12)
  };
}

/* ── Google Analytics 4 Data API ──────────────────────────────────────── */

let cachedToken = null; // { token, exp }

const b64url = buf => {
  const bytes = buf instanceof Uint8Array ? buf : new TextEncoder().encode(buf);
  let s = ''; for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

async function subtle() {
  if (globalThis.crypto?.subtle) return globalThis.crypto.subtle;
  return (await import('node:crypto')).webcrypto.subtle;
}

// Service-account OAuth: a signed JWT (RS256) exchanged for an access token.
async function gaToken() {
  if (cachedToken && cachedToken.exp > Date.now() + 60000) return cachedToken.token;
  const email = env('GA_CLIENT_EMAIL');
  const pem = env('GA_PRIVATE_KEY').replace(/\\n/g, '\n');
  const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), c => c.charCodeAt(0));
  const s = await subtle();
  const key = await s.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const iat = Math.floor(Date.now() / 1000);
  const unsigned = `${b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64url(JSON.stringify({
    iss: email, scope: 'https://www.googleapis.com/auth/analytics.readonly',
    aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600
  }))}`;
  const sig = new Uint8Array(await s.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned)));
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${b64url(sig)}` })
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Google sign-in failed: ${body.error_description || body.error || r.status}`);
  cachedToken = { token: body.access_token, exp: Date.now() + (body.expires_in || 3600) * 1000 };
  return cachedToken.token;
}

async function gaCall(method, payload) {
  const token = await gaToken();
  const r = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${env('GA4_PROPERTY_ID')}:${method}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Google Analytics: ${body.error?.message || r.status}`);
  return body;
}

// GA rows → [{ dim1, dim2, m1, m2 }] keyed by the names asked for.
function rows(report, dims = [], mets = []) {
  return (report?.rows || []).map(r => {
    const o = {};
    dims.forEach((d, i) => { o[d] = r.dimensionValues?.[i]?.value ?? ''; });
    mets.forEach((m, i) => { o[m] = Number(r.metricValues?.[i]?.value ?? 0); });
    return o;
  });
}

const dim = name => ({ name });
const met = name => ({ name });
const eventIn = values => ({ filter: { fieldName: 'eventName', inListFilter: { values } } });

export async function gaStats(R) {
  if (!env('GA4_PROPERTY_ID') || !env('GA_CLIENT_EMAIL') || !env('GA_PRIVATE_KEY')) return { configured: false };

  const range = { startDate: R.from, endDate: R.to };
  const prevRange = { startDate: R.prevFrom, endDate: R.prevTo };
  const totalsMets = ['activeUsers', 'newUsers', 'sessions', 'screenPageViews', 'engagementRate', 'averageSessionDuration', 'addToCarts', 'ecommercePurchases'];
  const FUNNEL = ['page_view', 'configurator_option', 'add_to_cart', 'purchase'];

  const [a, b, realtime] = await Promise.all([
    gaCall('batchRunReports', { requests: [
      { dateRanges: [range], metrics: totalsMets.map(met) },
      { dateRanges: [prevRange], metrics: totalsMets.map(met) },
      { dateRanges: [range], dimensions: [dim('date')], metrics: ['activeUsers', 'sessions', 'screenPageViews', 'addToCarts'].map(met), orderBys: [{ dimension: { dimensionName: 'date' } }], keepEmptyRows: true },
      { dateRanges: [range], dimensions: [dim('eventName')], metrics: [met('eventCount'), met('totalUsers')], orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }], limit: 30 },
      { dateRanges: [range], dimensions: [dim('eventName')], metrics: [met('totalUsers')], dimensionFilter: eventIn(FUNNEL) }
    ] }),
    gaCall('batchRunReports', { requests: [
      { dateRanges: [range], dimensions: [dim('pagePath')], metrics: [met('screenPageViews'), met('activeUsers')], orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }], limit: 20 },
      { dateRanges: [range], dimensions: [dim('sessionDefaultChannelGroup')], metrics: [met('sessions')], orderBys: [{ metric: { metricName: 'sessions' }, desc: true }], limit: 10 },
      { dateRanges: [range], dimensions: [dim('sessionSource')], metrics: [met('sessions')], orderBys: [{ metric: { metricName: 'sessions' }, desc: true }], limit: 10 },
      { dateRanges: [range], dimensions: [dim('deviceCategory')], metrics: [met('activeUsers')], orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }] },
      { dateRanges: [range], dimensions: [dim('itemName')], metrics: [met('itemsAddedToCart'), met('itemsPurchased')], orderBys: [{ metric: { metricName: 'itemsAddedToCart' }, desc: true }], limit: 15 }
    ] }),
    Promise.all([
      gaCall('runReport', { dateRanges: [range], dimensions: [dim('country')], metrics: [met('activeUsers')], orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }], limit: 10 }),
      gaCall('runReport', { dateRanges: [range], dimensions: [dim('city')], metrics: [met('activeUsers')], orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }], limit: 10 }),
      gaCall('runRealtimeReport', { metrics: [met('activeUsers')] }).catch(() => null)
    ])
  ]);

  const [totals, totalsPrev, daily, events, funnel] = a.reports;
  const [pages, channels, sources, devices, items] = b.reports;
  const [countries, cities, live] = realtime;
  const pick = rep => rows(rep, [], totalsMets)[0] || Object.fromEntries(totalsMets.map(m => [m, 0]));
  const funnelUsers = Object.fromEntries(rows(funnel, ['eventName'], ['totalUsers']).map(r => [r.eventName, r.totalUsers]));

  return {
    configured: true,
    range: { from: R.from, to: R.to, prevFrom: R.prevFrom, prevTo: R.prevTo, days: R.n },
    realtime: live ? rows(live, [], ['activeUsers'])[0]?.activeUsers ?? 0 : null,
    totals: pick(totals),
    totalsPrev: pick(totalsPrev),
    daily: (() => { // every day of the period, zero-filled
      const got = new Map(rows(daily, ['date'], ['activeUsers', 'sessions', 'screenPageViews', 'addToCarts'])
        .map(r => [`${r.date.slice(0, 4)}-${r.date.slice(4, 6)}-${r.date.slice(6)}`, r]));
      return R.dates.map(date => ({ activeUsers: 0, sessions: 0, screenPageViews: 0, addToCarts: 0, ...got.get(date), date }));
    })(),
    events: rows(events, ['eventName'], ['eventCount', 'totalUsers']),
    funnel: FUNNEL.map(e => ({ step: e, users: funnelUsers[e] || 0 })),
    pages: rows(pages, ['pagePath'], ['screenPageViews', 'activeUsers']),
    channels: rows(channels, ['sessionDefaultChannelGroup'], ['sessions']),
    sources: rows(sources, ['sessionSource'], ['sessions']),
    devices: rows(devices, ['deviceCategory'], ['activeUsers']),
    items: rows(items, ['itemName'], ['itemsAddedToCart', 'itemsPurchased']),
    countries: rows(countries, ['country'], ['activeUsers']),
    cities: rows(cities, ['city'], ['activeUsers'])
  };
}

/* ── Users: accounts joined with profiles, orders and site activity ─────── */

// Orders are matched to an account by user_id, or by email for orders placed as a guest.
// Cancelled orders are counted apart and left out of spend. `activity` is null until
// supabase/2026-12-users.sql has been run (the page then shows how to turn tracking on).
export async function userStats(db) {
  const [users, profiles, orders, activity, admins] = await Promise.all([
    allUsers(db),
    db.from('profiles').select('*').then(r => r.data || []),
    db.from('orders').select('*').order('created_at', { ascending: true }).limit(50000).then(r => { if (r.error) throw r.error; return r.data || []; }),
    db.from('user_activity').select('*').then(r => (r.error ? null : r.data || [])),
    db.from('admins').select('user_id').then(r => new Set((r.data || []).map(a => a.user_id)))
  ]);
  const prof = new Map(profiles.map(p => [p.id, p]));
  const act = activity && new Map(activity.map(a => [a.user_id, a]));
  const byEmail = new Map(users.filter(u => u.email).map(u => [u.email.toLowerCase(), u.id]));
  const mine = new Map(users.map(u => [u.id, []]));
  for (const o of orders) {
    const id = (o.user_id && mine.has(o.user_id)) ? o.user_id : byEmail.get(String(o.email || '').toLowerCase());
    if (id) mine.get(id).push(o);
  }
  const now = Date.now();
  const list = users.map(u => {
    const os = mine.get(u.id), live = os.filter(o => o.status !== 'cancelled');
    const paid = o => (o.total || 0) - (o.gift_amount || 0);
    const spent = live.reduce((n, o) => n + paid(o), 0);
    const pcs = {};
    for (const o of live) for (const i of o.items || []) pcs[i.slug] = (pcs[i.slug] || 0) + (i.qty || 0);
    const fav = Object.entries(pcs).sort((a, b) => b[1] - a[1])[0];
    const last = os[os.length - 1];
    const a = act?.get(u.id) || null, p = prof.get(u.id) || {};
    const cartWaiting = !!(a && a.cart_count > 0 && a.cart_updated_at &&
      now - Date.parse(a.cart_updated_at) > 864e5 && (!last || Date.parse(a.cart_updated_at) > Date.parse(last.created_at)));
    return {
      id: u.id, email: u.email, admin: admins.has(u.id),
      createdAt: u.created_at, lastSignInAt: u.last_sign_in_at, confirmed: !!(u.email_confirmed_at || u.confirmed_at),
      name: p.name || '', phone: p.phone || '', country: p.country || '', city: p.city || '', address: p.address || '',
      orders: live.length, cancelled: os.length - live.length, spent, avgOrder: live.length ? Math.round(spent / live.length) : 0,
      pieces: Object.values(pcs).reduce((n, q) => n + q, 0), favorite: fav ? { slug: fav[0], qty: fav[1] } : null,
      firstOrderAt: live[0]?.created_at || null, lastOrderAt: live[live.length - 1]?.created_at || null,
      giftUsed: live.reduce((n, o) => n + (o.gift_amount || 0), 0),
      orderList: os.slice().reverse().slice(0, 20).map(o => ({ id: o.id, number: o.number, createdAt: o.created_at, status: o.status, total: paid(o), pcs: (o.items || []).reduce((n, i) => n + (i.qty || 0), 0) })),
      activity: a && {
        firstSeenAt: a.first_seen_at, lastSeenAt: a.last_seen_at, visits: a.visits, pageViews: a.page_views,
        lastPath: a.last_path, lang: a.last_lang, device: a.device,
        cart: a.cart || [], cartCount: a.cart_count, cartValue: a.cart_value, cartUpdatedAt: a.cart_updated_at
      },
      cartWaiting
    };
  });
  return { tracking: !!activity, users: list };
}
