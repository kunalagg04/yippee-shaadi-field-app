// Dates, ids and small helpers. Dates are local 'YYYY-MM-DD' strings.
export const pad = n => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => dayKey();
export const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n)); };
const asDate = key => { const [y, m, d] = String(key || '').split('-').map(Number); return y && m && d ? new Date(y, m - 1, d) : null; };
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtDate = key => { const d = asDate(key); return d ? `${DAYS[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}` : 'No date'; };
export const dayBits = key => { const d = asDate(key); return d ? { d: d.getDate(), m: MON[d.getMonth()], w: DAYS[d.getDay()] } : { d: '–', m: '', w: '' }; };
export const fmtTime = ms => { const d = new Date(ms); const h = d.getHours(); return `${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'am' : 'pm'}`; };
export const fmtStamp = ms => ms ? `${fmtDate(dayKey(new Date(ms)))}, ${fmtTime(ms)}` : '';
export const months = (n = 7) => { const t = new Date(); return Array.from({ length: n }, (_, i) => { const d = new Date(t.getFullYear(), t.getMonth() + i, 1); return { id: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, label: `${MON[d.getMonth()]} ${d.getFullYear()}` }; }); };
export const monthLabel = id => { const [y, m] = String(id).split('-'); return `${MON[m - 1] || ''} ${y}`; };
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const initials = s => String(s || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
export const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));

// Lead ids become document ids and part of the address, so keep them to letters, digits and hyphens.
export const cleanId = s => String(s || '').toUpperCase().replace(/[_\s]+/g, '-').replace(/[^A-Z0-9-]/g, '').slice(0, 40);
export const validId = s => /^[A-Z0-9][A-Z0-9-]{2,39}$/.test(s);
export const cleanPhone = s => { const d = String(s || '').replace(/\D/g, ''); return d.length > 10 ? d.slice(-10) : d; };
export const digits = s => String(s ?? '').replace(/\D/g, '').slice(0, 6);
const rand = (n, set) => Array.from(crypto.getRandomValues(new Uint32Array(n)), v => set[v % set.length]).join('');
export const uid = () => rand(12, 'abcdefghijkmnpqrstuvwxyz23456789');
export const walkInId = () => 'YP-EX' + rand(5, 'ABCDEFGHJKMNPQRSTUVWXYZ23456789');
export const newPassword = () => rand(4, 'abcdefghjkmnpqrstuvwxyz') + '-' + rand(4, '23456789');

// YP-L0001 gives YP-E0001-01, YP-E0001-02 … so ids stay unique per caterer without a central counter.
export const nextEventId = (leadId, taken) => {
  const base = /^YP-L/.test(leadId) ? leadId.replace(/^YP-L/, 'YP-E') : 'EV-' + leadId;
  let n = 1; while (taken.has(`${base}-${pad(n)}`)) n++;
  return `${base}-${pad(n)}`;
};

export async function hashPassword(pass, salt) {
  if (!crypto.subtle) throw new Error('This browser can’t check passwords. Open the app in Chrome or Safari.');
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(pass.trim().toLowerCase()), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 200000 }, key, 256);
  return Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2, '0')).join('');
}
