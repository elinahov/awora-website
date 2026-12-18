import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useT } from '../i18n.jsx';
import { isAvailable, useCatalog } from '../lib/catalog.jsx';
import { configToQuery, fieldFor, initialConfig, normLevers, patternsFor, shapesFor } from '../lib/config.js';
import { COVER_SHAPES, PATTERNS, SECTION_TYPES } from '../data/seed.js';
import { formatAMD } from '../lib/config.js';
import { clamp, isMobile, lerp, reducedMotion, useReveal } from '../lib/motion.js';
import { contactLinks } from '../site.js';
import ProductPreview from '../components/ProductPreview.jsx';
import { designName } from '../lib/design.js';
import ProductCard from '../components/ProductCard.jsx';
import Living, { HOME_FLIGHTS } from '../components/Living.jsx';
import { AWMark } from '../components/Logo.jsx';
import { ArcBadge, Count, HalfMoons, Ribbons, Sticker } from '../components/Decor.jsx';
import { PreorderBanner } from '../components/Preorder.jsx';
import { PREORDER } from '../lib/preorder.js';

const WALK_PRODUCT = 'clover-duo';

/* Hero pieces: five fixed designs that orbit the headline. Each opens the configurator with
   that exact design (via the query string) on a cover product, which only lends its name/page. */
const plateCfg = (shape, pattern, colors, sections, slots, levers = []) =>
  ({ kind: 'cover', shape, pattern, colors, sections, slots: Array.from({ length: 4 }, (_, i) => slots[i] || slots[slots.length - 1]), levers: normLevers(levers), orientation: 'h' });
const HERO_DESIGNS = [
  { slug: 'cloud-switch', realistic: true, cfg: plateCfg('square', 'halves', { base: 'sand', pattern: 'black', accent: 'sand' }, 1, ['k1']) },
  { slug: 'cloud-switch', realistic: false, cfg: plateCfg('cloud', 'grid', { base: 'navy', pattern: 'yellow', accent: 'yellow' }, 1, ['k1']) },
  { slug: 'dotty-socket', realistic: true, cfg: plateCfg('wavy', 'checks', { base: 'yellow', pattern: 'green', accent: 'white' }, 2, ['socket', 'k1'], [[], ['flower']]) },
  { slug: 'flower-switch', realistic: true, cfg: plateCfg('flower', 'edge', { base: 'sunflower', pattern: 'white', accent: 'white' }, 1, ['k1'], [['circle']]) },
  { slug: 'cloud-switch', realistic: true, cfg: plateCfg('square', 'confetti', { base: 'misty', pattern: 'yellow', accent: 'yellow' }, 1, ['k1']) }
];

/* ---------- hero tile: one fixed design ---------- */
function HeroTile({ design, product, i }) {
  const t = useT();
  const { combos } = useCatalog();
  const name = designName(design.cfg, product, combos, t);
  const to = t.path(`/product/${product.slug}?${new URLSearchParams(configToQuery(design.cfg))}`);
  return (
    <Link data-orbit to={to} className={`tile t-${i}`} aria-label={`${t('hero.tile')}: ${name}`}>
      <div className="tile__in">
        <ProductPreview className="tile__img on" config={design.cfg} title={name} realistic={design.realistic} />
        <span className="tile__label">{name} <span aria-hidden="true">↗</span></span>
      </div>
    </Link>
  );
}

/* headline: line one ends on a tilted pill, line two's letters bounce one after another */
function Headline({ l1, l2 }) {
  const words = l1.split(' '), [, last, punct] = words.pop().match(/^(.*?)([,.։՝]*)$/);
  let n = 0;
  const l2words = l2.split(' ');
  return (
    <h1 id="hero-title" className="hl" aria-label={`${l1} ${l2}`}>
      <span aria-hidden="true">
        <span className="w"><span>{words.join(' ')}</span></span>{' '}
        <span className="w w--pill"><span>{last}</span></span><span className="w w--punct"><span>{punct}</span></span>
        <br />
        <span className="w w--accent"><span>{l2words.map((wd, k) => <span key={k}>
          <span className="hl__word">{Array.from(wd).map((c, j) => <span className="ch" key={j} style={{ '--i': n++ }}>{c}</span>)}</span>{k < l2words.length - 1 ? ' ' : ''}
        </span>)}</span></span>
      </span>
    </h1>
  );
}

function Hero() {
  const t = useT();
  const { products, combos, pricing } = useCatalog();
  const heroRef = useRef(null), copyRef = useRef(null);
  const tiles = HERO_DESIGNS.map(d => ({ ...d, product: products.find(p => p.slug === d.slug) })).filter(d => d.product);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => setLoaded(true)); return () => cancelAnimationFrame(r); }, []);

  // pieces slowly orbit the headline on an ellipse; scroll spins and widens it; the mouse adds a little parallax
  useEffect(() => {
    const hero = heroRef.current, copy = copyRef.current;
    const orbit = [...hero.querySelectorAll('[data-orbit]')].map((el, i, all) => ({ el, base: -Math.PI / 2 + i * 2 * Math.PI / all.length + .35, w: 0, h: 0 }));
    const RM = reducedMotion();
    let ocx = 0, ocy = 0, orx = 0, ory = 0, cr = null, vh = innerHeight, pmx = 0, pmy = 0, smx = 0, smy = 0, raf = 0, phone = false;
    const size = () => {
      vh = innerHeight;
      // phones orbit too: a tall ellipse whose sides run just past the screen edges, so pieces peek in
      phone = isMobile();
      orbit.forEach(o => { o.w = o.el.offsetWidth; o.h = o.el.offsetHeight; });
      const H = hero.offsetHeight, W = hero.offsetWidth, top = isMobile() ? 110 : 130;
      ocx = W / 2; ocy = copy.offsetTop + copy.offsetHeight / 2;
      const th = Math.max(...orbit.map(o => o.h));
      orx = W * (phone ? .56 : .41);
      ory = Math.max(copy.offsetHeight / 2 + th * .55, Math.min(ocy - top - th * .2, H - ocy - th * .25));
      ory = Math.min(ory, ocy - top - th * .4); // keep the top of the orbit below the header
      if (phone) ory = copy.offsetHeight / 2 + th * .78; // phones: clear the whole copy block; the hero is tall enough (CSS)
      cr = { l: copy.offsetLeft, t: copy.offsetTop, r: copy.offsetLeft + copy.offsetWidth, b: copy.offsetTop + copy.offsetHeight };
    };
    const step = time => {
      const sy = scrollY;
      if (sy < vh * 1.6) {
        smx = lerp(smx, pmx, .06); smy = lerp(smy, pmy, .06);
        const spin = RM ? 0 : time * (2 * Math.PI / 80000) + sy * .0016;
        const k = 1 + sy / vh * .35;
        orbit.forEach(o => {
          const a = o.base + spin, sn = Math.sin(a), sc = .84 + .16 * (sn + 1) / 2, d = 30 * sc;
          const x = ocx + Math.cos(a) * orx * k - o.w / 2 - smx * d;
          const y = ocy + sn * ory * k - o.h / 2 - smy * d;
          o.el.style.transform = `translate3d(${x}px,${y}px,0) scale(${sc})`;
          o.el.style.zIndex = sn > 0 ? 3 : 2;
          // fade out while passing above/below the headline so the copy and buttons stay readable
          // phones: fade a piece while it passes behind the text block, by how much it overlaps it
          let vis;
          if (phone) {
            const w = o.w * sc, h = o.h * sc, l = x + (o.w - w) / 2, tp = y + (o.h - h) / 2;
            const ov = Math.max(0, Math.min(l + w, cr.r) - Math.max(l, cr.l)) * Math.max(0, Math.min(tp + h, cr.b) - Math.max(tp, cr.t));
            vis = 1 - .85 * clamp(ov / (w * h) * 2.5);
          } else vis = clamp((Math.abs(Math.cos(a)) - .22) / .26);
          o.el.style.opacity = vis; o.el.style.pointerEvents = vis < .4 ? 'none' : '';
        });
      }
      if (!RM) raf = requestAnimationFrame(step);
    };
    const onMove = e => { pmx = e.clientX / innerWidth - .5; pmy = e.clientY / innerHeight - .5; };
    size(); step(0);
    const ro = new ResizeObserver(size); ro.observe(hero);
    if (matchMedia('(pointer:fine)').matches) addEventListener('mousemove', onMove);
    if (document.fonts) document.fonts.ready.then(size);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('mousemove', onMove); };
  }, [tiles.length]);

  return (
    <section className={`hero${loaded ? ' loaded' : ''}`} id="hero" ref={heroRef} aria-labelledby="hero-title">
      <Ribbons set="hero" className="hero__ribbons" par="0.15" />
      <HalfMoons className="hero__moons" color="mint" />
      <div className="hero__tiles">
        {tiles.map((d, i) => <HeroTile key={i} design={d} product={d.product} i={i} />)}
      </div>
      <div data-orbit className="seal" aria-hidden="true">
        <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="58" className="seal__disc" />
          <defs><path id="sealRing" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" /></defs>
          <text><textPath href="#sealRing" textLength="270" lengthAdjust="spacing">{t('seal.text')}</textPath></text></svg>
        <AWMark className="seal__aw" />
      </div>
      <div className="hero__copy" ref={copyRef}>
        <span className="eyebrow hero__eyebrow fade-in">{t('hero.eyebrow')}</span>
        <Headline l1={t('hero.l1')} l2={t('hero.l2')} />
        <p className="hero__sub fade-in">{t('hero.sub')}</p>
        <div className="hero__ctas fade-in">
          <Link className="btn btn--ink magnet" to={t.path('/product/clover-duo')}>{t('hero.cta1')} <span aria-hidden="true">→</span></Link>
          <Link className="btn btn--line magnet" to={t.path('/catalog')}>{t('hero.cta2')}</Link>
        </div>
        <ul className="hero__facts fade-in">
          <li>{t('hero.fact1', { p: formatAMD(pricing.coverFirst, t.lang) })}</li><li>{t('hero.fact2')}</li><li>{t('hero.fact3')}</li>
        </ul>
      </div>
      <div className="hero__stickers fade-in">
        <Sticker color="butter" rotate={-8} className="st-a">{t('stick.colors')}</Sticker>
        <Sticker color="periwinkle" rotate={6} className="st-b">{t('stick.sections')}</Sticker>
        <Sticker color="petal" rotate={-4} className="st-c">{t('stick.measure')} <i>✎ {t('stick.drag')}</i></Sticker>
      </div>
      <div className="scroll-cue" aria-hidden="true"><span>{t('hero.scroll')}</span><i /></div>
    </section>
  );
}

/* ---------- two crossing tilted bands moving in opposite directions ---------- */
/* On touch screens a band is a native horizontal scroller the visitor can swipe; it keeps drifting
   on its own (px per second, negative = leftward content flow reversed) and resumes after a swipe. */
function useSwipeBand(ref, speed) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !matchMedia('(hover: none), (max-width: 899px)').matches) return;
    el.classList.add('band--swipe');
    const setW = () => el.querySelector('.band__set')?.offsetWidth || 0;
    let pos = setW(), held = false, resume = 0, last = performance.now(), raf;
    el.scrollLeft = pos;
    // keep the scroll inside the 2nd set so there is always content on both sides
    const wrap = () => { const w = setW(); if (!w) return; if (pos < w * .5) pos += w; else if (pos > w * 1.5) pos -= w; };
    const tick = now => {
      const dt = Math.min(now - last, 64) / 1000; last = now;
      if (!held && now > resume && !reducedMotion()) { pos += speed * dt; wrap(); el.scrollLeft = pos; }
      raf = requestAnimationFrame(tick);
    };
    const down = () => { held = true; };
    const up = () => { held = false; resume = performance.now() + 1200; };
    // user swipes (and their momentum) move `pos`; the drift waits until they settle
    const onScroll = () => { if (held || performance.now() < resume) { if (!held) resume = performance.now() + 900; pos = el.scrollLeft; const p = pos; wrap(); if (p !== pos) el.scrollLeft = pos; } };
    el.addEventListener('touchstart', down, { passive: true });
    el.addEventListener('touchend', up); el.addEventListener('touchcancel', up);
    el.addEventListener('scroll', onScroll, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf); el.classList.remove('band--swipe');
      el.removeEventListener('touchstart', down); el.removeEventListener('touchend', up);
      el.removeEventListener('touchcancel', up); el.removeEventListener('scroll', onScroll);
    };
  }, [ref, speed]);
}

function Bands() {
  const aRef = useRef(null), bRef = useRef(null);
  useSwipeBand(aRef, 28);
  useSwipeBand(bRef, -22);
  const t = useT();
  const { collections } = useCatalog();
  const words = [1, 2, 3, 4].map(i => t(`band.${i}`));
  const rowA = k => <span className="band__set" key={k} aria-hidden={k > 0 || undefined}>
    {collections.map(c => <Link key={c.id} tabIndex={k > 0 ? -1 : undefined} to={t.path(`/catalog?collection=${c.id}`)}>{t.pick(c.name)}</Link>)}
  </span>;
  const rowB = k => <span className="band__set" key={k} aria-hidden="true">{words.map(w => <span key={w}>{w}</span>)}</span>;
  return (
    <div className="bands">
      <nav className="band band--a" ref={aRef} aria-label={t('cat.collection')}><div className="band__track">{[0, 1, 2, 3].map(rowA)}</div></nav>
      <div className="band band--b" ref={bRef} aria-hidden="true"><div className="band__track band__track--rev">{[0, 1, 2, 3].map(rowB)}</div></div>
    </div>
  );
}

/* ---------- Christmas banner under the hero: a wrapped-gift card that opens the Christmas shop ---------- */
// Photos float in a loose pile on the right; a rose ribbon crosses the card like gift wrap and ties in a flat bow.
const XMAS_PILE = ['velvet-ribbon', 'carousel', 'noel', 'chalet', 'candy'];

function XmasBanner() {
  const t = useT();
  const { products } = useCatalog();
  const xmas = products.filter(p => p.tags?.includes('christmas'));
  if (!xmas.length) return null;
  const pile = [...XMAS_PILE.map(s => xmas.find(p => p.slug === s)), ...xmas].filter((p, i, a) => p && p.details?.images?.[0] && a.indexOf(p) === i).slice(0, 5);
  const from = Math.min(...xmas.map(p => Number(p.details?.price) || Infinity));
  return (
    <section className="xbanner wrap" aria-labelledby="xbanner-title">
      <Link to={t.path('/christmas')} className="xbanner__card reveal">
        <span className="xbanner__ribbon xbanner__ribbon--v" aria-hidden="true" />
        <span className="xbanner__ribbon xbanner__ribbon--h" aria-hidden="true" />
        <svg className="xbanner__bow" viewBox="0 0 120 80" aria-hidden="true">
          <path d="M60 40C48 22 20 6 10 16S18 58 60 40Z" /><path d="M60 40C72 22 100 6 110 16S102 58 60 40Z" />
          <path d="M57 42 40 78h12l8-18 8 18h12L63 42Z" /><circle cx="60" cy="40" r="9" />
        </svg>
        <span className="xbanner__moon" aria-hidden="true" />
        <div className="xbanner__text">
          <p className="xbanner__eyebrow">{t('home.xmas.eyebrow')}</p>
          <h2 className="xbanner__title" id="xbanner-title">{t('home.xmas.title')}</h2>
          <p className="xbanner__lede">{t('home.xmas.text')}</p>
          <span className="xbanner__cta">{t('home.xmas.cta')} <span aria-hidden="true">→</span></span>
          {Number.isFinite(from) && <span className="xbanner__from">{t('home.xmas.from', { p: formatAMD(from, t.lang) })}</span>}
        </div>
        <div className="xbanner__pile" aria-hidden="true">
          {pile.map((p, i) => <img key={p.slug} className={`xbanner__pic xbanner__pic--${i + 1}`} src={p.details.images[0]} alt="" loading="lazy" decoding="async" draggable="false" />)}
        </div>
      </Link>
    </section>
  );
}

/* ---------- a live mini studio, the same cover as the configurator ---------- */
// Starting design: a navy cloud cover with a yellow grid and a yellow lever.
const STUDIO_START = { shape: 'cloud', pattern: 'grid', colors: { base: 'navy', pattern: 'yellow', accent: 'yellow' } };

function Studio() {
  const t = useT();
  const { products, combos, colors } = useCatalog();
  const product = products.find(p => p.slug === WALK_PRODUCT);
  const ok = id => colors.some(c => c.id === id && isAvailable(c));
  const startColors = Object.values(STUDIO_START.colors).every(ok) ? STUDIO_START.colors : null;
  const [picked, setColors] = useState(null);
  const [shape, setShape] = useState(STUDIO_START.shape);
  if (!product) return null;
  const base = initialConfig(product, combos);
  const cfg = {
    ...base, sections: 1, slots: base.slots.map(() => 'k1'), levers: normLevers(), orientation: 'h',
    pattern: STUDIO_START.pattern, shape,
    colors: picked || startColors || base.colors
  };
  const combo = combos.find(c => c.base === cfg.colors.base && c.pattern === cfg.colors.pattern && c.accent === cfg.colors.accent)?.id;
  const hex = id => colors.find(c => c.id === id)?.hex;
  const query = new URLSearchParams(configToQuery(cfg)).toString();
  return (
    <section className="studio-sec sec-pad" id="studio">
      <div className="wrap">
        <div className="bento__card bento__studio reveal">
          <div className="studio__copy">
            <h3>{t('try.t')}</h3>
            <p>{t('try.d')}</p>
          </div>
          <div className={`studio__stage field--${fieldFor(cfg.colors.base, 'ivory')}`}>
            <ProductPreview config={cfg} className="studio__img" title={t.pick(product.name)} realistic />
          </div>
          <div className="studio__ctrl">
            <span className="studio__label">{t('try.pairs')}</span>
            <div className="studio__row">
              {combos.map(c => (
                <button key={c.id} className={`combo${combo === c.id ? ' on' : ''}`} aria-pressed={combo === c.id} title={t.pick(c.name)} aria-label={t.pick(c.name)} onClick={() => setColors({ base: c.base, pattern: c.pattern, accent: c.accent })}>
                  <span style={{ '--a': hex(c.base), '--b': hex(c.pattern), '--c': hex(c.accent) }} />
                </button>
              ))}
            </div>
            <span className="studio__label">{t('try.shapes')}</span>
            <div className="studio__row">
              {COVER_SHAPES.map(s => <button key={s.id} className={`pill${shape === s.id ? ' on' : ''}`} aria-pressed={shape === s.id} onClick={() => setShape(s.id)}>{t.pick(s.name)}</button>)}
            </div>
            <Link className="btn btn--cream magnet" to={t.path(`/product/${WALK_PRODUCT}?${query}`)}>{t('try.cta')} <span aria-hidden="true">→</span></Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Room I: pinned horizontal walk through finished designs ---------- */
/* Each piece is a full design (shape, sections, pattern, colors), covers and outline frames mixed.
   It links to the product of its line with the design in the URL, so the configurator opens on it.
   [kind, shape, slots, pattern, base, pattern color, accent, lever toppers?] */
const WALK_DESIGNS = [
  ['cover', 'clover', ['k1'], 'cherries', 'yellow', 'red', 'white'],
  ['cover', 'cloud', ['k1', 'socket'], 'flowers', 'blue', 'white', 'white'],
  ['cover', 'flower', ['socket'], 'checks', 'sand', 'orange', 'white'],
  ['cover', 'circle', ['k1'], 'dots', 'red', 'white', 'white'],
  ['cover', 'square', ['k1', 'k1'], 'tiles', 'navy', 'sunflower', 'sunflower'],
  ['cover', 'cloud', ['socket', 'k1'], 'sparkles', 'navy', 'sunflower', 'white'],
  ['cover', 'wavy', ['k1'], 'stripes', 'white', 'green', 'green'],
  ['cover', 'clover', ['k1', 'k1'], 'grid', 'green', 'white', 'white'],
  ['cover', 'flower', ['k1'], 'plain', 'sunflower', 'sunflower', 'white'],
  ['cover', 'square', ['k1', 'socket'], 'halves', 'black', 'sand', 'sand']
];
const WALK_SLUGS = { cover: 'cloud-switch', outline: 'wavy-outline' };
const walkConfig = ([kind, shape, slots, pattern, base, pcolor, accent, levers]) => ({
  kind, shape, pattern, orientation: 'h', sections: slots.length,
  slots: Array.from({ length: 4 }, (_, i) => slots[i] || slots[slots.length - 1]),
  levers: normLevers(levers), colors: { base, pattern: pcolor, accent }
});

function Walk() {
  const t = useT();
  const { products, colors } = useCatalog();
  const pieces = WALK_DESIGNS.map(walkConfig).filter(cfg => products.some(p => p.slug === WALK_SLUGS[cfg.kind]));
  const nameOf = (list, id) => t.pick(list.find(o => o.id === id)?.name || { en: id, hy: id });
  // caption, as on the board: "01 Clover · Cherries · Yellow / Red" (plain shows just the color)
  const label = cfg => [
    nameOf(shapesFor(cfg.kind), cfg.shape),
    nameOf(patternsFor(cfg.kind), cfg.pattern),
    cfg.pattern === 'plain' || cfg.colors.pattern === cfg.colors.base
      ? nameOf(colors, cfg.colors.base)
      : `${nameOf(colors, cfg.colors.base)} / ${nameOf(colors, cfg.colors.pattern)}`
  ].join(' · ');
  const secRef = useRef(null), trackRef = useRef(null), barRef = useRef(null);
  const [n, setN] = useState(1);
  useEffect(() => {
    const sec = secRef.current, track = trackRef.current, bar = barRef.current;
    let dist = 0, raf = 0, last = -1;
    const size = () => { dist = Math.max(0, track.scrollWidth - innerWidth); sec.style.height = (dist + innerHeight) + 'px'; };
    const step = () => {
      const r = sec.getBoundingClientRect();
      const p = clamp(-r.top / Math.max(1, dist));
      if (p !== last) {
        last = p;
        track.style.transform = `translate3d(${-p * dist}px,0,0)`;
        bar.style.transform = `scaleX(${p})`;
        setN(Math.min(pieces.length, 1 + Math.floor(p * pieces.length)));
      }
      raf = requestAnimationFrame(step);
    };
    size(); raf = requestAnimationFrame(step);
    const ro = new ResizeObserver(size); ro.observe(track); addEventListener('resize', size);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('resize', size); };
  }, [pieces.length]);
  if (!pieces.length) return null;
  return (
    <section className="walk" id="walk" ref={secRef} aria-labelledby="walk-title">
      <div className="walk__stick">
        <div className="walk__track" ref={trackRef}>
          <Ribbons set="walk" className="walk__ribbon" />
          <div className="walk__intro">
            <p className="eyebrow">{t('walk.eyebrow')}</p>
            <h2 id="walk-title" className="display">{t('walk.title')}</h2>
            <p className="lede">{t('walk.lede')}</p>
          </div>
          {pieces.map((cfg, i) => {
            const no = String(i + 1).padStart(2, '0'), cap = label(cfg);
            const q = new URLSearchParams(configToQuery(cfg)).toString();
            return (
              <Link key={i} to={t.path(`/product/${WALK_SLUGS[cfg.kind]}?${q}`)} className={`piece reveal piece--${['tall', 'low', 'high'][i % 3]}`}>
                <div className="piece__frame" style={{ '--n': cfg.sections }}>
                  <ProductPreview config={cfg} className="piece__img" title={cap} realistic />
                </div>
                <p className="placard">{no} {cap}</p>
              </Link>
            );
          })}
          <div className="walk__end">
            <p>{t('walk.end')}</p>
            <Link className="btn btn--ink magnet" to={t.path(`/product/${WALK_PRODUCT}`)}>{t('walk.endCta')} <span aria-hidden="true">→</span></Link>
          </div>
        </div>
        <div className="walk__meta" aria-hidden="true"><span>{String(n).padStart(2, '0')} / {String(pieces.length).padStart(2, '0')}</span><div className="walk__bar"><i ref={barRef} /></div><span>{t('walk.eyebrow')}</span></div>
      </div>
    </section>
  );
}

/* ---------- letter + ribbon poster (split) ---------- */
function Manifesto() {
  const t = useT();
  return (
    <section className="manifesto" id="manifesto">
      <div className="manifesto__text">
        <svg className="manifesto__pen" viewBox="0 0 120 120" aria-hidden="true" data-fade>
          <path className="ribbon" pathLength="1" d="M20 96c20-30 50-18 30 4s10 14 40-30" fill="none" stroke="#641C35" strokeWidth="3" strokeLinecap="round" />
        </svg>
        <p className="eyebrow reveal">{t('man.eyebrow')}</p>
        <h2 className="h2 reveal">{t('man.title')}</h2>
        <p className="lede reveal">{t('man.text')}</p>
        <p className="manifesto__sign reveal">{t('man.sign')}</p>
        <Link className="btn btn--petal magnet reveal" to={t.path('/catalog')}>{t('man.cta')}</Link>
      </div>
      <div className="manifesto__art"><Ribbons set="art" /></div>
    </section>
  );
}

/* Eight cards mixing the lines: covers, outline frames and objects, in a fixed rhythm.
   If a line runs short, the next product from any line fills the slot. */
const FEATURED_RHYTHM = ['cover', 'outline', 'cover', 'decor', 'cover', 'outline', 'cover', 'decor'];
const featuredMix = products => {
  const queues = { cover: [], outline: [], decor: [] };
  products.forEach(p => (queues[p.category] || queues.decor).push(p));
  const out = [];
  FEATURED_RHYTHM.forEach(cat => {
    const p = queues[cat].shift() || Object.values(queues).find(q => q.length)?.shift();
    if (p) out.push(p);
  });
  return out;
};

function Featured() {
  const t = useT();
  const { products: all } = useCatalog();
  const products = featuredMix(all);
  return (
    <section className="featured sec-pad" id="featured">
      <div className="wrap">
        <ArcBadge text={t('feat.badge')} className="featured__badge" />
        <div className="sec-head sec-head--center">
          <h2 className="h2 reveal">{t('feat.title')}</h2>
        </div>
        {PREORDER.on && <div className="featured__preorder reveal"><PreorderBanner compact /></div>}
        {/* photo products (the Christmas collection) have their own page */}
        <div className="grid">{products.filter(p => p.kind !== 'item').map((p, i) => <ProductCard key={p.slug} product={p} index={i} />)}</div>
        <div className="center"><Link className="btn btn--line magnet" to={t.path('/catalog')}>{t('feat.all')} <span aria-hidden="true">→</span></Link></div>
      </div>
    </section>
  );
}

function Colors() {
  const t = useT();
  const { colors: all } = useCatalog();
  const colors = all.filter(isAvailable), soon = all.filter(c => !isAvailable(c));
  const nc = colors.length, pat = PATTERNS.length - 1;
  // one section: shape × insert × (plain: base + insert color | patterned: pattern × base × pattern color × insert color)
  const versions = COVER_SHAPES.length * SECTION_TYPES.length * (nc * nc + pat * nc * nc * nc);
  const stats = [[COVER_SHAPES.length, 'shapes'], [PATTERNS.length, 'patterns'], [versions, 'combos']];
  return (
    <section className="colors sec-pad" id="colors">
      <div className="wrap colors__in">
        <div className="colors__copy">
          <p className="eyebrow reveal">{t('colors.eyebrow')}</p>
          <h2 className="h2 reveal">{t('colors.title')}</h2>
          <p className="lede reveal">{t('colors.lede')}</p>
          <p className="small reveal">{t('colors.note')}</p>
          <ul className="colors__stats reveal" aria-label={t('stats.title')}>
            {stats.map(([v, k]) => <li key={k}><b><Count to={v} lang={t.lang} /></b><span>{t(`stats.${k}`)}</span></li>)}
          </ul>
        </div>
        <div className="colors__chart">
          <ul className="swatches">
            {colors.map((c, i) => (
              <li key={c.id} className="swatch reveal" style={{ '--c': c.hex, '--d': `${i * 40}ms`, '--r': `${(i % 3 - 1) * 6}deg` }}>
                <span className="swatch__chip" /><span>{t.pick(c.name)}</span>
              </li>
            ))}
          </ul>
          {soon.length > 0 && <>
            <p className="swatches__soon reveal">{t('p.soon')}</p>
            <ul className="swatches swatches--soon">
              {soon.map(c => (
                <li key={c.id} className="swatch swatch--soon reveal" style={{ '--c': c.hex }}>
                  <span className="swatch__chip" /><span>{t.pick(c.name)}</span>
                </li>
              ))}
            </ul>
          </>}
        </div>
      </div>
    </section>
  );
}

function How() {
  const t = useT();
  const shapes = ['blob', 'moon', 'pill', 'ring'];
  return (
    <section className="how sec-pad" id="how">
      <div className="wrap">
        <p className="eyebrow reveal">{t('how.eyebrow')}</p>
        <h2 className="h2 reveal">{t('how.title')}</h2>
        <ol className="steps">
          {[1, 2, 3, 4].map(i => (
            <li key={i} className="step reveal" style={{ '--d': `${i * 80}ms` }}>
              <span className={`step__shape step__shape--${shapes[i - 1]}`} aria-hidden="true" />
              <span className="step__no">0{i}</span><h3>{t(`how.${i}.t`)}</h3><p>{t(`how.${i}.d`)}</p>
            </li>
          ))}
        </ol>
        <p className="note reveal">{t('how.soon')}</p>
      </div>
    </section>
  );
}

function Faq() {
  const t = useT();
  return (
    <section className="faq sec-pad" id="faq">
      <div className="wrap faq__in">
        <div><p className="eyebrow reveal">{t('faq.eyebrow')}</p><h2 className="h2 reveal">{t('faq.title')}</h2></div>
        <div className="faq__list">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <details key={i} className="qa reveal">
              <summary>{t(`faq.q${i}`)}<span aria-hidden="true" /></summary>
              <p>{t(`faq.a${i}`)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function Contact() {
  const t = useT();
  const links = contactLinks();
  if (!links.length) return null; // nothing to contact yet: hide rather than show a dead button
  return (
    <section className="contact" id="contact">
      <div className="wrap">
        <div className="contact__card reveal">
          <Ribbons set="panel" className="contact__ribbon" />
          <div className="contact__in">
            <p className="eyebrow">{t('contact.eyebrow')}</p>
            <h2 className="h2">{t('contact.title')}</h2>
            <p className="lede">{t('contact.lede')}</p>
            <div className="contact__links">
              {links.map(c => <a key={c.id} className="btn btn--ink magnet" href={c.href} target={c.id === 'email' ? undefined : '_blank'} rel="noreferrer">{c.label}</a>)}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const t = useT();
  useReveal([t.lang]);
  const flights = useMemo(() => HOME_FLIGHTS, []);
  return (
    <>
      <Hero />
      <Bands />
      <XmasBanner />
      <Featured />
      <Studio />
      <Walk />
      <Manifesto />
      <Colors />
      <How />
      <Faq />
      <Contact />
      <Living flights={flights} quiet=".grid, .faq__list, .walk, .bento__studio, .manifesto" />
    </>
  );
}
