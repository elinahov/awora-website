import { useT } from '../i18n.jsx';
import { useReveal } from '../lib/motion.js';

// Christmas 2027 pricelist: the PDF's pages as images (readable on every phone), plus the PDF to download.
// Files live in public/christmas/ (pages rendered from the PDF at 2.5×, WebP).
const PDF = '/christmas/Awora-Christmas-2027.pdf';
const PAGES = [1, 2, 3, 4, 5];

export default function Christmas() {
  const t = useT();
  useReveal([t.lang]);
  return (
    <section className="xmas page-pad">
      <div className="wrap">
        <header className="page-head xmas__head">
          <p className="eyebrow">{t('xmas.eyebrow')}</p>
          <h1 className="h1">{t('xmas.title')}</h1>
          <p className="lede">{t('xmas.lede')}</p>
          <div className="xmas__actions">
            <a className="btn btn--ink magnet" href={PDF} download>{t('xmas.download')}</a>
            <a className="btn btn--line" href={PDF} target="_blank" rel="noreferrer">{t('xmas.open')}</a>
          </div>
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
