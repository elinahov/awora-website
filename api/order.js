// POST /api/order — validates a checkout, recomputes prices on the server, saves the order
// with the service role and emails the shop (ORDER_NOTIFY_EMAIL, default eleenehovak@gmail.com).
import { clientIp, config, esc, sendEmail, serviceClient } from './_lib.js';
import { AS_PICTURED, configCode, formatAMD, isItem, isPlate, itemColors, itemConfig, mergePricing, normLevers, patternsFor, priceOf, sectionTypesFor, shapesFor } from '../src/lib/config.js';
import { DECOR_SIZES, ITEM_PARTS, ITEM_SLOTS, MAX_SECTIONS } from '../src/data/seed.js';
import { PREORDER } from '../src/lib/preorder.js';
import { normGiftCode } from '../src/lib/gift.js';
import { countryName, estimateDelivery, HOME_COUNTRY, isCountry, SERVICE_LABEL } from '../src/lib/delivery.js';

const VIA = { whatsapp: 'WhatsApp', telegram: 'Telegram', call: 'Phone call' };
const MAX_ITEMS = 50, MAX_QTY = 20, RATE_WINDOW_MIN = 10, RATE_MAX = 5;
const ids = list => list.map(o => o.id);
const str = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';

// Frame sizes in mm for covers and outline frames: width and height required, depth optional.
function cleanSizes(raw) {
  const num = (v, min, max) => { const n = Number(String(v ?? '').replace(',', '.')); return String(v ?? '').trim() !== '' && n >= min && n <= max ? Math.round(n * 10) / 10 : null; };
  const w = num(raw?.w, 20, 400), h = num(raw?.h, 20, 400);
  if (w === null || h === null) throw new Bad('Please enter the width and height of each frame in millimetres (20–400).');
  const d = num(raw?.d, 0, 100);
  return d === null ? { w, h } : { w, h, d };
}

class Bad extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }

// Rebuild a configuration from allowed values only. Throws on anything unknown.
function cleanConfig(raw, product, colorIds) {
  if (!raw || typeof raw !== 'object') throw new Bad('Invalid configuration');
  const pick = (v, allowed, what) => { if (!allowed.includes(v)) throw new Bad(what === 'color' ? 'One of the colors in your cart is not in stock yet. Please pick another color.' : `Invalid ${what}`); return v; };
  const c = raw.colors || {};
  // Photo products: what it is and its price come from the product row; only the part colors come from the cart.
  if (isItem(product.kind)) {
    const cfg = itemConfig(product);
    cfg.parts.forEach((_, i) => { const slot = ITEM_SLOTS[i]; cfg.colors[slot] = pick(c[slot] ?? AS_PICTURED, [AS_PICTURED, ...colorIds], 'color'); });
    if (!(cfg.price > 0)) throw new Bad('One of the items is no longer available. Please remove it from the cart.');
    return cfg;
  }
  const colors = { base: pick(c.base, colorIds, 'color'), pattern: pick(c.pattern, colorIds, 'color'), accent: pick(c.accent, colorIds, 'color') };
  const pattern = pick(raw.pattern, ids(patternsFor(product.kind)), 'pattern');
  if (isPlate(product.kind)) {
    const sections = pick(Number(raw.sections), [1, 2, 3, 4].filter(n => n <= MAX_SECTIONS), 'sections');
    const slotIds = ids(sectionTypesFor(product.kind));
    const slots = Array.from({ length: 4 }, (_, i) => slotIds.includes(raw.slots?.[i]) ? raw.slots[i] : 'k1');
    for (let i = 0; i < sections; i++) pick(raw.slots?.[i], slotIds, 'section');
    const levers = normLevers(raw.levers); // unknown topper ids fall back to 'none'
    return { kind: product.kind, sections, slots, levers, shape: pick(raw.shape, ids(shapesFor(product.kind)), 'shape'), orientation: pick(raw.orientation, ['h', 'v'], 'orientation'), pattern, colors };
  }
  return {
    kind: product.kind,
    shape: pick(raw.shape, ids(shapesFor(product.kind)), 'shape'),
    size: pick(raw.size, ids(DECOR_SIZES[product.kind] || []), 'size'),
    pattern, colors
  };
}

// Orders columns that arrived in later migrations. If the database doesn't have one yet, its value goes in the note.
const LATE_COLUMNS = {
  contact_via: v => `Contact via: ${VIA[v]}`,
  country: v => `Country: ${countryName(v)}`,
  delivery: v => `Delivery estimate: ${deliveryText(v)}`
};
const deliveryText = d => d ? `about ${formatAMD(d.cost, 'en')}, ${d.days[0]}–${d.days[1]} working days (${SERVICE_LABEL[d.service]}, ~${(d.weight / 1000).toFixed(1)} kg)` : 'none, work it out with the customer';

const sizeText = s => `${s.w} × ${s.h} mm${s.d != null ? `, depth ${s.d} mm` : ''}`;

function orderEmail(order, colorsById) {
  const sw = id => `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${esc(colorsById[id]?.hex || '#ccc')};border:1px solid #0002;vertical-align:-2px"></span> ${esc(colorsById[id]?.name?.en || id)}`;
  const rows = order.items.map(i => `
    <tr>
      <td style="padding:10px 8px;border-bottom:1px solid #eee"><b>${esc(i.name?.en || i.slug)}</b><br>
        <code style="font-size:12px;color:#641C35">${esc(i.code)}</code><br>
        <span style="font-size:12px">${isItem(i.config.kind)
          ? itemColors(i.config).map(({ part, color }) => `${esc(ITEM_PARTS.find(x => x.id === part)?.name.en || part)}: ${color === AS_PICTURED ? 'as pictured' : sw(color)}`).join(' &nbsp; ') || 'As pictured'
          : `${sw(i.config.colors.base)} &nbsp; ${sw(i.config.colors.pattern)} &nbsp; ${sw(i.config.colors.accent)}`}</span>
        ${i.sizes ? `<br><span style="font-size:13px"><b>Size:</b> ${esc(sizeText(i.sizes))}</span>` : ''}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #eee;text-align:center">${i.qty}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #eee;text-align:right;white-space:nowrap">${esc(formatAMD(i.price * i.qty, 'en'))}</td>
    </tr>`).join('');
  const site = config.site();
  const link = site ? `<p><a href="${esc(site)}/en/admin/orders/${esc(order.id)}" style="color:#641C35">Open in the admin panel →</a></p>` : '';
  const line = (k, v) => v ? `<tr><td style="padding:3px 12px 3px 0;color:#7a5a66">${k}</td><td style="padding:3px 0">${esc(v)}</td></tr>` : '';
  return `<div style="font-family:Arial,sans-serif;color:#641C35;max-width:620px">
    <h2 style="margin:0 0 4px">New order #${order.number}</h2>
    <p style="margin:0 0 18px;color:#7a5a66">${esc(new Date(order.created_at).toUTCString())} · ${order.user_id ? 'signed-in customer' : 'guest'} · site language: ${esc(order.lang)}</p>
    <table style="font-size:14px;margin-bottom:18px">
      ${line('Name', order.name)}${line('Phone', order.phone)}${line('Contact via', VIA[order.contact_via])}${line('Email', order.email)}${line('Country', countryName(order.country))}${line('City', order.city)}${line('Address', order.address)}${line('Note', order.note)}${line('Delivery estimate', deliveryText(order.delivery))}
    </table>
    <table style="width:100%;border-collapse:collapse;font-size:14px">
      <tr style="text-align:left;background:#FFF9F4"><th style="padding:8px">Item</th><th style="padding:8px">Qty</th><th style="padding:8px;text-align:right">Sum</th></tr>
      ${rows}
      <tr><td colspan="2" style="padding:12px 8px;text-align:right"><b>Total</b></td><td style="padding:12px 8px;text-align:right"><b>${esc(formatAMD(order.total, 'en'))}</b></td></tr>
      ${order.gift_amount ? `<tr><td colspan="2" style="padding:4px 8px;text-align:right">Gift card <code>${esc(order.gift_code)}</code></td><td style="padding:4px 8px;text-align:right">−${esc(formatAMD(order.gift_amount, 'en'))}</td></tr>
      <tr><td colspan="2" style="padding:8px;text-align:right"><b>To pay</b></td><td style="padding:8px;text-align:right"><b>${esc(formatAMD(order.total - order.gift_amount, 'en'))}</b></td></tr>` : ''}
    </table>
    ${link}
  </div>`;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed' }); }
  const db = serviceClient();
  if (!db) return res.status(503).json({ error: 'Ordering is not configured yet' });

  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    if (b.website) return res.status(200).json({ ok: true, number: 0 }); // honeypot

    const c = b.customer || {};
    const customer = {
      name: str(c.name, 120), phone: str(c.phone, 40), email: str(c.email, 160).toLowerCase(),
      city: str(c.city, 80), address: str(c.address, 300), note: str(c.note, 1000) || null,
      contact_via: VIA[c.via] ? c.via : null,
      country: c.country || HOME_COUNTRY // pages opened before the country field existed don't send one
    };
    if (!customer.contact_via) throw new Bad('Please choose how we should contact you.');
    if (!isCountry(customer.country)) throw new Bad('Please choose a country.');
    if (!customer.name || !customer.phone || !customer.city || !customer.address) throw new Bad('Please fill in all required fields');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) throw new Bad('Please enter a valid email');
    if (!/^[+\d][\d\s()-]{5,}$/.test(customer.phone)) throw new Bad('Please enter a valid phone number');
    const lang = b.lang === 'en' ? 'en' : 'hy';

    const items = Array.isArray(b.items) ? b.items : [];
    if (!items.length) throw new Bad('Your cart is empty');
    if (items.length > MAX_ITEMS) throw new Bad('Too many items in one order');

    const ip = clientIp(req);
    if (ip) {
      const since = new Date(Date.now() - RATE_WINDOW_MIN * 60e3).toISOString();
      const { count } = await db.from('orders').select('id', { count: 'exact', head: true }).eq('ip', ip).gte('created_at', since);
      if ((count || 0) >= RATE_MAX) throw new Bad('Too many orders in a short time. Please try again later.', 429);
    }

    // Who is ordering (optional)
    let userId = null;
    const auth = req.headers.authorization || '';
    if (auth.startsWith('Bearer ')) {
      const { data } = await db.auth.getUser(auth.slice(7));
      userId = data?.user?.id || null;
    }

    const slugs = [...new Set(items.map(i => String(i.slug || '')))];
    const [prods, cols, set] = await Promise.all([
      db.from('products').select('*').in('slug', slugs), // photo products need `details` (price, photos, parts)
      db.from('colors').select('*'),
      db.from('settings').select('value').eq('key', 'pricing').maybeSingle()
    ]);
    if (prods.error || cols.error) throw new Error((prods.error || cols.error).message);
    const pricing = mergePricing(set.data?.value);
    const colorIds = cols.data.filter(c => c.available !== false).map(c => c.id); // "available soon" colors can't be ordered
    const colorsById = Object.fromEntries(cols.data.map(c => [c.id, c]));

    const lines = items.map(i => {
      const product = prods.data.find(p => p.slug === i.slug && p.published);
      if (!product) throw new Bad('One of the items is no longer available. Please remove it from the cart.');
      const qty = Math.floor(Number(i.qty));
      if (!(qty >= 1 && qty <= MAX_QTY)) throw new Bad('Invalid quantity');
      const cfg = cleanConfig(i.config, product, colorIds);
      const sizes = isPlate(cfg.kind) ? cleanSizes(i.sizes) : undefined;
      return { slug: product.slug, name: product.name, config: cfg, code: configCode(cfg), qty, price: priceOf(cfg, pricing), ...(sizes && { sizes }) };
    });
    const total = lines.reduce((n, l) => n + l.price * l.qty, 0);

    // Delivery estimate, the same one the customer confirmed. Kept apart from `total`: the shop agrees the final cost.
    // Gift sets are weighed by their pieces, which may not be in the cart themselves.
    const pieces = prods.data.flatMap(p => p.details?.includes || []).filter(s => !slugs.includes(s));
    const extra = pieces.length ? (await db.from('products').select('slug, collection').in('slug', pieces)).data || [] : [];
    const delivery = estimateDelivery({ country: customer.country, city: customer.city, lines, products: [...prods.data, ...extra], settings: pricing.delivery });

    // Gift card: take up to the order total off its balance (locked, so two orders can't spend it twice).
    let gift = null;
    if (b.giftCode) {
      const code = normGiftCode(b.giftCode);
      const { data, error: gErr } = code ? await db.rpc('redeem_gift_card', { p_code: code, p_max: total }) : { data: [] };
      if (gErr) { console.error('[awora] gift redeem failed', gErr); throw new Bad('Gift cards cannot be used right now. Remove the code to place the order, and we will add it by hand.'); }
      if (!data?.length) throw new Bad("This gift card code doesn't work: it may be wrong, used up or expired.");
      gift = { code: data[0].code, amount: data[0].applied };
    }
    const giftCols = gift ? { gift_code: gift.code, gift_amount: gift.amount } : {};

    let row = { ...customer, delivery, lang, items: lines, total, user_id: userId, ip, ...giftCols };
    let { data: order, error } = await db.from('orders').insert(row).select('*').single();
    // Database not migrated yet: move the value of each missing column to the note and try again.
    const moved = {};
    for (let col; error && (col = Object.keys(LATE_COLUMNS).find(k => k in row && error.message.includes(`'${k}'`)));) {
      const { [col]: value, ...rest } = row;
      moved[col] = value;
      const text = LATE_COLUMNS[col](value);
      row = { ...rest, note: rest.note ? `${text}\n${rest.note}` : text };
      ({ data: order, error } = await db.from('orders').insert(row).select('*').single());
    }
    if (order) order = { ...order, ...moved };
    if (error) {
      if (gift) await db.rpc('refund_gift_card', { p_code: gift.code, p_amount: gift.amount }); // the order didn't save: give the balance back
      throw new Error(error.message);
    }

    // Keep the signed-in customer's details for next time.
    if (userId) {
      const details = { id: userId, name: customer.name, phone: customer.phone, city: customer.city, address: customer.address, updated_at: new Date().toISOString() };
      const { error: pErr } = await db.from('profiles').upsert({ ...details, country: customer.country });
      if (pErr) await db.from('profiles').upsert(details); // no profiles.country column yet
    }

    try {
      await sendEmail({
        to: config.notify(),
        subject: `Awora ${PREORDER.on ? 'pre-order' : 'order'} #${order.number} — ${customer.name}, ${formatAMD(total - (gift?.amount || 0), 'en')}${gift ? ' after gift card' : ''}`,
        html: orderEmail(order, colorsById),
        replyTo: customer.email
      });
    } catch (e) {
      console.error('[awora] order email failed', order.number, e); // the order is saved; it shows in /admin anyway
    }

    return res.status(200).json({ ok: true, number: order.number, total, giftAmount: gift?.amount || 0 });
  } catch (e) {
    if (e instanceof Bad) return res.status(e.status).json({ error: e.message });
    console.error('[awora] order failed', e);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
}
