import { useT } from '../i18n.jsx';
import { formatAMD } from '../lib/config.js';
import { PREORDER, listPrice } from '../lib/preorder.js';

// A price, with the pre-order list price struck through before it. `qty` multiplies both.
export function Price({ value, qty = 1, className = '' }) {
  const t = useT();
  return <span className={`price ${className}`}>
    {PREORDER.on && <s className="price__was" aria-label={t('preorder.was')}>{formatAMD(listPrice(value) * qty, t.lang)}</s>}
    <b className="price__now">{formatAMD(value * qty, t.lang)}</b>
  </span>;
}

// Small pre-order notice: tag + one line. `compact` is the one-line pill for the hero.
export function PreorderBanner({ compact = false, className = '' }) {
  const t = useT();
  if (!PREORDER.on) return null;
  return <div className={`preorder${compact ? ' preorder--compact' : ''} ${className}`} role="note">
    <span className="preorder__tag">{t('preorder.tag')}</span>
    <p>{t(compact ? 'preorder.short' : 'preorder.text')}</p>
  </div>;
}
