import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useT } from '../i18n.jsx';
import { useCart } from '../cart.jsx';
import { track } from '../lib/analytics.js';
import { useAuth } from '../lib/auth.jsx';
import { useCatalog } from '../lib/catalog.jsx';
import { designName } from '../lib/design.js';
import { formatAMD, isPlate, priceOf } from '../lib/config.js';
import { Input, Msg } from '../components/Form.jsx';
import { Opts } from '../components/Options.jsx';
import ProductPreview from '../components/ProductPreview.jsx';
import { Price, PreorderBanner } from '../components/Preorder.jsx';
import { PREORDER } from '../lib/preorder.js';

const EMPTY = { name: '', phone: '', email: '', via: '', city: '', address: '', note: '' };
// how the shop gets in touch to confirm the order (all use the phone number)
const VIA = ['whatsapp', 'telegram', 'call'];

export default function Checkout() {
  const t = useT();
  const cart = useCart();
  const auth = useAuth();
  const { products, combos, pricing } = useCatalog();
  const [f, setF] = useState(EMPTY);
  const [hp, setHp] = useState('');
  // frame sizes per cart line (switch/socket covers and outline frames only), in mm
  const [sizes, setSizes] = useState({});
  const sizeBind = (id, k) => ({ value: sizes[id]?.[k] ?? '', onChange: e => setSizes(s => ({ ...s, [id]: { ...s[id], [k]: e.target.value } })) });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);

  // prefill from the account
  useEffect(() => {
    if (!auth?.user) return;
    const p = auth.profile || {};
    setF(v => ({
      ...v, email: v.email || auth.user.email || '',
      name: v.name || p.name || '', phone: v.phone || p.phone || '', city: v.city || p.city || '', address: v.address || p.address || ''
    }));
  }, [auth?.user, auth?.profile]);

  const bind = k => ({ value: f[k], onChange: e => setF(v => ({ ...v, [k]: e.target.value })) });
  // show current prices (the server recomputes them anyway)
  const lines = cart.items.map(i => ({ ...i, price: priceOf(i.config, pricing), product: products.find(p => p.slug === i.slug) }));
  const total = lines.reduce((n, l) => n + l.price * l.qty, 0);
  const plates = lines.filter(l => isPlate(l.config.kind));
  // pre-order wording while PREORDER.on
  const co = k => t(PREORDER.on ? `co.pre.${k}` : `co.${k}`);

  const submit = async e => {
    e.preventDefault();
    if (!VIA.includes(f.via)) { setErr(t('co.viaErr')); document.getElementById('co-via')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    setBusy(true); setErr('');
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (auth?.session?.access_token) headers.Authorization = `Bearer ${auth.session.access_token}`;
      const r = await fetch('/api/order', {
        method: 'POST', headers,
        body: JSON.stringify({ customer: f, lang: t.lang, website: hp, items: cart.items.map(i => ({ slug: i.slug, config: i.config, qty: i.qty, sizes: isPlate(i.config.kind) ? sizes[i.id] : undefined })) })
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(r.status === 503 ? t('co.unavailable') : body.error || t('auth.err.generic'));
      // Order placed (no online payment): reported to Google Analytics as a purchase.
      track('purchase', { transaction_id: String(body.number), currency: 'AMD', value: body.total ?? total,
        items: lines.map(l => ({ item_id: l.slug, item_name: l.product?.name?.en || l.slug, item_variant: l.code, price: l.price, quantity: l.qty })) });
      setDone(body.number);
      cart.clear();
      scrollTo(0, 0);
    } catch (e2) {
      setErr(e2.message === 'Failed to fetch' ? t('auth.err.generic') : e2.message);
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
            <form className="form" onSubmit={submit}>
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
                      <Input label={t('f.w')} required type="number" inputMode="decimal" min={20} max={400} step="any" {...sizeBind(l.id, 'w')} />
                      <Input label={t('f.h')} required type="number" inputMode="decimal" min={20} max={400} step="any" {...sizeBind(l.id, 'h')} />
                      <Input label={t('f.d')} hint={t('f.optional')} type="number" inputMode="decimal" min={0} max={100} step="any" {...sizeBind(l.id, 'd')} />
                    </div>
                  </div>
                ))}
              </fieldset>}
              <fieldset><legend className="h3">{t('co.delivery')}</legend>
                <div className="form__grid">
                  <Input label={t('f.city')} required autoComplete="address-level2" maxLength={80} {...bind('city')} />
                  <Input label={t('f.address')} required autoComplete="street-address" maxLength={300} {...bind('address')} />
                  <Input className="span2" label={t('f.note')} textarea rows={3} maxLength={1000} {...bind('note')} />
                </div>
              </fieldset>
              <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={hp} onChange={e => setHp(e.target.value)} />
              <Msg kind="error">{err}</Msg>
              <button className="btn btn--ink" disabled={busy}>{busy ? t('co.sending') : `${co('place')} · ${formatAMD(total, t.lang)}`}</button>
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
            </aside>
          </div>}
      </div>
    </section>
  );
}
