import { useEffect, useRef, useState } from 'react';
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
  const [open, setOpen] = useState(false);
  const [only, setOnly] = useState(null); // a collection id, or null = everything
  const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = e => { if (e.key === 'Escape' || (e.type === 'pointerdown' && !box.current?.contains(e.target))) setOpen(false); };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, [open]);
  const shown = groups.filter(g => !only || g.id === only);
  useReveal([t.lang, list.length, only]);
  let n = 0;

  return (
    <section className="xshop page-pad">
      <div className="wrap">
        <header className="page-head xshop__head">
          <p className="eyebrow">{t('xmas.eyebrow')}</p>
          <div className="xshop__titlebar">
            <h1 className="h1">{t('xmas.title')}</h1>
            {groups.length > 1 && (
              <div className="xshop__filter" ref={box}>
                <button type="button" className={`xshop__fbtn${only ? ' on' : ''}`} aria-label={t('xmas.filters')} aria-expanded={open} aria-controls="xshop-filters" onClick={() => setOpen(o => !o)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2.2" /><circle cx="10" cy="17" r="2.2" /></svg>
                  <span>{t('xmas.filters')}</span>
                  {only && <i className="xshop__fdot" aria-hidden="true" />}
                </button>
                {open && (
                  <div className="xshop__panel" id="xshop-filters" role="group" aria-label={t('xmas.filters')}>
                    <button type="button" className={`chip${!only ? ' on' : ''}`} aria-pressed={!only} onClick={() => { setOnly(null); setOpen(false); }}>{t('xmas.all')}</button>
                    {groups.map(g => (
                      <button type="button" key={g.id} className={`chip${only === g.id ? ' on' : ''}`} aria-pressed={only === g.id} onClick={() => { setOnly(g.id); setOpen(false); }}>
                        <i className="chip__swatch" style={{ background: `var(--${g.color})` }} aria-hidden="true" />{g.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {!groups.length && <p className="lede">{t('xmas.empty')}</p>}
        {shown.map(g => (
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
