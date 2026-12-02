// POST /api/gift
//   { action: 'view', code }  → the card's public fields (anyone with the code; the code is the secret)
//   { action: 'send', id }    → emails the card to its recipient (admins only, Bearer token)
import { config, esc, isAdminRequest, sendEmail, serviceClient } from './_lib.js';
import { formatAMD } from '../src/lib/config.js';
import { giftPath, giftUsable, normGiftCode } from '../src/lib/gift.js';

class Bad extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }

const publicCard = g => ({
  code: g.code, amount: g.amount, balance: g.balance, to: g.to_name || '', from: g.from_name || '',
  message: g.message || '', lang: g.lang, expires: g.expires_at, state: giftUsable(g)
});

const COPY = {
  en: {
    subject: (from) => from ? `${from} sent you an Awora gift card` : 'You have an Awora gift card',
    hi: to => to ? `${to}, there's a gift for you.` : "There's a gift for you.",
    body: (from, amt) => `${from ? `${from} sent you` : 'You have'} an Awora gift card worth <b>${amt}</b>: a little color for the walls you see every day.`,
    cta: 'Open your gift',
    code: 'Your code',
    until: d => `Use it by ${d}.`
  },
  hy: {
    subject: (from) => from ? `${from}-ը քեզ Awora նվեր քարտ է ուղարկել` : 'Քեզ համար Awora նվեր քարտ կա',
    hi: to => to ? `${to}, քեզ համար նվեր կա։` : 'Քեզ համար նվեր կա։',
    body: (from, amt) => `${from ? `${from}-ը քեզ ուղարկել է` : 'Դու ունես'} <b>${amt}</b> արժողությամբ Awora նվեր քարտ՝ մի քիչ գույն այն պատերի համար, որոնք տեսնում ես ամեն օր։`,
    cta: 'Բացել նվերը',
    code: 'Քո կոդը',
    until: d => `Օգտագործիր մինչև ${d}։`
  }
};

function giftEmail(g, link) {
  const c = COPY[g.lang] || COPY.hy;
  const amt = esc(formatAMD(g.amount, g.lang));
  const msg = g.message ? `<p style="margin:22px 0 0;padding:16px 20px;border-radius:14px;background:#DDA9AE;color:#641C35;font-size:16px;line-height:1.5">“${esc(g.message)}”${g.from_name ? `<br><b style="font-size:14px">— ${esc(g.from_name)}</b>` : ''}</p>` : '';
  return `<div style="background:#FFF9F4;padding:32px 16px;font-family:'Noto Sans','Noto Sans Armenian',Arial,sans-serif;color:#2D3A6A">
    <div style="max-width:520px;margin:0 auto;text-align:center">
      <div style="background:#DDA9AE;border-radius:16px;padding:36px 24px 30px">
        <div style="display:inline-block;width:64px;height:64px;line-height:64px;border-radius:50%;background:#641C35;color:#FFF9F4;font-weight:700;font-size:22px">AW</div>
        <h1 style="margin:20px 0 8px;font-size:26px;line-height:1.2;color:#641C35">${esc(c.hi(g.to_name))}</h1>
        <p style="margin:0;font-size:16px;line-height:1.55;color:#641C35">${c.body(esc(g.from_name), amt)}</p>
      </div>
      ${msg}
      <p style="margin:28px 0 0"><a href="${esc(link)}" style="display:inline-block;background:#2D3A6A;color:#FFF9F4;text-decoration:none;font-weight:700;font-size:16px;padding:15px 30px;border-radius:999px">${c.cta}</a></p>
      <p style="margin:22px 0 0;font-size:14px;color:#56608a">${c.code}: <b style="letter-spacing:2px;color:#2D3A6A">${esc(g.code)}</b>${g.expires_at ? `<br>${esc(c.until(g.expires_at))}` : ''}</p>
      <p style="margin:26px 0 0;font-size:12px;color:#8a90ad">Awora · Objects for happy spaces</p>
    </div>
  </div>`;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed' }); }
  const db = serviceClient();
  if (!db) return res.status(503).json({ error: 'Gift cards are not configured yet' });
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});

    if (b.action === 'view') {
      const code = normGiftCode(b.code);
      if (!code) throw new Bad('Not found', 404);
      const { data, error } = await db.from('gift_cards').select('*').eq('code', code).maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) throw new Bad('Not found', 404);
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ ok: true, card: publicCard(data) });
    }

    if (b.action === 'send') {
      if (!(await isAdminRequest(db, req))) throw new Bad('Admins only', 403);
      const { data: g, error } = await db.from('gift_cards').select('*').eq('id', String(b.id || '')).maybeSingle();
      if (error) throw new Error(error.message);
      if (!g) throw new Bad('Gift card not found', 404);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g.to_email || '')) throw new Bad('This card has no valid recipient email');
      if (!config.resendKey()) throw new Bad('RESEND_API_KEY is not set, so emails cannot be sent', 503);
      const link = (config.site() || 'https://awora.space') + giftPath(g.code, g.lang);
      const c = COPY[g.lang] || COPY.hy;
      await sendEmail({ to: g.to_email, subject: c.subject(g.from_name), html: giftEmail(g, link), replyTo: config.notify() });
      const sent_at = new Date().toISOString();
      await db.from('gift_cards').update({ sent_at }).eq('id', g.id);
      return res.status(200).json({ ok: true, sent_at });
    }

    throw new Bad('Unknown action');
  } catch (e) {
    if (e instanceof Bad) return res.status(e.status).json({ error: e.message });
    console.error('[awora] gift failed', e);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
}
