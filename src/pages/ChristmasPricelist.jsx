import { Link } from 'react-router-dom';
import { useT } from '../i18n.jsx';
import { useReveal } from '../lib/motion.js';

// Christmas 2027 pricelist at /:lang/christmas/pricelist (the shop is /christmas): its pages as images in public/christmas/ (WebP).
const PAGES = [1, 2, 3, 4, 5];

export default function ChristmasPricelist() {
  const t = useT();
  useReveal([t.lang]);
  return (
    <section className="xmas page-pad">
      <div className="wrap">
        <nav className="crumbs" aria-label="Breadcrumb"><Link to={t.path('/christmas')}>{t('xmas.back')}</Link></nav>
        <header className="page-head xmas__head">
          <p className="eyebrow">{t('xmas.list.eyebrow')}</p>
          <h1 className="h1">{t('xmas.list.title')}</h1>
          <p className="lede">{t('xmas.list.lede')}</p>
        </header>
        <div className="xmas__pages">
          {PAGES.map(n => (
            <img key={n} className="xmas__page reveal" src={`/christmas/page-${n}.webp`} width="1350" height="2125"
              alt={t('xmas.page', { n, total: PAGES.length })} loading={n > 1 ? 'lazy' : 'eager'} decoding="async" />
          ))}
        </div>
      </div>
    </section>
  );
}
