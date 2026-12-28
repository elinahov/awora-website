import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/auth.jsx';
import { useCatalog } from '../../lib/catalog.jsx';
import { formatAMD } from '../../lib/config.js';
import { countryName } from '../../lib/delivery.js';
import { Msg } from '../../components/Form.jsx';
import { STATUS_LABEL, fmtDate } from './Orders.jsx';

// /:lang/admin/users — every account with its orders, visits and cart, from /api/stats ('users').
// Visits and carts are recorded only for signed-in customers (src/lib/activity.js).

const DAY = 864e5;
const amd = v => formatAMD(v ?? 0, 'en');
const num = v => (v ?? 0).toLocaleString('en-US');
const day = d => d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
function ago(d) {
  if (!d) return '—';
  const s = Math.max(0, (Date.now() - Date.parse(d)) / 1000);
  if (s < 90) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.round(s / 86400)} d ago`;
  return day(d);
}
const seen = u => u.activity?.lastSeenAt || u.lastSignInAt;

const FILTERS = [
  ['all', 'All', () => true],
  ['buyers', 'Buyers', u => u.orders > 0],
  ['repeat', 'Repeat buyers', u => u.orders > 1],
  ['none', 'No orders yet', u => !u.orders],
  ['cart', 'Cart waiting', u => u.cartWaiting],
  ['active', 'Active this week', u => seen(u) && Date.now() - Date.parse(seen(u)) < 7 * DAY],
  ['unconfirmed', 'Email not confirmed', u => !u.confirmed]
];
const SORTS = [
  ['seen', 'Last seen', u => Date.parse(seen(u) || 0)],
  ['joined', 'Newest', u => Date.parse(u.createdAt)],
  ['spent', 'Most spent', u => u.spent],
  ['orders', 'Most orders', u => u.orders],
  ['visits', 'Most visits', u => u.activity?.visits || 0],
  ['cart', 'Biggest cart', u => u.activity?.cartValue || 0]
];

function useUsers() {
  const auth = useAuth();
  const [state, setState] = useState({ data: null, err: '' });
  useEffect(() => {
    let off = false;
    fetch('/api/stats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.session?.access_token}` },
      body: JSON.stringify({ action: 'users' })
    })
      .then(async r => { const b = await r.json().catch(() => ({})); if (!r.ok) throw new Error(b.error || `Error ${r.status}`); return b; })
      .then(data => !off && setState({ data, err: '' }))
      .catch(e => !off && setState({ data: { users: [] }, err: e.message }));
    return () => { off = true; };
  }, [auth.session?.access_token]);
  return state;
}

function Tile({ label, value, note }) {
  return <div className="dash__tile"><span className="dash__label">{label}</span><span className="dash__value">{value}</span>{note && <span className="small">{note}</span>}</div>;
}

export default function Users() {
  const { data, err } = useUsers();
  const { products } = useCatalog();
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('seen');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const users = data?.users || [];
  const nameOf = slug => products.find(p => p.slug === slug)?.name?.en || slug;

  const sum = useMemo(() => {
    const buyers = users.filter(u => u.orders > 0), waiting = users.filter(u => u.cartWaiting);
    const spent = buyers.reduce((n, u) => n + u.spent, 0);
    return {
      total: users.length,
      newWeek: users.filter(u => Date.now() - Date.parse(u.createdAt) < 7 * DAY).length,
      active: users.filter(FILTERS[5][2]).length,
      buyers: buyers.length, repeat: users.filter(u => u.orders > 1).length,
      spent, perBuyer: buyers.length ? Math.round(spent / buyers.length) : 0,
      waiting: waiting.length, waitingValue: waiting.reduce((n, u) => n + (u.activity?.cartValue || 0), 0)
    };
  }, [users]);

  const test = FILTERS.find(f => f[0] === filter)[2], key = SORTS.find(s => s[0] === sort)[2];
  const shown = users
    .filter(u => test(u) && (!q || `${u.name} ${u.email} ${u.phone} ${u.city}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => key(b) - key(a));

  if (!data) return <p className="small">Loading…</p>;
  return (
    <div className="dash users">
      <Msg kind="error">{err}</Msg>
      {!data.tracking && !err && (
        <p className="users__setup small">Visits and carts aren't recorded yet. Run <code>supabase/2026-12-users.sql</code> in the Supabase SQL editor and deploy; signed-in customers are tracked from then on.</p>
      )}
      <div className="dash__tiles">
        <Tile label="Accounts" value={num(sum.total)} note={`${num(sum.newWeek)} new this week`} />
        <Tile label="Active this week" value={num(sum.active)} note={sum.total ? `${Math.round(sum.active / sum.total * 100)}% of accounts` : ''} />
        <Tile label="Buyers" value={num(sum.buyers)} note={`${sum.total ? Math.round(sum.buyers / sum.total * 100) : 0}% bought · ${num(sum.repeat)} came back`} />
        <Tile label="Spent per buyer" value={amd(sum.perBuyer)} note={`${amd(sum.spent)} in all`} />
      </div>
      {data.tracking && sum.waiting > 0 && (
        <button type="button" className="users__alert" onClick={() => setFilter('cart')}>
          <b>{num(sum.waiting)}</b> {sum.waiting === 1 ? 'customer has' : 'customers have'} a cart waiting for over a day · {amd(sum.waitingValue)} → show
        </button>
      )}

      <div className="admin__bar">
        <div className="chips">
          {FILTERS.filter(f => data.tracking || !['cart', 'active'].includes(f[0])).map(([id, label, f]) => (
            <button key={id} className={`chip${filter === id ? ' on' : ''}`} onClick={() => setFilter(id)}>{label} · {users.filter(f).length}</button>
          ))}
        </div>
        <div className="users__tools">
          <select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort">
            {SORTS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <input className="admin__search" type="search" placeholder="Search name, email, phone" value={q} onChange={e => setQ(e.target.value)} />
        </div>
      </div>

      {shown.length === 0 ? <p className="small">No accounts.</p> : (
        <div className="tbl-wrap">
          <table className="tbl users__tbl">
            <thead><tr><th>Customer</th><th>Joined</th><th>Last seen</th><th>Visits</th><th>Orders</th><th>Spent</th><th>Cart</th><th aria-label="Details" /></tr></thead>
            <tbody>
              {shown.map(u => {
                const a = u.activity, isOpen = open === u.id;
                return (
                  <Fragment key={u.id}>
                    <tr className={`users__row${isOpen ? ' is-open' : ''}`} onClick={() => setOpen(isOpen ? null : u.id)}>
                      <td>
                        <b>{u.name || (u.email || '').split('@')[0] || 'No name'}</b>
                        {u.admin && <span className="users__tag">admin</span>}
                        {!u.confirmed && <span className="users__tag users__tag--warn">unconfirmed</span>}
                        <br /><span className="small">{u.email}{u.phone && ` · ${u.phone}`}</span>
                      </td>
                      <td>{day(u.createdAt)}</td>
                      <td>{ago(seen(u))}{a?.device && <><br /><span className="small">{a.device}</span></>}</td>
                      <td>{a ? <>{num(a.visits)}<br /><span className="small">{num(a.pageViews)} pages</span></> : '—'}</td>
                      <td>{u.orders || '—'}{u.cancelled > 0 && <><br /><span className="small">{u.cancelled} cancelled</span></>}</td>
                      <td>{u.spent ? amd(u.spent) : '—'}</td>
                      <td>{a?.cartCount ? <><span className={u.cartWaiting ? 'users__cart is-waiting' : 'users__cart'}>{a.cartCount} pcs</span><br /><span className="small">{amd(a.cartValue)}</span></> : '—'}</td>
                      <td><button type="button" className="users__more" aria-expanded={isOpen} aria-label={`Details for ${u.email}`} onClick={e => { e.stopPropagation(); setOpen(isOpen ? null : u.id); }}>{isOpen ? '−' : '+'}</button></td>
                    </tr>
                    {isOpen && (
                      <tr className="users__detail"><td colSpan={8}><Detail u={u} nameOf={nameOf} /></td></tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Detail({ u, nameOf }) {
  const a = u.activity;
  const days = Math.max(0, Math.floor((Date.now() - Date.parse(u.createdAt)) / DAY));
  const toFirst = u.firstOrderAt ? Math.floor((Date.parse(u.firstOrderAt) - Date.parse(u.createdAt)) / DAY) : null;
  const facts = [
    ['Lifetime spend', u.spent ? amd(u.spent) : '—'],
    ['Average order', u.avgOrder ? amd(u.avgOrder) : '—'],
    ['Pieces bought', num(u.pieces)],
    ['Favorite piece', u.favorite ? `${nameOf(u.favorite.slug)} × ${u.favorite.qty}` : '—'],
    ['First order', u.firstOrderAt ? `${day(u.firstOrderAt)}${toFirst != null ? ` · ${toFirst <= 0 ? 'same day as sign-up' : `${toFirst} d after sign-up`}` : ''}` : '—'],
    ['Last order', u.lastOrderAt ? `${day(u.lastOrderAt)} · ${ago(u.lastOrderAt)}` : '—'],
    ['Gift cards used', u.giftUsed ? amd(u.giftUsed) : '—'],
    ['Customer for', days === 0 ? 'joined today' : `${num(days)} days`],
    ['Visits', a ? `${num(a.visits)} · ${num(a.pageViews)} pages${a.visits ? ` (${(a.pageViews / a.visits).toFixed(1)} per visit)` : ''}` : '—'],
    ['Last page', a?.lastPath || '—'],
    ['First seen', a ? day(a.firstSeenAt) : '—'],
    ['Device · language', a ? `${a.device || '—'} · ${a.lang === 'hy' ? 'Armenian' : a.lang === 'en' ? 'English' : '—'}` : '—'],
    ['Last sign-in', u.lastSignInAt ? fmtDate(u.lastSignInAt) : '—'],
    ['Email', u.confirmed ? 'confirmed' : 'not confirmed'],
    ['Delivery', [countryName(u.country), u.city, u.address].filter(Boolean).join(', ') || '—']
  ];
  return (
    <div className="users__panel">
      <dl className="users__facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className="users__cols">
        <div>
          <h4>Cart now{a?.cartUpdatedAt && <span className="small"> · updated {ago(a.cartUpdatedAt)}</span>}</h4>
          {a?.cart?.length ? (
            <ul className="users__list">
              {a.cart.map((i, n) => <li key={n}><span>{nameOf(i.slug)} <span className="small">{i.code}</span></span><span>{i.qty} × {amd(i.price)}</span></li>)}
              <li className="users__total"><span>Total</span><span>{amd(a.cartValue)}</span></li>
            </ul>
          ) : <p className="small">{a ? 'Empty.' : 'Not recorded.'}</p>}
        </div>
        <div>
          <h4>Orders</h4>
          {u.orderList.length ? (
            <ul className="users__list">
              {u.orderList.map(o => (
                <li key={o.id}>
                  <span><Link to={`../orders/${o.id}`}>#{o.number}</Link> <span className="small">{day(o.createdAt)} · {o.pcs} pcs</span></span>
                  <span><span className={`status status--${o.status}`}>{STATUS_LABEL[o.status]}</span> {amd(o.total)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="small">No orders yet.</p>}
        </div>
      </div>
    </div>
  );
}
