import { COVER_SHAPES, PATTERNS, DECOR_SHAPES, DECOR_SIZES, COVER_PRICING, LEVER_SHAPES, SECTION_TYPES, OUTLINE_SHAPES, OUTLINE_SECTION_TYPES, OUTLINE_PRICING, OUTLINE_PATTERNS, COVER_PATTERNS, ITEM_SLOTS } from '../data/seed.js';
import { mergeDelivery } from './delivery.js';

/* Plate kinds are built from sections around switches/sockets: 'cover' (the full face) and
   'outline' (only the sides). They share the configuration shape but each has its own option lists. */
export const isPlate = kind => kind === 'cover' || kind === 'outline';
// Photo products: finished pieces with a fixed price (product.details), recolored by part. See ITEM_PARTS in seed.js.
export const isItem = kind => kind === 'item';
export const AS_PICTURED = 'photo'; // color value for "as in the photo"
export const hasTag = (p, tag) => Array.isArray(p?.tags) && p.tags.includes(tag);
export const shapesFor = kind => kind === 'outline' ? OUTLINE_SHAPES : kind === 'cover' ? COVER_SHAPES : DECOR_SHAPES[kind] || [];
export const sectionTypesFor = kind => kind === 'outline' ? OUTLINE_SECTION_TYPES : SECTION_TYPES;
export const patternsFor = kind => kind === 'outline' ? OUTLINE_PATTERNS : kind === 'cover' ? COVER_PATTERNS : PATTERNS;
// Every pattern id across product kinds (one shared surcharge table).
export const ALL_PATTERNS = [...PATTERNS, ...OUTLINE_PATTERNS.filter(o => !PATTERNS.some(p => p.id === o.id))];

// Complex patterns carry the shared surcharge (pricing.complexPattern) on top of their own price.
export const isComplexPattern = id => !!ALL_PATTERNS.find(p => p.id === id)?.complex;

const KEY_SLOTS = ['k1', 'k2', 'k3'];
// Number of switch keys (levers) in a section type: k1 → 1, k2 → 2, k3 → 3, socket/blank → 0.
export const keysIn = slot => KEY_SLOTS.includes(slot) ? +slot.slice(1) : 0;
// levers[section][key] = topper id. Always 4 × 3, missing or unknown entries become 'none'.
const LEVER_IDS = LEVER_SHAPES.map(l => l.id);
export const normLevers = raw => Array.from({ length: 4 }, (_, i) => Array.from({ length: 3 }, (_, j) => {
  const v = raw?.[i]?.[j]; return LEVER_IDS.includes(v) ? v : 'none';
}));
// Toppers actually on the cover (only keys of active sections count).
export const activeToppers = cfg => !isPlate(cfg.kind) ? [] :
  cfg.slots.slice(0, cfg.sections).flatMap((slot, i) => (cfg.levers?.[i] || []).slice(0, keysIn(slot))).filter(id => id && id !== 'none');

// Build a full, editable configuration from a product's defaults (+ an optional combo override).
// Colors: an explicit combo wins, then the product's own `defaults.colors` (set in admin), then its combo.
export function initialConfig(product, combos, comboId) {
  const d = product.defaults || {};
  if (isItem(product.kind)) return itemConfig(product);
  const combo = combos.find(c => c.id === (comboId || d.combo)) || combos[0];
  const own = !comboId && d.colors?.base && d.colors?.pattern && d.colors?.accent ? d.colors : null;
  const colors = own ? { base: own.base, pattern: own.pattern, accent: own.accent } : { base: combo.base, pattern: combo.pattern, accent: combo.accent };
  if (isPlate(product.kind)) {
    const slots = Array.from({ length: 4 }, (_, i) => d.slots[i] || d.slots[d.slots.length - 1] || 'k1');
    return { kind: product.kind, sections: d.sections, slots, levers: normLevers(d.levers), shape: d.shape, orientation: d.orientation || 'h', pattern: d.pattern, colors };
  }
  return { kind: product.kind, shape: d.shape, size: d.size, pattern: d.pattern, colors };
}

// A photo product's configuration: what it is (slug, photos, parts, price) plus a color per part.
// Every slot starts "as pictured"; ITEM_SLOTS maps parts[i] to the color slot it uses.
export function itemConfig(product, colors) {
  const det = product.details || {};
  const parts = (det.parts || []).slice(0, ITEM_SLOTS.length);
  const c = Object.fromEntries(ITEM_SLOTS.map((slot, i) => [slot, i < parts.length && colors?.[slot] ? colors[slot] : AS_PICTURED]));
  return { kind: 'item', slug: product.slug, imgs: det.images || [], parts, price: Number(det.price) || 0, colors: c };
}

// The price of a cart line now: photo products take their product's current price, the rest priceOf().
export const livePrice = (cfg, pricing, products) => {
  if (!isItem(cfg?.kind)) return priceOf(cfg, pricing);
  const p = products?.find(x => x.slug === cfg.slug);
  return p ? Number(p.details?.price) || 0 : priceOf(cfg, pricing);
};

// A photo product's chosen colors, one per part: [{ part, color }] (color may be AS_PICTURED).
export const itemColors = cfg => (cfg?.parts || []).map((part, i) => ({ part, color: cfg.colors?.[ITEM_SLOTS[i]] || AS_PICTURED }));

// A gift set's "bought separately" price: the sum of its pieces (null if one is missing).
export function setParts(product, products) {
  const inc = product?.details?.includes || [];
  if (!inc.length) return null;
  const list = inc.map(s => products.find(p => p.slug === s));
  return list.every(Boolean) ? { list, total: list.reduce((n, p) => n + (Number(p.details?.price) || 0), 0) } : null;
}

/* The configuration as URL query params, so a design survives a reload and can be shared:
   ?shape=cloud&pattern=dots&base=..&pcolor=..&accent=..&sections=2&slots=k1.socket&orient=h&keys=heart.-_circle&size=m
   `keys`: one group per active section ('_' between), one entry per key ('.' between), '-' = no topper. */
export function configToQuery(cfg) {
  if (isItem(cfg.kind)) {
    const q = {};
    cfg.parts.forEach((_, i) => { const slot = ITEM_SLOTS[i], v = cfg.colors[slot]; if (v && v !== AS_PICTURED) q[QUERY_KEY[slot]] = v; });
    return q;
  }
  const q = { shape: cfg.shape, pattern: cfg.pattern, base: cfg.colors.base, pcolor: cfg.colors.pattern, accent: cfg.colors.accent };
  if (isPlate(cfg.kind)) {
    const slots = cfg.slots.slice(0, cfg.sections);
    Object.assign(q, { sections: String(cfg.sections), slots: slots.join('.'), orient: cfg.orientation });
    const keys = slots.map((slot, i) => normLevers(cfg.levers)[i].slice(0, keysIn(slot)).map(v => v === 'none' ? '-' : v).join('.')).join('_');
    if (keys.replace(/[-._]/g, '')) q.keys = keys;
  } else if (cfg.size) q.size = cfg.size;
  return q;
}

const QUERY_KEY = { base: 'base', accent: 'accent', pattern: 'pcolor' };

// Apply query params on top of a starting config. Anything unknown or invalid is ignored.
export function configFromQuery(params, base, colorIds) {
  const get = k => params.get(k);
  const one = (v, list) => list.some(o => (o.id ?? o) === v) ? v : undefined;
  const cfg = { ...base, colors: { ...base.colors } };
  if (isItem(cfg.kind)) {
    cfg.parts.forEach((_, i) => { const slot = ITEM_SLOTS[i], v = get(QUERY_KEY[slot]); if (v === AS_PICTURED || one(v, colorIds)) cfg.colors[slot] = v; });
    return cfg;
  }
  const pattern = one(get('pattern'), patternsFor(cfg.kind)); if (pattern) cfg.pattern = pattern;
  [['base', 'base'], ['pcolor', 'pattern'], ['accent', 'accent']].forEach(([k, c]) => { const v = one(get(k), colorIds); if (v) cfg.colors[c] = v; });
  if (isPlate(cfg.kind)) {
    const shape = one(get('shape'), shapesFor(cfg.kind)); if (shape) cfg.shape = shape;
    const n = Number(get('sections')); if (n >= 1 && n <= 4) cfg.sections = n;
    const slots = (get('slots') || '').split(/[.,]/).filter(Boolean);
    if (slots.length && slots.every(sl => one(sl, sectionTypesFor(cfg.kind)))) cfg.slots = cfg.slots.map((sl, i) => slots[i] || sl);
    if (['h', 'v'].includes(get('orient'))) cfg.orientation = get('orient');
    if (params.has('keys') || params.has('slots')) {
      const groups = (get('keys') || '').split('_');
      cfg.levers = normLevers(Array.from({ length: 4 }, (_, i) => i < cfg.sections ? (groups[i] || '').split('.').map(v => v === '-' ? 'none' : v) : cfg.levers?.[i]));
    }
  } else {
    const shape = one(get('shape'), DECOR_SHAPES[cfg.kind] || []); if (shape) cfg.shape = shape;
    const size = one(get('size'), DECOR_SIZES[cfg.kind] || []); if (size) cfg.size = size;
  }
  return cfg;
}

// Price table in AMD. Defaults come from seed.js; the admin can override it (Supabase `settings.pricing`).
export function pricingFromSeed() {
  const map = list => Object.fromEntries(list.map(o => [o.id, o.price || 0]));
  return {
    coverFirst: COVER_PRICING.firstSection,
    coverExtra: COVER_PRICING.extraSection,
    lever: COVER_PRICING.lever,
    complexPattern: COVER_PRICING.complexPattern,
    shapes: map(COVER_SHAPES),
    patterns: map(ALL_PATTERNS),
    sizes: Object.fromEntries(Object.entries(DECOR_SIZES).map(([k, list]) => [k, map(list)])),
    outline: { first: OUTLINE_PRICING.firstSection, extra: OUTLINE_PRICING.extraSection, shapes: map(OUTLINE_SHAPES) },
    delivery: mergeDelivery()
  };
}

const SEED_PRICING = pricingFromSeed();

// Fill gaps in a stored price table with the seed values (new options added later still get a price).
export function mergePricing(p) {
  if (!p) return SEED_PRICING;
  const s = SEED_PRICING;
  return {
    coverFirst: p.coverFirst ?? s.coverFirst,
    coverExtra: p.coverExtra ?? s.coverExtra,
    lever: p.lever ?? s.lever,
    complexPattern: p.complexPattern ?? s.complexPattern,
    shapes: { ...s.shapes, ...p.shapes },
    patterns: { ...s.patterns, ...p.patterns },
    sizes: Object.fromEntries(Object.keys(s.sizes).map(k => [k, { ...s.sizes[k], ...p.sizes?.[k] }])),
    outline: {
      first: p.outline?.first ?? s.outline.first,
      extra: p.outline?.extra ?? s.outline.extra,
      shapes: { ...s.outline.shapes, ...p.outline?.shapes }
    },
    delivery: mergeDelivery(p.delivery)
  };
}

export function priceOf(cfg, pricing = SEED_PRICING) {
  const n = v => Number(v) || 0;
  if (isItem(cfg.kind)) return n(cfg.price);
  const pat = n(pricing.patterns?.[cfg.pattern]) + (isComplexPattern(cfg.pattern) ? n(pricing.complexPattern ?? SEED_PRICING.complexPattern) : 0);
  if (cfg.kind === 'cover') {
    return n(pricing.coverFirst) + (cfg.sections - 1) * n(pricing.coverExtra) + n(pricing.shapes?.[cfg.shape]) + pat +
      activeToppers(cfg).length * n(pricing.lever);
  }
  if (cfg.kind === 'outline') {
    const o = pricing.outline || SEED_PRICING.outline;
    return n(o.first) + (cfg.sections - 1) * n(o.extra) + n(o.shapes?.[cfg.shape]) + pat + activeToppers(cfg).length * n(pricing.lever);
  }
  return n(pricing.sizes?.[cfg.kind]?.[cfg.size]) + pat;
}

export function fromPrice(product, combos, pricing) { return priceOf(initialConfig(product, combos), pricing); }

// Short human-readable code, like a label on the box. Used in the cart and for support requests.
export function configCode(cfg) {
  const c = cfg.colors;
  if (isItem(cfg.kind)) {
    const own = cfg.parts.map((_, i) => c[ITEM_SLOTS[i]]);
    return (own.some(v => v !== AS_PICTURED) ? `${cfg.slug}-${own.map(v => v === AS_PICTURED ? 'orig' : v).join('/')}` : cfg.slug).toUpperCase();
  }
  if (isPlate(cfg.kind)) {
    const s = cfg.slots.slice(0, cfg.sections).join('+');
    // levers, only when at least one topper is chosen: L-<section keys joined by .>+<next section>…
    const lv = activeToppers(cfg).length ? '-L-' + cfg.slots.slice(0, cfg.sections).map((slot, i) => (cfg.levers?.[i] || []).slice(0, keysIn(slot)).join('.') || '0').join('+') : '';
    return `${cfg.kind === 'outline' ? 'OUTLINE' : 'COVER'}-${cfg.shape}-${cfg.sections}${cfg.orientation}-${s}-${cfg.pattern}-${c.base}/${c.pattern}/${c.accent}${lv}`.toUpperCase();
  }
  return `${cfg.kind}-${cfg.shape}-${cfg.size}-${cfg.pattern}-${c.base}/${c.pattern}/${c.accent}`.toUpperCase();
}

export const hasKeys = cfg => isPlate(cfg.kind) && cfg.slots.slice(0, cfg.sections).some(s => KEY_SLOTS.includes(s) || s === 'socket');

export const formatAMD = (n, lang) => `${n.toLocaleString(lang === 'hy' ? 'hy-AM' : 'en-US')} ֏`;

// Background field behind a product: never the same as the product's own base color.
// Fields are brand tints; NEAR lists the filament colors that would vanish against one.
const FIELDS = ['ivory', 'petal', 'periwinkle', 'butter', 'mint', 'lilac'];
const NEAR = { white: ['ivory'], sand: ['ivory', 'petal'], yellow: ['butter'], sunflower: ['butter'], misty: ['periwinkle'], blue: ['periwinkle'], green: ['mint'] };
export const fieldFor = (base, prefer) => {
  const clash = f => f === base || (NEAR[base] || []).includes(f);
  if (prefer && !clash(prefer)) return prefer;
  return FIELDS.find(f => !clash(f));
};
