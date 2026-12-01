import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase.js';
import { mergePricing } from './config.js';
import * as seed from '../data/seed.js';

const fallback = {
  colors: seed.COLORS, combos: seed.COMBOS, collections: seed.COLLECTIONS, products: seed.PRODUCTS.filter(p => p.published !== false),
  pricing: mergePricing(null), source: 'seed'
};

// Colors with `available: false` are not in stock yet: shown greyed out, never picked or ordered.
export const isAvailable = c => c?.available !== false;

/* What the shop shows: `colors` keeps every color (pickers grey out the unavailable ones),
   `combos` only lists combos whose three colors are all in stock; `allCombos` is for the admin.
   A product's own starting colors (`defaults.colors`) are dropped while any of them is out of
   stock, so it falls back to its combo. */
function shopView(data) {
  const ok = new Set(data.colors.filter(isAvailable).map(c => c.id));
  const combos = data.combos.filter(c => ok.has(c.base) && ok.has(c.pattern) && ok.has(c.accent));
  const products = data.products.map(p => {
    const c = p.defaults?.colors;
    if (!c || (ok.has(c.base) && ok.has(c.pattern) && ok.has(c.accent))) return p;
    const { colors: _drop, ...defaults } = p.defaults;
    return { ...p, defaults };
  });
  return { ...data, products, allCombos: data.combos, combos: combos.length ? combos : data.combos };
}

const CatalogCtx = createContext({ ...shopView(fallback), reload: () => {} });

// Reads catalog tables from Supabase when configured; otherwise (or on error) uses the bundled seed.
// `initial` lets the build-time prerender pass catalog data it fetched (see scripts/prerender.mjs).
export function CatalogProvider({ children, initial }) {
  const [data, setData] = useState(initial || fallback);
  const load = useCallback(async () => {
    if (!supabase) return;
    try {
      const [c, k, l, p, s] = await Promise.all([
        supabase.from('colors').select('*').order('sort'),
        supabase.from('combos').select('*').order('sort'),
        supabase.from('collections').select('*').order('sort'),
        supabase.from('products').select('*').eq('published', true).order('sort'),
        supabase.from('settings').select('value').eq('key', 'pricing').maybeSingle()
      ]);
      const err = [c, k, l, p].find(r => r.error);
      if (err) throw err.error;
      if (!p.data.length) return;
      setData({
        colors: c.data, combos: k.data, collections: l.data, products: p.data,
        pricing: mergePricing(s.error ? null : s.data?.value), source: 'supabase'
      });
    } catch (e) {
      console.warn('[awora] Supabase unavailable, using bundled catalog.', e);
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  const value = useMemo(() => ({ ...shopView(data), reload: load }), [data, load]);
  return <CatalogCtx.Provider value={value}>{children}</CatalogCtx.Provider>;
}

export const useCatalog = () => useContext(CatalogCtx);
