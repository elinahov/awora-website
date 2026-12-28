import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useT } from '../i18n.jsx';
import { useCart } from '../cart.jsx';
import { track } from '../lib/analytics.js';
import { useAuth } from '../lib/auth.jsx';
import { useCatalog } from '../lib/catalog.jsx';
import { designName } from '../lib/design.js';
import { formatAMD, isPlate, livePrice } from '../lib/config.js';
import { countryName, countryOptions, estimateDelivery, HOME_COUNTRY, OTHER_COUNTRY } from '../lib/delivery.js';
import { Input, Msg, Select } from '../components/Form.jsx';
import { Opts } from '../components/Options.jsx';
import ProductPreview from '../components/ProductPreview.jsx';
import { Price, PreorderBanner } from '../components/Preorder.jsx';
import { PREORDER } from '../lib/preorder.js';
import { GIFT_KEY, normGiftCode } from '../lib/gift.js';

const store = { get: () => { try { return localStorage.getItem(GIFT_KEY) || ''; } catch { return ''; } }, set: v => { try { v ? localStorage.setItem(GIFT_KEY, v) : localStorage.removeItem(GIFT_KEY); } catch { /* private mode */ } } };

const EMPTY = { name: '', phone: '', email: '', via: '', country: HOME_COUNTRY, city: '', address: '', note: '' };
// how the shop gets in touch to confirm the order (all use the phone number)
const VIA = ['whatsapp', 'telegram', 'call'];
// Default frame sizes in mm: Legrand 86 mm frames (86 × 86 for one gang; each extra gang adds the
// 71 mm centre-to-centre pitch: 157, 228, 299). Vertical covers swap width and height. Depth is left to the customer.
const LEGRAND = { size: 86, pitch: 71 };
const legrandSize = cfg => {
  const long = LEGRAND.size + LEGRAND.pitch * ((cfg?.sections || 1) - 1);
  return cfg?.orientation === 'v' ? { w: LEGRAND.size, h: long } : { w: long, h: LEGRAND.size };
};

export default function Checkout() {
  const t = useT();
  const cart = useCart();
  const auth = useAuth();
  const { products, combos, pricing } = useCatalog();
  const [f, setF] = useState(EMPTY);
  const [hp, setHp] = useState('');
  // frame sizes per cart line (switch/socket covers and outline frames only), in mm
  const [sizes, setSizes] = useState({});
  // prefilled with the standard Legrand 86 mm frame, so most people can leave them as they are
  const sizesOf = i => ({ ...legrandSize(i.config), ...sizes[i.id] });
  const sizeBind = (i, k) => ({ value: sizesOf(i)[k] ?? '', onChange: e => setSizes(s => ({ ...s, [i.id]: { ...s[i.id], [k]: e.target.value } })) });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);
  // gift card: typed code → checked with /api/gift → { code, balance } (the server redeems it with the order)
  const [giftIn, setGiftIn] = useState('');
  const [gift, setGift] = useState(null);
  const [giftErr, setGiftErr] = useState('');
  const [giftBusy, setGiftBusy] = useState(false);
  const applyGift = async (raw, quiet) => {
    const code = normGiftCode(raw);
    setGiftErr('');
    if (!code) { if (!quiet) setGiftErr(t('co.gift.bad')); return; }
    setGiftBusy(true);
    try {
      const r = await fetch('/api/gift', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'view', code }) });
      const body = await r.json().catch(() => ({}));
      if (r.status === 503) { if (!quiet) setGiftErr(t('co.gift.off')); return; }
      if (!r.ok || body.card?.state !== 'ok') { if (!quiet) setGiftErr(t('co.gift.bad')); if (quiet) store.set(''); return; }
      setGift({ code: body.card.code, balance: body.card.balance }); setGiftIn(body.card.code); store.set(body.card.code);
    } catch { if (!quiet) setGiftErr(t('co.gift.off')); } finally { setGiftBusy(false); }
  };
  const removeGift = () => { setGift(null); setGiftIn(''); setGiftErr(''); store.set(''); };
  // a code opened on the gift page is filled in and checked automatically
  useEffect(() => { const c = store.get(); if (c) { setGiftIn(c); applyGift(c, true); } }, []); // eslint-disable-line

  // prefill from the account
  useEffect(() => {
    if (!auth?.user) return;
    const p = auth.profile || {};
    setF(v => ({
      ...v, email: v.email || auth.user.email || '',
      country: v.city || v.address ? v.country : p.country || v.country, // goes with the saved city and address
      name: v.name || p.name || '', phone: v.phone || p.phone || '', city: v.city || p.city || '', address: v.address || p.address || ''
    }));
  }, [auth?.user, auth?.profile]);

  const bind = k => ({ value: f[k], onChange: e => setF(v => ({ ...v, [k]: e.target.value })) });
  // show current prices (the server recomputes them anyway)
  const lines = cart.items.map(i => ({ ...i, price: livePrice(i.config, pricing, products), product: products.find(p => p.slug === i.slug) }));
  const total = lines.reduce((n, l) => n + l.price * l.qty, 0);
  // reported once per visit to checkout, for the visit → order funnel in admin → Analytics
  useEffect(() => { if (lines.length) track('begin_checkout', { currency: 'AMD', value: total, items: lines.map(l => ({ item_id: l.slug, quantity: l.qty, price: l.price })) }); }, []); // eslint-disable-line
  const giftOff = gift ? Math.min(gift.balance, total) : 0;
  const due = total - giftOff;
  const plates = lines.filter(l => isPlate(l.config.kind));
  // pre-order wording while PREORDER.on
  const co = k => t(PREORDER.on ? `co.pre.${k}` : `co.${k}`);

  // delivery estimate (HayPost tariffs); in Armenia it depends on the city, so it waits for one
  const needCity = f.country === HOME_COUNTRY && !f.city.trim();
  const ship = needCity || !lines.length ? null : estimateDelivery({ country: f.country, city: f.city, lines, products, settings: pricing.delivery });
  const shipTo = f.country === HOME_COUNTRY && f.city.trim() ? f.city.trim() : countryName(f.country, t.lang);
  const shipDays = ship && t('co.ship.days', { a: ship.days[0], b: ship.days[1] });
  const about = n => `≈ ${formatAMD(n, t.lang)}`;
  const askRef = useRef(null);

  // "Place order" shows the delivery estimate first; the order goes out when the customer confirms it
  const ask = e => {
    e.preventDefault();
    if (!VIA.includes(f.via)) { setErr(t('co.viaErr')); document.getElementById('co-via')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    setErr('');
    askRef.current?.showModal();
  };
  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (auth?.session?.access_token) headers.Authorization = `Bearer ${auth.session.access_token}`;
      const r = await fetch('/api/order', {
        method: 'POST', headers,
        body: JSON.stringify({ customer: f, lang: t.lang, website: hp, giftCode: gift?.code, items: cart.items.map(i => ({ slug: i.slug, config: i.config, qty: i.qty, sizes: isPlate(i.config.kind) ? sizesOf(i) : undefined })) })
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(r.status === 503 ? t('co.unavailable') : body.error || t('auth.err.generic'));
      // Order placed (no online payment): reported to Google Analytics as a purchase.
      track('purchase', { transaction_id: String(body.number), currency: 'AMD', value: body.total ?? total,
        items: lines.map(l => ({ item_id: l.slug, item_name: l.product?.name?.en || l.slug, item_variant: l.code, price: l.price, quantity: l.qty })) });
      if (gift && gift.balance - (body.giftAmount || 0) <= 0) store.set(''); // keep a code that still has money on it
      setDone(body.number);
      cart.clear();
      scrollTo(0, 0);
    } catch (e2) {
      setErr(e2.message === 'Failed to fetch' ? t('auth.err.generic') : e2.message);
      askRef.current?.close(); // the message shows in the form
    } finally { setBusy(false); }
  };

  if (done !== null) return (
    <section className="page-pad">
      <div className="wrap narrow thanks">
        <h1 className="h1">{t(PREORDER.on ? 'co.pre.thanks' : 'co.thanks', { n: done })}</h1>
        <p className="lede">{co('thanksText')}</p>
        <div className="acc__actions">
          {auth?.user && <Link className="btn btn--ink" to={t.path('/account')}>{t('co.track')}</Link>}
          <Link className="btn btn--line" to={t.path('/catalog')}>{t('co.more')}</Link>
        </div>
      </div>
    </section>
  );

  return (
    <section className="page-pad checkout">
      <div className="wrap">
        <PreorderBanner className="checkout__banner" />
        <h1 className="h1">{co('title')}</h1>
        <p className="lede">{co('lede')}</p>
        {cart.items.length === 0
          ? <div className="checkout__empty"><p>{t('cart.empty')}</p><Link className="btn btn--ink" to={t.path('/catalog')}>{t('nav.catalog')}</Link></div>
          : <div className="checkout__grid">
            <form className="form" onSubmit={ask}>
              {auth?.available && !auth.user && <p className="small">{t('co.signin')} <Link to={t.path('/account')}>{t('co.signinLink')}</Link></p>}
              <fieldset><legend className="h3">{t('co.contact')}</legend>
                <div className="form__grid">
                  <Input label={t('f.name')} required autoComplete="name" maxLength={120} {...bind('name')} />
                  <Input label={t('f.phone')} required type="tel" autoComplete="tel" maxLength={40} placeholder="+374" {...bind('phone')} />
                  <Input className="span2" label={t('f.email')} required type="email" autoComplete="email" maxLength={160} {...bind('email')} />
                  <div className="inp span2 via" id="co-via">
                    <span className="inp__label">{t('co.via')}</span>
                    <Opts value={f.via} label={t('co.via')} onChange={v => { setF(x => ({ ...x, via: v })); setErr(''); }}
                      options={VIA.map(id => ({ id, label: t(`co.via.${id}`) }))} />
                    <span className="inp__hint">{t('co.viaHint')}</span>
                  </div>
                </div>
              </fieldset>
              {plates.length > 0 && <fieldset className="sizes" aria-labelledby="co-sizes">
                <div className="sizes__head">
                  <h2 className="h3" id="co-sizes">{t('co.sizes')}</h2>
                  <Link className="linkish" to={t.path('/guide')} target="_blank" rel="noopener">{t('co.howMeasure')} ↗</Link>
                </div>
                <p className="small">{t('co.sizesLede')}</p>
                {plates.map(l => (
                  <div className="sizes__item" key={l.id}>
                    {plates.length > 1 && <div className="sizes__name">
                      <div className="line__img"><ProductPreview config={l.config} /></div>
                      <div><b>{l.product ? designName(l.config, l.product, combos, t) : l.slug}</b><code>{l.code}</code></div>
                    </div>}
                    <div className="sizes__grid">
                      <Input label={t('f.w')} required type="number" inputMode="decimal" min={20} max={400} step="any" {...sizeBind(l, 'w')} />
                      <Input label={t('f.h')} required type="number" inputMode="decimal" min={20} max={400} step="any" {...sizeBind(l, 'h')} />
                      <Input label={t('f.d')} hint={t('f.optional')} type="number" inputMode="decimal" min={0} max={100} step="any" {...sizeBind(l, 'd')} />
                    </div>
                  </div>
                ))}
              </fieldset>}
              <fieldset><legend className="h3">{t('co.delivery')}</legend>
                <div className="form__grid">
                  <Select className="span2" label={t('f.country')} autoComplete="country" options={countryOptions(t.lang)}
                    hint={f.country === OTHER_COUNTRY && t('co.ship.other')} {...bind('country')} />
                  <Input label={t('f.city')} required autoComplete="address-level2" maxLength={80} {...bind('city')} />
                  <Input label={t('f.address')} required autoComplete="street-address" maxLength={300} {...bind('address')} />
                  <Input className="span2" label={t('f.note')} textarea rows={3} maxLength={1000} {...bind('note')} />
                </div>
                <div className="ship" aria-live="polite">
                  {ship ? <>
                    <p><b>{t('co.ship.to', { c: shipTo })}</b></p>
                    <p className="ship__nums"><b>{about(ship.cost)}</b><span>{shipDays}</span></p>
                    <p className="small">{t('co.ship.note')}{f.country !== HOME_COUNTRY && ` ${t('co.ship.customs')}`}</p>
                  </> : <p>{t(needCity ? 'co.ship.needCity' : 'co.ship.none')}</p>}
                </div>
              </fieldset>
              <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={hp} onChange={e => setHp(e.target.value)} />
              <Msg kind="error">{err}</Msg>
              <button className="btn btn--ink" disabled={busy}>{co('place')}</button>
            </form>

            <aside className="card-box summary">
              <h2 className="h3">{t('co.summary')}</h2>
              <ul className="summary__list">
                {lines.map(l => (
                  <li key={l.id}>
                    <div className="line__img"><ProductPreview config={l.config} /></div>
                    <div><b>{l.product ? designName(l.config, l.product, combos, t) : l.slug}</b><code>{l.code}</code><span className="small">× {l.qty}</span></div>
                    <Price value={l.price} qty={l.qty} />
                  </li>
                ))}
              </ul>
              <div className="drawer__total"><span>{t('cart.total')}</span><Price value={total} /></div>
              {gift ? (
                <div className="cogift cogift--on">
                  <div className="cogift__line">
                    <span>{t('co.gift.line', { code: gift.code })} <button type="button" className="linkish" onClick={removeGift}>{t('co.gift.remove')}</button></span>
                    <b>−{formatAMD(giftOff, t.lang)}</b>
                  </div>
                  {gift.balance > giftOff && <p className="small">{t('co.gift.left', { b: formatAMD(gift.balance - giftOff, t.lang) })}</p>}
                  <div className="drawer__total cogift__due"><span>{t('co.gift.due')}</span><b>{formatAMD(due, t.lang)}</b></div>
                </div>
              ) : (
                <form className="cogift" onSubmit={e => { e.preventDefault(); applyGift(giftIn); }}>
                  <label className="inp__label" htmlFor="co-gift">{t('co.gift')}</label>
                  <div className="cogift__row">
                    <input id="co-gift" value={giftIn} onChange={e => setGiftIn(e.target.value)} placeholder="AW-XXXX-XXXX" autoComplete="off" autoCapitalize="characters" spellCheck="false" maxLength={20} />
                    <button className="btn btn--line" disabled={giftBusy || !giftIn.trim()}>{giftBusy ? '…' : t('co.gift.apply')}</button>
                  </div>
                  <Msg kind="error">{giftErr}</Msg>
                </form>
              )}
              {ship && <div className="summary__ship">
                <div><span>{t('co.ship.line')}</span><span>{about(ship.cost)}</span></div>
                <div><b>{t('co.ship.total')}</b><b>{about(due + ship.cost)}</b></div>
              </div>}
            </aside>
          </div>}
        <dialog className="shipask" ref={askRef} aria-labelledby="shipask-t" onCancel={e => { if (busy) e.preventDefault(); }}>
          <h2 className="h3" id="shipask-t">{t('co.ship.to', { c: shipTo })}</h2>
          {ship ? <>
            <dl>
              <div><dt>{t('co.ship.cost')}</dt><dd>{about(ship.cost)}</dd></div>
              <div><dt>{t('co.ship.time')}</dt><dd>{shipDays}</dd></div>
              <div><dt>{t(gift ? 'co.ship.orderGift' : 'co.ship.order')}</dt><dd>{formatAMD(due, t.lang)}</dd></div>
              <div className="shipask__sum"><dt>{t('co.ship.total')}</dt><dd>{about(due + ship.cost)}</dd></div>
            </dl>
            <p>{t('co.ship.note')}{f.country !== HOME_COUNTRY && ` ${t('co.ship.customs')}`}</p>
          </> : <p>{t('co.ship.none')}</p>}
          <p>{t('co.ship.contact')}</p>
          <div className="acc__actions">
            <button type="button" className="btn btn--ink" disabled={busy} onClick={submit}>{t(busy ? 'co.sending' : 'co.ship.confirm')}</button>
            <button type="button" className="btn btn--line" disabled={busy} onClick={() => askRef.current?.close()}>{t('co.ship.back')}</button>
          </div>
        </dialog>
      </div>
    </section>
  );
}
