import { Link } from 'react-router-dom';
import { useT } from '../i18n.jsx';
import { useCatalog } from '../lib/catalog.jsx';
import { useReveal } from '../lib/motion.js';
import { hasTag } from '../lib/config.js';
import ProductCard from '../components/ProductCard.jsx';

// The Christmas shop: every published product tagged 'christmas', grouped by collection
// (in collection order; untagged collections and products without one go last).
export const XMAS_TAG = 'christmas';

export default function Christmas() {
  const t = useT();
  const { products, collections } = useCatalog();
  const list = products.filter(p => hasTag(p, XMAS_TAG));
  const groups = [
    ...collections.map(c => ({ id: c.id, name: t.pick(c.name), color: c.color, items: list.filter(p => p.collection === c.id) })),
    { id: 'more', name: t('xmas.more'), color: 'ivory', items: list.filter(p => !collections.some(c => c.id === p.collection)) }
  ].filter(g => g.items.length);
  useReveal([t.lang, list.length]);
  let n = 0;

  return (
    <section className="xshop page-pad">
      <div className="wrap">
        <header className="page-head xshop__head">
          <p className="eyebrow">{t('xmas.eyebrow')}</p>
          <h1 className="h1">{t('xmas.title')}</h1>
          <p className="lede">{t('xmas.lede')}</p>
          <div className="xshop__nav">
            {groups.map(g => <a key={g.id} className="chip" href={`#${g.id}`}><i className="chip__swatch" style={{ background: `var(--${g.color})` }} aria-hidden="true" />{g.name}</a>)}
            <Link className="xshop__list" to={t.path('/christmas/pricelist')}>{t('xmas.pricelist')} →</Link>
          </div>
        </header>

        {!groups.length && <p className="lede">{t('xmas.empty')}</p>}
        {groups.map(g => (
          <section key={g.id} id={g.id} className="xshop__group">
            <div className="xshop__ghead">
              <h2 className="h2">{g.name}</h2>
              {t.has(`xmas.note.${g.id}`) && <p className="small">{t(`xmas.note.${g.id}`)}</p>}
            </div>
            <div className="grid">{g.items.map(p => <ProductCard key={p.slug} product={p} index={n++} />)}</div>
          </section>
        ))}
      </div>
    </section>
  );
}
