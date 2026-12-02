import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase.js';
import { useAuth } from '../../lib/auth.jsx';
import { formatAMD } from '../../lib/config.js';
import { giftPath, giftUsable, newGiftCode } from '../../lib/gift.js';
import { Input, Msg, Select } from '../../components/Form.jsx';
import { fmtDate } from './Orders.jsx';

// /admin/gifts — issue gift cards, email them, follow their balance.
const BLANK = { amount: '', to_name: '', to_email: '', from_name: '', message: '', lang: 'hy', expires_at: '', admin_note: '' };
const STATE = { ok: 'Active', empty: 'Used up', expired: 'Expired', void: 'Cancelled' };
const STATE_CLS = { ok: 'confirmed', empty: 'delivered', expired: 'cancelled', void: 'cancelled' };
const AMOUNTS = [10000, 15000, 20000, 30000];
const siteLink = g => `${location.origin}${giftPath(g.code, g.lang)}`;

export default function GiftCards() {
  const auth = useAuth();
  const [cards, setCards] = useState(null);
  const [orders, setOrders] = useState([]);
  const [f, setF] = useState(BLANK);
  const [msg, setMsg] = useState({});
  const [busy, setBusy] = useState('');
  const [open, setOpen] = useState(null); // id of the card being edited
  const [edit, setEdit] = useState({});
  const [q, setQ] = useState('');

  const load = () => supabase.from('gift_cards').select('*').order('created_at', { ascending: false }).limit(1000)
    .then(({ data, error }) => { if (error) setMsg({ err: /gift_cards/.test(error.message) ? 'The gift_cards table is missing. Run the end of supabase/schema.sql in the Supabase SQL editor.' : error.message }); setCards(data || []); });
  useEffect(() => {
    load();
    supabase.from('orders').select('id, number, created_at, gift_code, gift_amount').not('gift_code', 'is', null).limit(1000)
      .then(({ data }) => setOrders(data || []));
  }, []);

  const bind = k => ({ value: f[k], onChange: e => setF(v => ({ ...v, [k]: e.target.value })) });
  const shown = useMemo(() => (cards || []).filter(g => !q || `${g.code} ${g.to_name} ${g.to_email} ${g.from_name}`.toLowerCase().includes(q.toLowerCase())), [cards, q]);

  const create = async e => {
    e.preventDefault(); setMsg({});
    const amount = Math.round(Number(f.amount));
    if (!(amount > 0)) { setMsg({ err: 'Enter an amount in AMD.' }); return; }
    if (f.to_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.to_email)) { setMsg({ err: 'That recipient email looks wrong.' }); return; }
    setBusy('create');
    const row = {
      amount, balance: amount, lang: f.lang,
      to_name: f.to_name.trim() || null, to_email: f.to_email.trim().toLowerCase() || null, from_name: f.from_name.trim() || null,
      message: f.message.trim() || null, expires_at: f.expires_at || null, admin_note: f.admin_note.trim() || null
    };
    let res;
    for (let i = 0; i < 3; i++) { // a code collision is practically impossible, but retry anyway
      res = await supabase.from('gift_cards').insert({ ...row, code: newGiftCode() }).select().single();
      if (!res.error || !/duplicate|unique/i.test(res.error.message)) break;
    }
    setBusy('');
    if (res.error) { setMsg({ err: res.error.message }); return; }
    setCards(c => [res.data, ...(c || [])]); setF(BLANK); setOpen(res.data.id); setEdit(editable(res.data));
    setMsg({ ok: `Created ${res.data.code}. ${res.data.to_email ? 'Send it by email below, or copy the link.' : 'Copy the link below and share it.'}` });
  };

  const editable = g => ({ balance: g.balance, status: g.status, expires_at: g.expires_at || '', to_name: g.to_name || '', to_email: g.to_email || '', from_name: g.from_name || '', message: g.message || '', lang: g.lang, admin_note: g.admin_note || '' });
  const toggle = g => { setOpen(open === g.id ? null : g.id); setEdit(editable(g)); setMsg({}); };
  const ebind = k => ({ value: edit[k], onChange: e => setEdit(v => ({ ...v, [k]: e.target.value })) });

  const save = async g => {
    setMsg({});
    const balance = Math.round(Number(edit.balance));
    if (!(balance >= 0 && balance <= g.amount)) { setMsg({ err: `Balance must be between 0 and ${g.amount}.` }); return; }
    const patch = { ...edit, balance, expires_at: edit.expires_at || null, to_email: edit.to_email.trim().toLowerCase() || null };
    for (const k of ['to_name', 'from_name', 'message', 'admin_note']) patch[k] = patch[k].trim() || null;
    const { data, error } = await supabase.from('gift_cards').update(patch).eq('id', g.id).select().single();
    if (error) setMsg({ err: error.message }); else { setCards(c => c.map(x => x.id === g.id ? data : x)); setMsg({ ok: 'Saved' }); }
  };

  const send = async g => {
    if (!confirm(`Email gift card ${g.code} to ${g.to_email}?${g.sent_at ? `\n\nIt was already sent on ${fmtDate(g.sent_at)}.` : ''}`)) return;
    setBusy(g.id); setMsg({});
    try {
      const r = await fetch('/api/gift', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.session?.access_token}` }, body: JSON.stringify({ action: 'send', id: g.id }) });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error || `Failed (${r.status})`);
      setCards(c => c.map(x => x.id === g.id ? { ...x, sent_at: body.sent_at } : x));
      setMsg({ ok: `Sent to ${g.to_email}.` });
    } catch (e) { setMsg({ err: e.message }); } finally { setBusy(''); }
  };

  const copy = async g => { try { await navigator.clipboard.writeText(siteLink(g)); setMsg({ ok: `Link for ${g.code} copied.` }); } catch { prompt('Copy the link:', siteLink(g)); } };

  return (
    <div className="gifts">
      <form className="card-box form" onSubmit={create}>
        <h3>New gift card</h3>
        <div className="form__grid">
          <div className="inp">
            <Input label="Amount, AMD" required type="number" min={1} step={100} inputMode="numeric" {...bind('amount')} />
            <div className="chips gifts__amounts">{AMOUNTS.map(a => <button type="button" key={a} className={`chip${Number(f.amount) === a ? ' on' : ''}`} onClick={() => setF(v => ({ ...v, amount: String(a) }))}>{formatAMD(a, 'en')}</button>)}</div>
          </div>
          <Select label="Language of the page and email" options={[{ value: 'hy', label: 'Armenian' }, { value: 'en', label: 'English' }]} {...bind('lang')} />
          <Input label="Recipient name" maxLength={40} {...bind('to_name')} />
          <Input label="Recipient email" hint="Needed only to send it from here" type="email" maxLength={160} {...bind('to_email')} />
          <Input label="From (sender's name)" maxLength={40} {...bind('from_name')} />
          <Input label="Valid until" hint="Optional; last day it can be used" type="date" {...bind('expires_at')} />
          <Input className="span2" label="Message to the recipient" textarea rows={3} maxLength={400} {...bind('message')} />
          <Input className="span2" label="Internal note" hint="Who bought it, how it was paid. Only admins see this." maxLength={500} {...bind('admin_note')} />
        </div>
        <div className="row-actions"><button className="btn btn--ink" disabled={busy === 'create'}>{busy === 'create' ? 'Creating…' : 'Create gift card'}</button></div>
      </form>

      <div className="admin__bar gifts__bar">
        <h3 className="h3">Gift cards · {cards?.length ?? 0}</h3>
        <input className="admin__search" type="search" placeholder="Search code, name, email" value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <Msg kind="error">{msg.err}</Msg><Msg>{msg.ok}</Msg>

      {cards === null ? <p className="small">Loading…</p> : shown.length === 0 ? <p className="small">No gift cards yet.</p> : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Code</th><th>For</th><th>Amount</th><th>Left</th><th>Status</th><th>Sent</th><th /></tr></thead>
            <tbody>
              {shown.map(g => {
                const st = giftUsable(g), used = orders.filter(o => o.gift_code === g.code);
                return [
                  <tr key={g.id}>
                    <td><button className="linkish" onClick={() => toggle(g)}><b>{g.code}</b></button><br /><span className="small">{fmtDate(g.created_at)}</span></td>
                    <td>{g.to_name || '—'}{g.from_name && <><br /><span className="small">from {g.from_name}</span></>}</td>
                    <td>{formatAMD(g.amount, 'en')}</td>
                    <td><b>{formatAMD(g.balance, 'en')}</b></td>
                    <td><span className={`status status--${STATE_CLS[st]}`}>{STATE[st]}</span></td>
                    <td>{g.sent_at ? fmtDate(g.sent_at) : '—'}</td>
                    <td className="gifts__acts">
                      <button className="linkish" onClick={() => copy(g)}>Copy link</button>
                      <a className="linkish" href={giftPath(g.code, g.lang)} target="_blank" rel="noopener">Preview ↗</a>
                      {g.to_email && <button className="linkish" disabled={busy === g.id} onClick={() => send(g)}>{busy === g.id ? 'Sending…' : g.sent_at ? 'Send again' : 'Send email'}</button>}
                    </td>
                  </tr>,
                  open === g.id && (
                    <tr key={`${g.id}-edit`} className="gifts__edit"><td colSpan={7}>
                      <div className="form__grid">
                        <Input label={`Balance left, AMD (of ${g.amount})`} type="number" min={0} max={g.amount} {...ebind('balance')} />
                        <Select label="Status" options={[{ value: 'active', label: 'Active' }, { value: 'void', label: 'Cancelled (cannot be used)' }]} {...ebind('status')} />
                        <Input label="Recipient name" maxLength={40} {...ebind('to_name')} />
                        <Input label="Recipient email" type="email" maxLength={160} {...ebind('to_email')} />
                        <Input label="From" maxLength={40} {...ebind('from_name')} />
                        <Input label="Valid until" type="date" {...ebind('expires_at')} />
                        <Select label="Language" options={[{ value: 'hy', label: 'Armenian' }, { value: 'en', label: 'English' }]} {...ebind('lang')} />
                        <Input label="Internal note" maxLength={500} {...ebind('admin_note')} />
                        <Input className="span2" label="Message" textarea rows={2} maxLength={400} {...ebind('message')} />
                      </div>
                      {used.length > 0 && <p className="small">Used in {used.map((o, i) => <span key={o.id}>{i ? ', ' : ''}<Link to={`../orders/${o.id}`}>#{o.number}</Link> (−{formatAMD(o.gift_amount, 'en')})</span>)}. If an order is cancelled, raise the balance here to give the money back.</p>}
                      <p className="small">Link: <code>{siteLink(g)}</code></p>
                      <div className="row-actions"><button className="btn btn--ink" onClick={() => save(g)}>Save</button><button className="btn btn--line" onClick={() => setOpen(null)}>Close</button></div>
                    </td></tr>
                  )
                ];
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
