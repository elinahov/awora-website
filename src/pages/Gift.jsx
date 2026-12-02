import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useT } from '../i18n.jsx';
import { useCatalog } from '../lib/catalog.jsx';
import { formatAMD, initialConfig } from '../lib/config.js';
import { reducedMotion } from '../lib/motion.js';
import { track } from '../lib/analytics.js';
import ProductPreview from '../components/ProductPreview.jsx';
import { AWMark, Wordmark } from '../components/Logo.jsx';
import { GIFT_KEY, normGiftCode } from '../lib/gift.js';
import { draw } from '../components/Living.jsx';

/* Gift card reveal. The email links to /:lang/gift?code=AW-XXXX-XXXX and the card is loaded from
   /api/gift. Without a database (or for a hand-made link) the details can ride in the URL:
   ?to=Ani&from=Mark&amount=20000&code=…&msg=… (all optional). Stages:
   0 sealed envelope → 1 seal pops, flap opens → 2 card rises out → 3 card in front, party, message. */

const FX = ['#DDA9AE', '#B9C6A2', '#526B9B', '#641C35', '#A9B5CD', '#2D3A6A', '#C9A24A', '#E8CF8A'];
const GOLD = ['#C9A24A', '#E8CF8A', '#B08A35', '#F2DFA6'];
const CONFETTI = ['pill', 'moon', 'ring', 'dot'];
const rnd = (a, b) => a + Math.random() * (b - a);
const clean = (v, n) => (v || '').replace(/\s+/g, ' ').trim().slice(0, n);

function Confetti({ origin }) {
  const bits = useMemo(() => Array.from({ length: 80 }, (_, i) => {
    const a = rnd(-Math.PI, 0), v = rnd(140, 420);
    return {
      i, shape: CONFETTI[i % 4], c: i % 3 === 0 ? GOLD[i % 4] : FX[i % FX.length], s: rnd(8, 16),
      x: Math.cos(a) * v * 1.3, y: Math.sin(a) * v, fall: rnd(320, 620), r: rnd(-540, 540), d: rnd(0, .25), t: rnd(1.9, 3.1)
    };
  }), []);
  return (
    <div className="gift-fx" aria-hidden="true">
      {bits.map(b => (
        <i key={b.i} className={`cf cf--${b.shape}`} style={{
          left: origin.x, top: origin.y, '--c': b.c, '--s': `${b.s}px`, '--x': `${b.x}px`, '--y': `${b.y}px`,
          '--f': `${b.fall}px`, '--r': `${b.r}deg`, animationDelay: `${b.d}s`, animationDuration: `${b.t}s`
        }} />
      ))}
    </div>
  );
}

const Balloon = ({ c }) => (
  <svg viewBox="0 0 60 150">
    <path d="M30 2C14 2 3 15 3 32c0 20 15 36 27 40 12-4 27-20 27-40C57 15 46 2 30 2Z" fill={c} />
    <path d="M25 76h10l-5-6z" fill={c} />
    <path d="M30 76c-6 14 6 24 0 38s6 24 0 34" fill="none" stroke="#2D3A6A" strokeOpacity=".35" strokeWidth="1.4" />
  </svg>
);

function Balloons() {
  const list = useMemo(() => [
    { x: 6, c: FX[0], d: 0, t: 9, s: 1 }, { x: 18, c: FX[2], d: .6, t: 10.5, s: .8 }, { x: 30, c: FX[1], d: 1.4, t: 9.5, s: .9 },
    { x: 68, c: FX[3], d: .3, t: 10, s: .85 }, { x: 80, c: FX[1], d: 1, t: 9, s: 1 }, { x: 92, c: FX[0], d: 1.8, t: 11, s: .75 },
    { x: 48, c: FX[4], d: 2.4, t: 11.5, s: .7 }
  ], []);
  return (
    <div className="gift-fx" aria-hidden="true">
      {list.map((b, i) => (
        <span key={i} className="balloon" style={{ left: `${b.x}%`, '--s': b.s, animationDelay: `${b.d}s`, animationDuration: `${b.t}s` }}>
          <span className="balloon__sway" style={{ animationDelay: `${-i * .7}s` }}><Balloon c={b.c} /></span>
        </span>
      ))}
    </div>
  );
}

const SPARKS = [[-6, 10], [104, 6], [-4, 82], [102, 90], [18, -8], [82, -10], [50, 108], [30, 104], [70, -6], [108, 48], [-8, 46]];
const Sparkles = () => (
  <div className="sparks" aria-hidden="true">
    {SPARKS.map(([x, y], i) => (
      <svg key={i} className="spark" viewBox="0 0 24 24" style={{ left: `${x}%`, top: `${y}%`, '--c': GOLD[i % 4], animationDelay: `${.15 * i}s`, '--z': .6 + (i % 3) * .25 }}>
        <path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" />
      </svg>
    ))}
  </div>
);

// gold dust drifting up around the envelope and the card
function GoldDust() {
  const bits = useMemo(() => Array.from({ length: 22 }, (_, i) => ({
    i, x: rnd(-8, 108), y: rnd(10, 105), s: rnd(3, 8), d: rnd(0, 6), t: rnd(4.5, 8), c: GOLD[i % 4], star: i % 4 === 0
  })), []);
  return (
    <div className="dust" aria-hidden="true">
      {bits.map(b => b.star
        ? <svg key={b.i} className="dust__bit" viewBox="0 0 24 24" style={{ left: `${b.x}%`, top: `${b.y}%`, width: b.s * 2.4, height: b.s * 2.4, fill: b.c, animationDelay: `${-b.d}s`, animationDuration: `${b.t}s` }}><path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" /></svg>
        : <i key={b.i} className="dust__bit" style={{ left: `${b.x}%`, top: `${b.y}%`, width: b.s, height: b.s, background: b.c, animationDelay: `${-b.d}s`, animationDuration: `${b.t}s` }} />)}
    </div>
  );
}

// home-page friends keeping the sealed envelope company (they drift off once it opens)
const B = { navy: '#526B9B', rose: '#DDA9AE', wasabi: '#B9C6A2', sky: '#A9B5CD', lilac: '#E9CFCF', mint: '#D5DCC6' };
const FLYERS = [
  { obj: 'butterfly', pair: [B.sky, B.rose], w: 84, x: 16, y: 30, mx: 8, my: 16, a: 'flyA', t: 14 },
  { obj: 'balloon', pair: [B.navy], w: 116, x: 7, y: 56, mx: 2, my: 72, a: 'giftBob', t: 7 },
  { obj: 'balloon', pair: [B.rose], w: 96, x: 88, y: 20, mx: 80, my: 14, a: 'giftBob', t: 8.5, d: 1.5 },
  { obj: 'butterfly', pair: [B.navy, B.wasabi], w: 66, x: 84, y: 64, mx: 76, my: 76, a: 'flyB', t: 17 },
  { obj: 'airballoon', pair: [B.navy, B.wasabi], w: 96, x: 74, y: 6, mx: 62, my: 6, a: 'giftDrift', t: 13, desk: true },
  { obj: 'butterfly', pair: [B.lilac, B.mint], w: 50, x: 28, y: 82, mx: 30, my: 84, a: 'flyB', t: 12, d: 3, desk: true },
  { obj: 'balloon', pair: [B.wasabi], w: 78, x: 22, y: 6, mx: 0, my: 0, a: 'giftBob', t: 9, d: 3, desk: true }
];
const Flyers = () => (
  <div className="flyers" aria-hidden="true">
    {FLYERS.map((f, i) => (
      <span key={i} className={`flyer${f.desk ? ' flyer--desk' : ''}`}
        style={{ '--x': `${f.x}%`, '--y': `${f.y}%`, '--mx': `${f.mx}%`, '--my': `${f.my}%`, '--fw': `${f.w}px`, animationName: f.a, animationDuration: `${f.t}s`, animationDelay: `${-(f.d || 0)}s` }}
        dangerouslySetInnerHTML={{ __html: draw(f.obj, f.pair) }} />
    ))}
  </div>
);

export default function Gift() {
  const t = useT();
  const { products, combos } = useCatalog();
  const [q] = useSearchParams();
  const rawCode = clean(q.get('code'), 32).toUpperCase();
  const [card, setCard] = useState(null); // from the database, when the code is real
  useEffect(() => {
    const c = normGiftCode(rawCode);
    if (!c) return;
    try { localStorage.setItem(GIFT_KEY, c); } catch { /* private mode */ } // the checkout fills it in
    let live = true;
    fetch('/api/gift', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'view', code: c }) })
      .then(r => r.ok ? r.json() : null).then(b => { if (live && b?.card) setCard(b.card); }).catch(() => {});
    return () => { live = false; };
  }, [rawCode]);
  const to = card?.to ?? clean(q.get('to'), 40), from = card?.from ?? clean(q.get('from'), 40), msg = card?.message ?? clean(q.get('msg'), 400);
  const code = card?.code || rawCode;
  const amount = card?.amount ?? Math.max(0, Math.round(Number(q.get('amount')) || 0));
  // balance and state only exist for cards from the database
  const note = !card ? '' : card.state === 'empty' ? t('gift.state.empty') : card.state === 'expired' ? t('gift.state.expired')
    : card.state === 'void' ? t('gift.state.void') : card.balance < card.amount ? t('gift.state.left', { b: formatAMD(card.balance, t.lang) })
    : card.expires ? t('gift.state.until', { d: new Date(card.expires).toLocaleDateString(t.lang === 'hy' ? 'hy-AM' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) }) : '';

  const [stage, setStage] = useState(0);
  const [party, setParty] = useState(0); // bumps to replay confetti
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const [panel, setPanel] = useState(null);
  const [copied, setCopied] = useState(false);
  const cardRef = useRef(null), panelRef = useRef(null), timers = useRef([]), opened = useRef(false);

  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  const run = () => {
    if (reducedMotion()) { setStage(3); return; }
    setStage(1);
    later(() => setStage(2), 750);
    later(() => setStage(3), 1700);
  };
  const open = () => {
    if (opened.current) return;
    opened.current = true;
    track('gift_open', { amount });
    run();
  };
  // Always start at the top with the sealed envelope: the browser would otherwise restore the old
  // scroll position on reload (usually down by the message from the last visit).
  useEffect(() => {
    const prev = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    const top = () => window.scrollTo(0, 0);
    addEventListener('load', top, { once: true });
    return () => { history.scrollRestoration = prev; removeEventListener('load', top); };
  }, []);
  // opens by itself shortly after landing; a tap opens it straight away
  useEffect(() => { later(open, 1600); return () => timers.current.forEach(clearTimeout); }, []); // eslint-disable-line

  const celebrate = () => {
    const r = cardRef.current?.getBoundingClientRect();
    if (r) setOrigin({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    setParty(n => n + 1);
  };
  useEffect(() => { if (stage === 3 && !reducedMotion()) later(celebrate, 350); }, [stage]); // eslint-disable-line

  const replay = () => {
    timers.current.forEach(clearTimeout); timers.current = [];
    setPanel(null); setParty(0); setStage(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    later(run, 700);
  };

  const toggle = id => {
    const next = panel === id ? null : id;
    setPanel(next);
    if (next) { track('gift_panel', { panel: id }); requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked: code stays selectable */ }
  };

  // what Awora makes: one cover and one outline frame from the live catalog, plus a second cover
  const stampProduct = useMemo(() => products.find(p => p.category === 'cover'), [products]);
  const picks = useMemo(() => {
    const covers = products.filter(p => p.category === 'cover'), outlines = products.filter(p => p.category === 'outline');
    return [covers[0], outlines[0], covers[3] || covers[1]].filter(Boolean);
  }, [products]);

  const head = to ? t('gift.title.to', { to }) : t('gift.title');
  const sub = from ? t('gift.sub.from', { from }) : t('gift.sub');

  return (
    <section className={`gift gift--s${stage}`}>
      {!reducedMotion() && <Flyers />}
      <div className="gift__scene">
        <span className="gift__glow" aria-hidden="true" />
        <span className="gift__rays" aria-hidden="true" />
        {!reducedMotion() && <GoldDust />}
        {stage === 3 && <Sparkles />}
        <div className="gcard" ref={cardRef}>
          <span className="gcard__moon" aria-hidden="true" />
          <span className="gcard__ring" aria-hidden="true" />
          <span className="gcard__shine" aria-hidden="true" />
          <div className="gcard__top">
            <Wordmark className="gcard__logo" />
            <span className="gcard__label">{t('gift.card')}</span>
          </div>
          <div className="gcard__amount">{amount ? formatAMD(amount, t.lang) : t('gift.card.big')}</div>
          <div className="gcard__foot">
            <span>{to ? t('gift.card.for', { to }) : t('gift.card.tag')}</span>
            {code && <span className="gcard__code">{code}</span>}
          </div>
        </div>

        <button type="button" className="env" onClick={open} aria-label={t('gift.open')} disabled={stage > 0} tabIndex={stage ? -1 : 0}>
          <span className="env__back" />
          <span className="env__flap"><i className="env__face env__face--out" /><i className="env__face env__face--in" /></span>
          <svg className="env__front" viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 0L150 112L0 200Z" fill="#E6B9BD" />
            <path d="M300 0L150 112L300 200Z" fill="#E6B9BD" />
            <path d="M0 200L150 96L300 200Z" fill="#D69CA2" />
            <path d="M0 0L150 112L300 0" fill="none" stroke="#C9A24A" strokeWidth="1.6" strokeOpacity=".55" vectorEffect="non-scaling-stroke" />
            <path d="M0 200L150 96L300 200" fill="none" stroke="#C9A24A" strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
          </svg>
          <span className="env__art" aria-hidden="true">
            <span className="env__stamp">{stampProduct && <ProductPreview config={initialConfig(stampProduct, combos)} />}<b>Awora</b></span>
            <svg className="env__postmark" viewBox="0 0 220 100">
              <defs><path id="pm-ring" d="M50 50m-34 0a34 34 0 1 1 68 0a34 34 0 1 1 -68 0" /></defs>
              <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="2.5" />
              <circle cx="50" cy="50" r="24" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <text fontSize="10.5" fontWeight="700" letterSpacing="2" fill="currentColor"><textPath href="#pm-ring">AWORA · HAPPY SPACES ·</textPath></text>
              <path d="M58 46l-4-8-4 8 4 3z" fill="currentColor" />
              {[30, 50, 70].map(y => <path key={y} d={`M102 ${y}c12-10 24 10 36 0s24 10 36 0 24 10 36 0`} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />)}
            </svg>
            <span className="env__moons"><i /><i /></span>
            <span className="env__ring" />
            {to && <span className="env__tag">{t('gift.card.for', { to })}</span>}
          </span>
          <span className="env__ribbon" aria-hidden="true" />
          <span className="env__seal"><AWMark /></span>
        </button>
        <p className="gift__hint" aria-hidden={stage > 0}>{t('gift.tap')}</p>
      </div>

      {party > 0 && <Confetti key={party} origin={origin} />}
      {stage === 3 && !reducedMotion() && <Balloons />}

      <div className="gift__after wrap">
        <h1 className="h1">{head}</h1>
        <p className="lede">{sub}</p>
        {note && <p className={`gift__note${card.state !== 'ok' ? ' gift__note--off' : ''}`}>{note}</p>}
        {msg && <blockquote className="gift__msg"><p>{msg}</p>{from && <cite>{from}</cite>}</blockquote>}
        {code && (
          <div className="gift__code">
            <span>{t('gift.code')}</span>
            <b>{code}</b>
            <button type="button" className="btn btn--line gift__copy" onClick={copy}>{copied ? t('gift.copied') : t('gift.copy')}</button>
          </div>
        )}
        <div className="gift__btns">
          <button type="button" className="btn btn--ink magnet" aria-expanded={panel === 'how'} aria-controls="gift-panel" onClick={() => toggle('how')}>{t('gift.how')}</button>
          <button type="button" className="btn btn--line" aria-expanded={panel === 'offer'} aria-controls="gift-panel" onClick={() => toggle('offer')}>{t('gift.offer')}</button>
        </div>

        <div id="gift-panel" ref={panelRef} className="gift__panel" hidden={!panel}>
          {panel === 'how' && (
            <>
              <h2 className="h3">{t('gift.how.title')}</h2>
              <ol className="gift__steps">
                {[1, 2, 3, 4].map(n => (
                  <li key={n}><b>{n}</b><div><h3>{t(`gift.how.${n}.t`)}</h3><p>{t(`gift.how.${n}.d`)}</p></div></li>
                ))}
              </ol>
              <Link className="btn btn--ink" to={t.path('/catalog')}>{t('gift.shop')}</Link>
            </>
          )}
          {panel === 'offer' && (
            <>
              <h2 className="h3">{t('gift.offer.title')}</h2>
              <p className="lede">{t('gift.offer.lede')}</p>
              <div className="gift__picks">
                {picks.map((p, i) => (
                  <Link key={p.slug} to={t.path(`/product/${p.slug}`)} className={`gift__pick field--${['petal', 'butter', 'periwinkle'][i]}`}>
                    <ProductPreview config={initialConfig(p, combos)} className="gift__pick-img" title={t.pick(p.name)} realistic />
                    <span>{t(`gift.offer.${p.category}`)}</span>
                  </Link>
                ))}
              </div>
              <p className="small">{t('gift.offer.more')}</p>
              <Link className="btn btn--ink" to={t.path('/catalog')}>{t('gift.shop')}</Link>
            </>
          )}
        </div>

        <button type="button" className="gift__replay" onClick={replay}>{t('gift.replay')}</button>
      </div>
    </section>
  );
}
