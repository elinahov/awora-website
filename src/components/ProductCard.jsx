import { Link } from 'react-router-dom';
import { useT } from '../i18n.jsx';
import { useCatalog } from '../lib/catalog.jsx';
import { fieldFor, formatAMD, fromPrice, initialConfig, isItem, setParts } from '../lib/config.js';
import ProductPreview from './ProductPreview.jsx';
import { Price } from './Preorder.jsx';
import { ArrowDot } from './Decor.jsx';

const FRAMES = ['mint', 'petal', 'periwinkle', 'butter', 'lilac', 'petal'];
const MARKS = ['moon', 'blob', 'pill', 'ring'];

// `label`: an optional small line above the name (the Christmas page shows the collection there).
export default function ProductCard({ product, index = 0, label }) {
  const t = useT();
  const { combos, pricing, products } = useCatalog();
  const cfg = initialConfig(product, combos);
  const frame = fieldFor(cfg.colors.base, FRAMES[index % FRAMES.length]);
  const item = isItem(product.kind), set = item && setParts(product, products);
  return (
    <Link to={t.path(`/product/${product.slug}`)} className="card reveal" style={{ '--d': `${(index % 4) * 70}ms` }}>
      <div className={`card__stage field--${frame}`}>
        <span className={`card__mark card__mark--${MARKS[index % MARKS.length]}`} aria-hidden="true" />
        <div className={`card__inner${item ? ' card__inner--photo' : ''}`}><ProductPreview config={cfg} className="card__img" title={t.pick(product.name)} realistic /></div>
        <ArrowDot />
      </div>
      <div className="card__body">
        {label && <p className="card__label">{label}</p>}
        <h3>{t.pick(product.name)}</h3>
        {item
          ? <p className="card__price">{set && set.total > cfg.price && <s className="card__was" aria-label={t('item.separately')}>{formatAMD(set.total, t.lang)}</s>} <Price value={cfg.price} /></p>
          : <p className="card__price">{t('card.from', { p: '' }).trim()} <Price value={fromPrice(product, combos, pricing)} /></p>}
      </div>
    </Link>
  );
}
