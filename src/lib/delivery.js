// Approximate delivery cost and time for an order, from HayPost's tariffs. Used by checkout, /api/order and admin.
// The customer sees it as an estimate and confirms it; the shop agrees the final cost with them.
import { COUNTRIES, HAYPOST_RATES, PACKET_STEPS, ZONE_COUNTRIES } from '../data/delivery.js';

export const HOME_COUNTRY = 'AM';
export const OTHER_COUNTRY = 'ZZ'; // not on HayPost's list: no estimate, the shop works it out
const OTHER = { id: OTHER_COUNTRY, name: { en: 'Other country', hy: 'Այլ երկիր' } };
const BY_ID = Object.fromEntries([...COUNTRIES, OTHER].map(c => [c.id, c]));
const ZONE_OF = Object.fromEntries(Object.entries(ZONE_COUNTRIES).flatMap(([zone, ids]) => ids.split(' ').map(id => [id, zone])));

export const isCountry = id => Object.hasOwn(BY_ID, id);
export const countryName = (id, lang = 'en') => BY_ID[id]?.name[lang] || id || '';
// Armenia first, then A–Z in the reader's language, then "Other country".
export const countryOptions = lang => [
  BY_ID[HOME_COUNTRY],
  ...COUNTRIES.filter(c => c.id !== HOME_COUNTRY).sort((a, b) => a.name[lang].localeCompare(b.name[lang], lang)),
  OTHER
].map(c => ({ value: c.id, label: c.name[lang] }));

/* Editable in admin → Prices (settings.pricing.delivery).
   weights: grams per piece. They are guesses, not measurements: weigh real pieces and correct them.
   days: working days [from, to]. yerevan/regions are HayPost's own terms (1 + 1 and 3 + 1 days); HayPost publishes
   none for other countries, so near (Europe, CIS), far (the rest) and ems are typical figures. */
export const DELIVERY_DEFAULTS = {
  markup: 0,
  packing: 150,
  weights: {
    cover: 60, coverExtra: 40, outline: 35, outlineExtra: 25,
    tray: 120, frame: 150, mirror: 1000,
    item: 300, 'cake-stands': 500, 'candy-bowls': 300, 'festive-switches': 60
  },
  days: { yerevan: [1, 2], regions: [3, 4], near: [10, 15], far: [15, 25], ems: [5, 15] }
};
export const mergeDelivery = d => ({
  markup: d?.markup ?? DELIVERY_DEFAULTS.markup,
  packing: d?.packing ?? DELIVERY_DEFAULTS.packing,
  weights: { ...DELIVERY_DEFAULTS.weights, ...d?.weights },
  days: { ...DELIVERY_DEFAULTS.days, ...d?.days }
});

// Grams for one piece. `products` is needed for photo products: weight goes by collection, a gift set is the sum of its pieces.
function pieceWeight(cfg, slug, products, w) {
  if (cfg.kind === 'cover' || cfg.kind === 'outline') return w[cfg.kind] + (cfg.sections - 1) * w[`${cfg.kind}Extra`];
  if (cfg.kind !== 'item') return w[cfg.kind] ?? w.item;
  const one = s => w[products.find(p => p.slug === s)?.collection] ?? w.item;
  const includes = products.find(p => p.slug === slug)?.details?.includes || [];
  return includes.length ? includes.reduce((n, s) => n + one(s), 0) : one(slug);
}

const isYerevan = city => /yerevan|erevan|երևան|երեւան|ереван/i.test(city);
const kilos = g => Math.max(1, Math.ceil(g / 1000));

function domestic(g, city, days) {
  if (g > 20000) return null;
  const kg = kilos(g);
  if (isYerevan(city)) {
    const post = g <= 250 ? 200 : g <= 500 ? 300 : g <= 1000 ? 400 : g <= 2000 ? 500 : kg <= 10 ? 400 + 50 * kg : 1200;
    return { service: 'yes', cost: post + (g <= 2000 ? 300 : 500), days: days.yerevan };
  }
  const cost = g <= 100 ? 320 : g <= 250 ? 400 : g <= 500 ? 560 : g <= 1000 ? 790 : g <= 2000 ? 1040 : 1430 + 200 * (kg - 1);
  return { service: g <= 2000 ? 'sprint' : 'parcel', cost, days: days.regions };
}

function abroad(g, zone, days) {
  const r = HAYPOST_RATES[zone];
  if (!r) return null;
  const slow = ['1', '4', 'BE', 'KZ', 'RU'].includes(zone) ? days.near : days.far;
  const step = PACKET_STEPS.findIndex(max => g <= max);
  const kg = kilos(g);
  return [
    r.packet && step >= 0 && { service: 'packet', cost: r.packet[step], days: slow },
    r.parcel && kg <= 20 && { service: 'parcel', cost: r.parcel[0] + r.parcel[1] * (kg - 1), days: slow },
    kg <= 30 && { service: 'ems', cost: g <= 500 ? r.ems[0] : r.ems[1] + r.ems[2] * (kg - 1), days: days.ems }
  ].filter(Boolean).sort((a, b) => a.cost - b.cost)[0] || null;
}

// lines: [{ slug, config, qty }] → { service, cost, days: [from, to], weight } with the cheapest service that takes
// the weight, or null when there is no rate (other country, too heavy for one shipment).
export function estimateDelivery({ country, city = '', lines, products = [], settings }) {
  const s = mergeDelivery(settings);
  const weight = s.packing + lines.reduce((n, l) => n + pieceWeight(l.config, l.slug, products, s.weights) * l.qty, 0);
  const best = country === HOME_COUNTRY ? domestic(weight, city, s.days) : abroad(weight, ZONE_OF[country], s.days);
  return best && { ...best, cost: Math.ceil(best.cost * (1 + s.markup / 100) / 100) * 100, weight };
}

export const SERVICE_LABEL = {
  yes: 'HayPost YES, home delivery', sprint: 'HayPost Sprint', parcel: 'HayPost parcel',
  packet: 'HayPost tracked small packet', ems: 'HayPost EMS'
};
