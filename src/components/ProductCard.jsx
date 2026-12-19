import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../cart.jsx';
import { track } from '../lib/analytics.js';
import { useT } from '../i18n.jsx';
import { useCatalog } from '../lib/catalog.jsx';
import { configCode, fieldFor, formatAMD, fromPrice, initialConfig, isItem, priceOf, setParts } from '../lib/config.js';
import ProductPreview from './ProductPreview.jsx';
import { Price } from './Preorder.jsx';

const FRAMES = ['mint', 'petal', 'periwinkle', 'butter', 'lilac', 'petal'];
const MARKS = ['moon', 'blob', 'pill', 'ring'];

// `label`: an optional small line above the name (the Christmas page shows the collection there).
export default function ProductCard({ product, index = 0, label }) {
  const t = useT();
  const { combos, pricing, products } = useCatalog();
  const cfg = initialConfig(product, combos);
  const frame = fieldFor(cfg.colors.base, FRAMES[index % FRAMES.length]);
  const item = isItem(product.kind), set = item && setParts(product, products);
  const href = t.path(`/product/${product.slug}`);
  const cart = useCart();
  const [added, setAdded] = useState(false);
  // Adds the design shown on the card (photo products: as pictured; covers: their starting design).
  const add = () => {
    const price = priceOf(cfg, pricing), code = configCode(cfg);
    cart.add({ slug: product.slug, config: cfg, code, price, qty: 1 });
    track('add_to_cart', { currency: 'AMD', value: price, items: [{ item_id: product.slug, item_name: product.name?.en || product.slug, item_variant: code, item_category: product.category, price, quantity: 1 }] });
    setAdded(true); setTimeout(() => setAdded(false), 1600);
    cart.setOpen(true);
  };
  return (
    <div className="card reveal" style={{ '--d': `${(index % 4) * 70}ms` }}>
     <div className="card__pic">
      <Link to={href} className="card__link" tabIndex={-1} aria-hidden="true">
      <div className={`card__stage field--${frame}`}>
        <span className={`card__mark card__mark--${MARKS[index % MARKS.length]}`} aria-hidden="true" />
        <div className={`card__inner${item ? ' card__inner--photo' : ''}`}><ProductPreview config={cfg} className="card__img" title={t.pick(product.name)} realistic /></div>
      </div>
      </Link>
     <button type="button" className={`card__add${added ? ' is-added' : ''}`} onClick={add} aria-label={`${t('p.add')}: ${t.pick(product.name)}`} title={t('p.add')}>
       {added
         ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9" /></svg>
         : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8Z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /><path d="M12 11.5v5M9.5 14h5" /></svg>}
     </button>
     </div>
     <Link to={href} className="card__link">
      <div className="card__body">
        {label && <p className="card__label">{label}</p>}
        <h3>{t.pick(product.name)}</h3>
        {item
          ? <p className="card__price">{set && set.total > cfg.price && <s className="card__was" aria-label={t('item.separately')}>{formatAMD(set.total, t.lang)}</s>} <Price value={cfg.price} /></p>
          : <p className="card__price">{t('card.from', { p: '' }).trim()} <Price value={fromPrice(product, combos, pricing)} /></p>}
      </div>
     </Link>
    </div>
  );
}
