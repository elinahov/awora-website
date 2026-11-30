import { initialConfig, isPlate, sectionTypesFor, shapesFor } from './config.js';
import { PATTERNS } from '../data/seed.js';

/* A product's name and blurb describe its starting design ("Clover double cover … daisies").
   Once the customer changes the shape, sections, inserts or pattern, they no longer fit, so the
   page names the design that is actually on screen. Color changes alone keep the product name. */
export function isCustomized(cfg, product, combos) {
  if (!cfg || !product) return false;
  const d = initialConfig(product, combos);
  if (cfg.shape !== d.shape || cfg.pattern !== d.pattern) return true;
  if (isPlate(cfg.kind)) return cfg.sections !== d.sections || cfg.slots.slice(0, cfg.sections).join() !== d.slots.slice(0, d.sections).join();
  return cfg.size !== d.size;
}

const plateType = cfg => {
  const s = cfg.slots.slice(0, cfg.sections);
  if (cfg.kind === 'outline') return 'outline';
  const sockets = s.filter(x => x === 'socket').length, keys = s.filter(x => /^k\d$/.test(x)).length;
  return sockets && keys ? 'mixed' : sockets ? 'socket' : keys ? 'switch' : 'blank';
};

// "Clover switch cover" for a customized plate, otherwise the product's own name.
export function designName(cfg, product, combos, t) {
  if (!isPlate(cfg?.kind) || !isCustomized(cfg, product, combos)) return product ? t.pick(product.name) : '';
  const shape = t.pick(shapesFor(cfg.kind).find(s => s.id === cfg.shape)?.name);
  return t(`p.design.${plateType(cfg)}`, { shape });
}

// "1 section: 1 key. Pattern: Grid."
export function designLede(cfg, t) {
  const low = s => (s || '').toLocaleLowerCase(t.lang);
  const types = sectionTypesFor(cfg.kind);
  const slots = cfg.slots.slice(0, cfg.sections).map(id => low(t.pick(types.find(s => s.id === id)?.name))).join(' + ');
  const sections = cfg.sections === 1 ? t('p.section1') : t('p.sectionN', { n: cfg.sections });
  return t('p.design.lede', { sections, slots, pattern: t.pick(PATTERNS.find(p => p.id === cfg.pattern)?.name) });
}
