import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAuth } from '../../lib/auth.jsx';
import { formatAMD } from '../../lib/config.js';
import { Msg } from '../../components/Form.jsx';
import { STATUSES, STATUS_LABEL } from './Orders.jsx';

// /:lang/admin/analytics — shop numbers from Supabase (accounts, orders, products) and
// website traffic from Google Analytics 4, both through /api/stats (admins only).

// Dates are Yerevan days (UTC+4), the same as the server and the shop's GA property.
const DAY = 864e5;
const ymd = t => new Date(t + 4 * 3600e3).toISOString().slice(0, 10);
const todayYmd = () => ymd(Date.now());
const addDays = (d, n) => ymd(Date.parse(`${d}T00:00:00Z`) - 4 * 3600e3 + n * DAY);
const PRESETS = [
  ['today', 'Today', t => [t, t]],
  ['7', 'Last 7 days', t => [addDays(t, -6), t]],
  ['28', 'Last 28 days', t => [addDays(t, -27), t]],
  ['90', 'Last 90 days', t => [addDays(t, -89), t]],
  ['month', 'This month', t => [`${t.slice(0, 8)}01`, t]],
  ['lastmonth', 'Last month', t => { const end = addDays(`${t.slice(0, 8)}01`, -1); return [`${end.slice(0, 8)}01`, end]; }],
  ['year', 'This year', t => [`${t.slice(0, 4)}-01-01`, t]]
];
const longDate = d => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const spanLabel = (a, b) => a === b ? longDate(a) : `${longDate(a)} – ${longDate(b)}`;

const num = v => (v ?? 0).toLocaleString('en-US');
const amd = v => formatAMD(v ?? 0, 'en');
const pct = v => `${Math.round((v ?? 0) * 100)}%`;
const dur = s => { s = Math.round(s || 0); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`; };
const shortDate = d => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

const EVENT_LABEL = {
  page_view: 'Viewed a page', configurator_option: 'Changed a design option', add_to_cart: 'Added to cart', purchase: 'Placed an order',
  session_start: 'Started a visit', first_visit: 'First visit', user_engagement: 'Engaged with a page', scroll: 'Scrolled to 90%',
  click: 'Clicked an outbound link', configurator_tab: 'Switched configurator tab', configurator_reset: 'Reset a design',
  copy_design_code: 'Copied a design code', gift_open: 'Opened a gift card', gift_panel: 'Opened a gift card panel',
  begin_checkout: 'Opened checkout', sign_up: 'Created an account', login: 'Signed in', form_start: 'Started a form', form_submit: 'Submitted a form',
  view_search_results: 'Searched', file_download: 'Downloaded a file'
};

function useStats(action, from, to) {
  const auth = useAuth();
  const [state, setState] = useState({ data: null, err: '', loading: true });
  useEffect(() => {
    let off = false;
    setState(s => ({ ...s, loading: true, err: '' }));
    fetch('/api/stats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.session?.access_token}` },
      body: JSON.stringify({ action, from, to })
    })
      .then(async r => { const b = await r.json().catch(() => ({})); if (!r.ok) throw new Error(b.error || `Error ${r.status}`); return b; })
      .then(data => !off && setState({ data, err: '', loading: false }))
      .catch(e => !off && setState(s => ({ ...s, err: e.message, loading: false })));
    return () => { off = true; };
  }, [action, from, to, auth.session?.access_token]);
  return state;
}

export default function Analytics() {
  const today = todayYmd();
  const [preset, setPreset] = useState('28');
  const [[from, to], setRange] = useState(() => PRESETS.find(p => p[0] === '28')[2](today));
  const site = useStats('site', from, to);
  const ga = useStats('ga', from, to);
  const pick = id => { setPreset(id); setRange(PRESETS.find(p => p[0] === id)[2](today)); };
  // custom dates: keep from ≤ to by moving the other end
  const setFrom = v => { if (!v) return; if (v > today) v = today; setPreset('custom'); setRange([v, v > to ? v : to]); };
  const setTo = v => { if (!v) return; if (v > today) v = today; setPreset('custom'); setRange([v < from ? v : from, v]); };
  const shown = [site.data?.range, ga.data?.range].find(r => r?.from === from && r?.to === to); // the loaded period, for its comparison dates
  const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;

  return (
    <div className="dash">
      <div className="dash__filters">
        <div className="chips" role="group" aria-label="Date range">
          {PRESETS.map(([id, label]) => <button key={id} className={`chip${preset === id ? ' on' : ''}`} onClick={() => pick(id)}>{label}</button>)}
        </div>
        <div className="dash__dates">
          <label>From <input type="date" value={from} max={today} onChange={e => setFrom(e.target.value)} /></label>
          <label>To <input type="date" value={to} min={from} max={today} onChange={e => setTo(e.target.value)} /></label>
        </div>
        <p className="small dash__span">
          <b>{spanLabel(from, to)}</b> · {days} {days === 1 ? 'day' : 'days'}
          {shown && <> · compared with {spanLabel(shown.prevFrom, shown.prevTo)}</>}
        </p>
      </div>

      <Traffic state={ga} live={to === today} />
      <Shop state={site} />
    </div>
  );
}

/* ── Google Analytics ─────────────────────────────────────────────────── */

const TRAFFIC_METRICS = [['activeUsers', 'Visitors'], ['sessions', 'Visits'], ['screenPageViews', 'Page views'], ['addToCarts', 'Added to cart']];

function Traffic({ state, live }) {
  const { data: g, err, loading } = state;
  const [metric, setMetric] = useState('activeUsers');

  return (
    <section className={`dash__sec${loading && g ? ' is-loading' : ''}`}>
      <div className="dash__head">
        <h2 className="h3">Website visitors <span className="small">Google Analytics</span></h2>
        {live && g?.realtime != null && <span className="dash__live"><i aria-hidden="true" />{num(g.realtime)} on the site now</span>}
      </div>
      <Msg kind="error">{err}</Msg>
      {!g ? (loading && <p className="small">Loading…</p>) : !g.configured ? <GaSetup /> : (
        <>
          <div className="dash__tiles">
            <Tile label="Visitors" value={g.totals.activeUsers} prev={g.totalsPrev.activeUsers} />
            <Tile label="New visitors" value={g.totals.newUsers} prev={g.totalsPrev.newUsers} />
            <Tile label="Visits" value={g.totals.sessions} prev={g.totalsPrev.sessions} />
            <Tile label="Page views" value={g.totals.screenPageViews} prev={g.totalsPrev.screenPageViews} />
            <Tile label="Engaged visits" value={g.totals.engagementRate} prev={g.totalsPrev.engagementRate} fmt={pct} />
            <Tile label="Avg visit length" value={g.totals.averageSessionDuration} prev={g.totalsPrev.averageSessionDuration} fmt={dur} />
            <Tile label="Added to cart" value={g.totals.addToCarts} prev={g.totalsPrev.addToCarts} />
            <Tile label="Orders (tracked)" value={g.totals.ecommercePurchases} prev={g.totalsPrev.ecommercePurchases} />
          </div>

          <div className="dash__card">
            <div className="dash__cardhead">
              <h3>Per day</h3>
              <div className="chips" role="group" aria-label="Metric">
                {TRAFFIC_METRICS.map(([k, l]) => <button key={k} className={`chip${metric === k ? ' on' : ''}`} onClick={() => setMetric(k)}>{l}</button>)}
              </div>
            </div>
            <LineChart data={g.daily.map(d => ({ date: d.date, value: d[metric] }))} name={TRAFFIC_METRICS.find(m => m[0] === metric)[1]}
              showTotal={metric !== 'activeUsers' /* daily visitors overlap, so their sum isn't the visitor count */} />
          </div>

          <div className="dash__grid">
            <Card title="From visit to order" note="People who did each step in this period.">
              <Funnel steps={g.funnel} />
            </Card>
            <Card title="Products added to cart" note="Pieces added and bought, per product.">
              <BarList rows={g.items.map(r => ({ label: r.itemName, value: r.itemsAddedToCart, extra: `${num(r.itemsPurchased)} bought` }))} empty="No add-to-cart events yet." />
            </Card>
            <Card title="Most viewed pages">
              <BarList rows={g.pages.map(r => ({ label: r.pagePath, value: r.screenPageViews, extra: `${num(r.activeUsers)} visitors` }))} />
            </Card>
            <Card title="How people find the site" note="Visits by channel.">
              <BarList rows={g.channels.map(r => ({ label: r.sessionDefaultChannelGroup, value: r.sessions }))} />
            </Card>
            <Card title="Top sources" note="Visits by website or app they came from.">
              <BarList rows={g.sources.map(r => ({ label: r.sessionSource, value: r.sessions }))} />
            </Card>
            <Card title="Devices" note="Visitors by device.">
              <BarList rows={g.devices.map(r => ({ label: cap(r.deviceCategory), value: r.activeUsers }))} share />
            </Card>
            <Card title="Countries">
              <BarList rows={g.countries.map(r => ({ label: r.country, value: r.activeUsers }))} />
            </Card>
            <Card title="Cities">
              <BarList rows={g.cities.map(r => ({ label: r.city, value: r.activeUsers }))} />
            </Card>
          </div>

          <Card title="Everything people did" note="All tracked actions in this period. GA can take up to a day to count the newest ones.">
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>Action</th><th>Event</th><th className="num">Times</th><th className="num">People</th></tr></thead>
                <tbody>
                  {g.events.map(e => (
                    <tr key={e.eventName}><td>{EVENT_LABEL[e.eventName] || cap(e.eventName.replace(/_/g, ' '))}</td><td><code>{e.eventName}</code></td>
                      <td className="num">{num(e.eventCount)}</td><td className="num">{num(e.totalUsers)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </section>
  );
}

function GaSetup() {
  return (
    <div className="dash__card dash__setup">
      <h3>Connect Google Analytics</h3>
      <p className="small">The site already sends visits to GA4 (G-5XRT2R2Z4P). To show those reports here, give the server read access:</p>
      <ol>
        <li>In Google Cloud Console, create a project (or pick one), enable the <b>Google Analytics Data API</b>, then create a <b>service account</b> and add a JSON key.</li>
        <li>In Google Analytics → Admin → Property access management, add the service account's email as a <b>Viewer</b>.</li>
        <li>In Admin → Property details, copy the numeric <b>Property ID</b>.</li>
        <li>In Cloudflare (Worker → Settings → Variables and Secrets) add <code>GA4_PROPERTY_ID</code>, <code>GA_CLIENT_EMAIL</code> (client_email from the key) and the secret <code>GA_PRIVATE_KEY</code> (private_key from the key, as is). Then redeploy.</li>
      </ol>
    </div>
  );
}

/* ── Supabase: accounts and orders ────────────────────────────────────── */

function Shop({ state }) {
  const { data: s, err, loading } = state;
  const [metric, setMetric] = useState('orders');
  const series = s && { orders: s.orders.daily, revenue: s.orders.revenueDaily, signups: s.users.daily }[metric];

  return (
    <section className={`dash__sec${loading && s ? ' is-loading' : ''}`}>
      <div className="dash__head"><h2 className="h3">Accounts and orders <span className="small">from the shop's database</span></h2></div>
      <Msg kind="error">{err}</Msg>
      {!s ? (loading && <p className="small">Loading…</p>) : (
        <>
          <div className="dash__tiles">
            <Tile label="Registered accounts" value={s.users.total} sub={`${num(s.users.confirmed)} confirmed email`} />
            <Tile label="New accounts" value={s.users.newInRange} prev={s.users.newPrev} />
            <Tile label="Signed in" value={s.users.activeInRange} sub="accounts, last sign-in in this period" />
            <Tile label="Accounts that ordered" value={s.users.withOrders} sub="orders placed while signed in, all time" />
            <Tile label="Orders" value={s.orders.live} prev={s.orders.livePrev} sub={s.orders.count > s.orders.live ? `+${s.orders.count - s.orders.live} cancelled` : null} />
            <Tile label="Revenue" value={s.orders.revenue} prev={s.orders.revenuePrev} fmt={amd} sub="after gift cards, without cancelled" />
            <Tile label="Average order" value={s.orders.avg} fmt={amd} />
            <Tile label="Pieces ordered" value={s.orders.pieces} />
          </div>

          <div className="dash__card">
            <div className="dash__cardhead">
              <h3>Per day</h3>
              <div className="chips" role="group" aria-label="Metric">
                {[['orders', 'Orders'], ['revenue', 'Revenue'], ['signups', 'New accounts']].map(([k, l]) =>
                  <button key={k} className={`chip${metric === k ? ' on' : ''}`} onClick={() => setMetric(k)}>{l}</button>)}
              </div>
            </div>
            <LineChart data={series} fmt={metric === 'revenue' ? amd : num} name={{ orders: 'Orders', revenue: 'Revenue', signups: 'New accounts' }[metric]} />
          </div>

          <div className="dash__grid">
            <Card title="Best sellers" note="Pieces ordered, per product.">
              <BarList rows={s.products.map(p => ({ label: p.name, value: p.qty, extra: amd(p.revenue) }))} empty="No orders in this period." />
            </Card>
            <Card title="Order status" note="Orders placed in this period, by where they are now.">
              <BarList rows={STATUSES.map(k => ({ label: STATUS_LABEL[k], value: s.orders.statuses[k] || 0 }))} keepZero />
            </Card>
            <Card title="Cities">
              <BarList rows={s.orders.cities.map(c => ({ label: c.label, value: c.value }))} empty="No orders in this period." />
            </Card>
            <Card title="Who orders">
              <BarList keepZero share rows={[
                { label: 'Signed in', value: s.orders.fromAccounts },
                { label: 'Guest checkout', value: s.orders.live - s.orders.fromAccounts }
              ]} />
              <BarList keepZero share rows={[
                { label: 'Armenian site', value: s.orders.byLang.hy },
                { label: 'English site', value: s.orders.byLang.en }
              ]} />
              {s.orders.giftUsed > 0 && <p className="small">Paid with gift cards: {amd(s.orders.giftUsed)}</p>}
            </Card>
          </div>
        </>
      )}
    </section>
  );
}

/* ── pieces ───────────────────────────────────────────────────────────── */

const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

function Card({ title, note, children }) {
  return (
    <div className="dash__card">
      <h3>{title}</h3>
      {note && <p className="small dash__note">{note}</p>}
      {children}
    </div>
  );
}

function Tile({ label, value, prev, fmt = num, sub }) {
  let delta = null;
  if (prev != null && value != null) {
    if (prev === 0) delta = value > 0 ? { dir: 'up', text: 'new' } : null;
    else {
      const d = (value - prev) / prev;
      delta = Math.abs(d) < 0.005 ? { dir: 'flat', text: 'no change' } : { dir: d > 0 ? 'up' : 'down', text: `${d > 0 ? '▲' : '▼'} ${Math.abs(Math.round(d * 100))}%` };
    }
  }
  return (
    <div className="dash__tile">
      <span className="dash__label">{label}</span>
      <b className="dash__value">{value == null ? '—' : fmt(value)}</b>
      {delta && <span className={`dash__delta is-${delta.dir}`} title={`Before: ${fmt(prev)}`}>{delta.text} <span>vs {fmt(prev)}</span></span>}
      {sub && <span className="dash__sub">{sub}</span>}
    </div>
  );
}

function BarList({ rows, empty = 'No data yet.', keepZero, share }) {
  const list = keepZero ? rows : rows.filter(r => r.value > 0);
  if (!list.length) return <p className="small">{empty}</p>;
  const max = Math.max(...list.map(r => r.value), 1);
  const total = list.reduce((s, r) => s + r.value, 0) || 1;
  return (
    <ul className="bars">
      {list.map((r, i) => (
        <li key={`${r.label}-${i}`} title={`${r.label}: ${num(r.value)}${r.extra ? ` · ${r.extra}` : ''}`}>
          <span className="bars__label">{r.label || '(not set)'}</span>
          <span className="bars__val">{num(r.value)}{share && <span className="small"> · {Math.round(r.value / total * 100)}%</span>}{r.extra && <span className="small"> · {r.extra}</span>}</span>
          <span className="bars__track"><span className="bars__fill" style={{ width: `${Math.max(r.value / max * 100, r.value ? 1.5 : 0)}%` }} /></span>
        </li>
      ))}
    </ul>
  );
}

function Funnel({ steps }) {
  const first = steps[0]?.users || 0;
  if (!first) return <p className="small">No visits tracked in this period.</p>;
  return (
    <ol className="bars funnel">
      {steps.map((s, i) => {
        const prev = i ? steps[i - 1].users : null;
        return (
          <li key={s.step} title={`${EVENT_LABEL[s.step]}: ${num(s.users)} people`}>
            <span className="bars__label">{i + 1}. {EVENT_LABEL[s.step]}</span>
            <span className="bars__val">{num(s.users)} <span className="small">· {i === 0 ? '100%' : `${Math.round(s.users / first * 100)}% of all${i > 1 && prev ? `, ${Math.round(s.users / prev * 100)}% of step ${i}` : ''}`}</span></span>
            <span className="bars__track"><span className="bars__fill" style={{ width: `${Math.max(s.users / first * 100, s.users ? 1.5 : 0)}%` }} /></span>
          </li>
        );
      })}
    </ol>
  );
}

// One series per day: area + 2px line, crosshair tooltip that snaps to the nearest day.
function LineChart({ data, fmt = num, name, showTotal = true }) {
  const box = useRef(null);
  const [w, setW] = useState(720);
  const [hover, setHover] = useState(null);
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  if (!data?.length) return <p className="small">No data yet.</p>;

  const h = 220, pad = { l: 8, r: 8, t: 14, b: 26 };
  const max = niceMax(Math.max(...data.map(d => d.value)));
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const x = i => pad.l + (data.length === 1 ? iw / 2 : i / (data.length - 1) * iw);
  const y = v => pad.t + ih - (v / max) * ih;
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join('');
  const area = `${line}L${x(data.length - 1).toFixed(1)},${pad.t + ih}L${x(0).toFixed(1)},${pad.t + ih}Z`;
  const ticks = max <= 2 ? [0, max] : [0, max / 2, max];
  const xLabels = [...new Set([0, Math.floor((data.length - 1) / 2), data.length - 1])];
  const total = data.reduce((s, d) => s + d.value, 0);

  const onMove = e => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width * w;
    setHover(Math.max(0, Math.min(data.length - 1, Math.round((px - pad.l) / iw * (data.length - 1)))));
  };
  const onKey = e => {
    if (e.key === 'ArrowRight') setHover(i => Math.min(data.length - 1, (i ?? -1) + 1));
    if (e.key === 'ArrowLeft') setHover(i => Math.max(0, (i ?? data.length) - 1));
  };
  const hd = hover != null ? data[hover] : null;

  return (
    <div className="linechart" ref={box}>
      {showTotal && <div className="linechart__total"><b>{fmt(total)}</b> <span className="small">{name} in total</span></div>}
      <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={`${name} per day`}
        tabIndex={0} onPointerMove={onMove} onPointerLeave={() => setHover(null)} onKeyDown={onKey} onBlur={() => setHover(null)}>
        {ticks.map(t => (
          <g key={t}>
            <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} className="linechart__grid" />
            {t > 0 && <text x={pad.l} y={y(t) - 4} className="linechart__axis">{fmt(t)}</text>}
          </g>
        ))}
        {xLabels.map(i => <text key={i} x={x(i)} y={h - 6} className="linechart__axis" textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}>{shortDate(data[i].date)}</text>)}
        <path d={area} className="linechart__area" />
        <path d={line} className="linechart__line" />
        {hd && <>
          <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} className="linechart__cross" />
          <circle cx={x(hover)} cy={y(hd.value)} r="5" className="linechart__dot" />
        </>}
      </svg>
      {hd && (
        <div className="linechart__tip" style={{ left: `${Math.min(Math.max(x(hover) / w * 100, 8), 92)}%` }}>
          <b>{fmt(hd.value)}</b><span>{name} · {shortDate(hd.date)}</span>
        </div>
      )}
    </div>
  );
}

function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}
