import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useT } from '../i18n.jsx';
import { isAvailable, useCatalog } from '../lib/catalog.jsx';
import { useCart } from '../cart.jsx';
import { AS_PICTURED, configCode, configFromQuery, configToQuery, formatAMD, hasTag, itemConfig, setParts } from '../lib/config.js';
import { ITEM_PARTS, ITEM_SLOTS } from '../data/seed.js';
import { useReveal } from '../lib/motion.js';
import { track } from '../lib/analytics.js';
import ProductCard from '../components/ProductCard.jsx';
import { Price } from '../components/Preorder.jsx';

const SIMILAR = 4;

/* "You might also like": a gift set's own pieces and the sets a piece is in come first,
   then the same collection, then anything sharing a tag. */
export function similarTo(product, products) {
  const others = products.filter(p => p.slug !== product.slug);
  const inc = product.details?.includes || [];
  const score = p => (inc.includes(p.slug) || (p.details?.includes || []).includes(product.slug) ? 4 : 0)
    + (p.collection && p.collection === product.collection ? 2 : 0)
    + ((product.tags || []).some(tag => hasTag(p, tag)) ? 1 : 0);
  return others.map(p => [p, score(p)]).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).slice(0, SIMILAR).map(([p]) => p);
}

// One color slot of the Customize panel: "As pictured" first, then the filaments in stock.
function PartSwatches({ label, value, onChange }) {
  const t = useT();
  const { colors } = useCatalog();
  const name = value === AS_PICTURED ? t('item.asPictured') : t.pick(colors.find(c => c.id === value)?.name);
  return (
    <div className="field">
      <span className="field__label">{label}: <b>{name}</b></span>
      <div className="sw-row" role="radiogroup" aria-label={label}>
        <button type="button" role="radio" aria-checked={value === AS_PICTURED} className={`sw-orig${value === AS_PICTURED ? ' on' : ''}`} onClick={() => onChange(AS_PICTURED)}>{t('item.asPictured')}</button>
        {colors.filter(isAvailable).map(c => (
          <button type="button" key={c.id} role="radio" aria-checked={value === c.id} title={t.pick(c.name)} aria-label={t.pick(c.name)}
            className={`sw${value === c.id ? ' on' : ''}`} style={{ '--c': c.hex }} onClick={() => onChange(c.id)} />
        ))}
      </div>
    </div>
  );
}

// Product page for photo products (kind 'item'): photos, price, dimensions and material, colors behind "Customize".
export default function ItemProduct({ product }) {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const { products, colors, collections } = useCatalog();
  const cart = useCart();
  const start = useMemo(() => configFromQuery(params, itemConfig(product), colors.filter(isAvailable).map(c => c.id)), [product, colors]); // eslint-disable-line react-hooks/exhaustive-deps
  const [cfg, setCfg] = useState(start);
  const [open, setOpen] = useState(() => start.parts.some((_, i) => start.colors[ITEM_SLOTS[i]] !== AS_PICTURED));
  const [shown, setShown] = useState(0);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  useEffect(() => { setCfg(start); setQty(1); setShown(0); }, [start]);
  useEffect(() => {
    const next = new URLSearchParams(configToQuery(cfg)).toString();
    if (next !== params.toString()) setParams(next, { replace: true, preventScrollReset: true });
  }, [cfg]); // eslint-disable-line react-hooks/exhaustive-deps

  const similar = useMemo(() => similarTo(product, products), [product, products]);
  useReveal([t.lang, product.slug, similar.length]);

  const det = product.details || {};
  const set = setParts(product, products);
  const xmas = hasTag(product, 'christmas');
  const collection = collections.find(c => c.id === product.collection);
  const dims = t.pick(det.dims), material = t.pick(det.material);
  const custom = cfg.parts.some((_, i) => cfg.colors[ITEM_SLOTS[i]] !== AS_PICTURED);
  const partName = id => t.pick(ITEM_PARTS.find(p => p.id === id)?.name) || id;
  const setColor = (slot, v) => { track('configurator_option', { option: `color_${slot}`, value: v, product: product.slug, kind: 'item' }); setCfg(c => ({ ...c, colors: { ...c.colors, [slot]: v } })); };
  const reset = () => { track('configurator_reset', { product: product.slug }); setCfg(itemConfig(product)); };

  const add = () => {
    const code = configCode(cfg);
    cart.add({ slug: product.slug, config: cfg, code, price: cfg.price, qty });
    track('add_to_cart', { currency: 'AMD', value: cfg.price * qty, items: [{ item_id: product.slug, item_name: product.name?.en || product.slug, item_variant: code, item_category: product.category, price: cfg.price, quantity: qty }] });
    setAdded(true); setTimeout(() => setAdded(false), 1800);
    cart.setOpen(true);
  };

  const imgs = cfg.imgs;
  return (
    <section className="product item page-pad">
      <div className="wrap">
        <nav className="crumbs" aria-label="Breadcrumb">
          {xmas ? <Link to={t.path('/christmas')}>{t('nav.xmas')}</Link> : <Link to={t.path('/catalog')}>{t('p.back')}</Link>}
          <span aria-hidden="true">/</span><span>{t.pick(product.name)}</span>
        </nav>
        <div className="product__grid">
          <div className="product__stage">
            <div className={`stage item__stage${imgs.length > 1 && set ? ' item__stage--set' : ''}`}>
              {set
                ? <div className={`pimg pimg--n${Math.min(imgs.length, 3)} stage__img`} role="img" aria-label={t.pick(product.name)}>{imgs.slice(0, 3).map((src, i) => <img key={i} src={src} alt="" />)}</div>
                : <img className="item__img" src={imgs[shown]} alt={t.pick(product.name)} />}
            </div>
            {!set && imgs.length > 1 && <div className="item__thumbs">
              {imgs.map((src, i) => <button key={i} type="button" className={`item__thumb${i === shown ? ' on' : ''}`} onClick={() => setShown(i)} aria-label={t('item.photo', { n: i + 1 })}><img src={src} alt="" /></button>)}
            </div>}
            {custom && <p className="small item__note">{t('item.photoNote')}</p>}
          </div>

          <div className="product__side">
            <div className="product__head">
              {collection && <p className="eyebrow">{t.pick(collection.name)}</p>}
              <h1 className="h1 product__title">{t.pick(product.name)}</h1>
              <p className="lede">{t.pick(product.blurb)}</p>
            </div>

            <div className="item__price">
              {set && set.total > cfg.price && <span className="item__was">{t('item.separately')} <s>{formatAMD(set.total, t.lang)}</s></span>}
              <Price value={cfg.price} />
            </div>

            {set && <div className="item__inc">
              <span className="field__label">{t('item.includes')}</span>
              <ul>{Object.entries(set.list.reduce((m, p) => ({ ...m, [p.slug]: { p, n: (m[p.slug]?.n || 0) + 1 } }), {})).map(([slug, { p, n }]) => (
                <li key={slug}><Link to={t.path(`/product/${slug}`)}>{n > 1 ? `${n} × ` : ''}{t.pick(p.name)}</Link> <span>{formatAMD(Number(p.details?.price) || 0, t.lang)}</span></li>
              ))}</ul>
            </div>}

            {/* Only verified numbers: each line shows once it is filled in (admin → Products). */}
            {dims || material
              ? <dl className="item__specs">
                {dims && <div><dt>{t('item.dims')}</dt><dd>{dims}</dd></div>}
                {material && <div><dt>{t('item.material')}</dt><dd>{material}</dd></div>}
              </dl>
              : <p className="small item__specs-soon">{t('item.specsSoon')}</p>}

            {cfg.parts.length > 0 && <div className={`item__custom${open ? ' on' : ''}`}>
              <button type="button" className="btn btn--line item__toggle" aria-expanded={open} aria-controls="item-colors"
                onClick={() => { track('configurator_tab', { tab: open ? 'close' : 'customize', product: product.slug }); setOpen(o => !o); }}>
                <span>{t('item.customize')}</span>{custom && !open && <span className="item__chosen">{t('item.chosen')}</span>}<i aria-hidden="true" />
              </button>
              {open && <div className="panel item__panel" id="item-colors">
                <p className="small">{t('item.customizeNote')}</p>
                {cfg.parts.map((part, i) => <PartSwatches key={part} label={partName(part)} value={cfg.colors[ITEM_SLOTS[i]]} onChange={v => setColor(ITEM_SLOTS[i], v)} />)}
                {custom && <button type="button" className="reset" onClick={reset}>{t('item.reset')}</button>}
              </div>}
            </div>}
            {set && <p className="small">{t('item.setColors')}</p>}

            <div className="buy">
              <div className="buy__row">
                <div className="qty qty--lg" aria-label={t('cart.qty')}>
                  <button onClick={() => setQty(q => Math.max(1, q - 1))} aria-label="−">−</button><span>{qty}</span><button onClick={() => setQty(q => q + 1)} aria-label="+">+</button>
                </div>
                <button className="btn btn--ink btn--wide" onClick={add}>{added ? t('p.added') : t('p.add')}</button>
              </div>
            </div>

            <div className="details">
              <details open><summary>{t('item.about')}<span aria-hidden="true" /></summary><p>{t.pick(product.blurb)}</p>
                {product.collection && t.has(`xmas.note.${product.collection}`) && <p>{t(`xmas.note.${product.collection}`)}</p>}</details>
              <details><summary>{t('p.material')}<span aria-hidden="true" /></summary><p>{t('item.careText')}</p></details>
              <details><summary>{t('item.order')}<span aria-hidden="true" /></summary><p>{t('item.orderText')}</p></details>
            </div>
          </div>
        </div>

        {similar.length > 0 && <section className="similar">
          <h2 className="h2">{t('item.similar')}</h2>
          <div className="grid">{similar.map((p, i) => <ProductCard key={p.slug} product={p} index={i} />)}</div>
        </section>}
      </div>
    </section>
  );
}
