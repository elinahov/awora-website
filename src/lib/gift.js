// Gift card codes, shared by the admin (issues them), /api/gift, /api/order and the checkout.
// Format AW-XXXX-XXXX from 32 unambiguous characters (no 0/O, 1/I): 32^8 ≈ 10^12 codes.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function newGiftCode() {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  const s = Array.from(b, x => ALPHABET[x % 32]).join('');
  return `AW-${s.slice(0, 4)}-${s.slice(4)}`;
}

// Accepts what people type: lower case, spaces, missing dashes ("aw 7k2q mm4p" → "AW-7K2Q-MM4P").
export function normGiftCode(v) {
  const s = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^AW[A-Z0-9]{8}$/.test(s)) return '';
  return `AW-${s.slice(2, 6)}-${s.slice(6)}`;
}

export const giftPath = (code, lang = 'hy') => `/${lang}/gift?code=${encodeURIComponent(code)}`;

// Can it be spent today? (status, balance, end date)
export function giftUsable(g, today = new Date().toISOString().slice(0, 10)) {
  if (!g) return 'missing';
  if (g.status !== 'active') return 'void';
  if (g.expires_at && g.expires_at < today) return 'expired';
  if (g.balance <= 0) return 'empty';
  return 'ok';
}

// Remembers a code opened on the gift page so the checkout can fill it in.
export const GIFT_KEY = 'awora.gift';
