// All data lives in memory and starts from the sample set.
import { useState, useEffect } from '../vendor/preact.js';
import { sample } from './sample.js';
import { clone, uid } from './util.js';

const COLS = ['accounts', 'leads', 'signoffs', 'events', 'trainings', 'reports', 'attendance', 'moments'];
const blank = () => Object.fromEntries(COLS.map(c => [c, {}]));
const S = { mode: 'none', owner: false, session: null, data: blank() };
let ver = 0;
const subs = new Set();
const emit = () => { ver++; subs.forEach(f => f(ver)); };
export const store = () => S;
export function useStore() {
  const [, set] = useState(ver);
  useEffect(() => { subs.add(set); set(ver); return () => subs.delete(set); }, []);
  return S;
}

export const setSession = s => { S.session = s; emit(); };
export const account = () => {
  const s = S.session; if (!s) return null;
  if (s.id === 'owner') return S.owner ? { id: 'owner', name: 'App owner', role: 'office', loginId: 'OWNER' } : null;
  const a = S.data.accounts[s.id];
  return a && a.active !== false && a.hash === s.hash ? { ...a, id: s.id } : null;
};

// Who is logged in lasts until the tab closes. The sample data starts fresh on every reload.
const KEY = 'yp-demo-login';
export const startDemo = (who, loginId) => {
  S.mode = 'demo'; S.data = sample(); S.data.accounts[who].loginId = loginId; S.session = { id: who, hash: 'demo' };
  try { sessionStorage.setItem(KEY, JSON.stringify({ who, loginId })); } catch {}
  emit();
};
export const resume = allowed => { try { const s = JSON.parse(sessionStorage.getItem(KEY)); if (s && allowed.includes(s.who)) startDemo(s.who, String(s.loginId)); } catch {} };
export const endDemo = () => { S.mode = 'none'; S.data = blank(); S.session = null; for (const k in mem) delete mem[k]; try { sessionStorage.removeItem(KEY); } catch {} emit(); };

export const explain = e => e?.message || 'Something went wrong. Try again.';

export function put(col, id, data) { S.data[col] = { ...S.data[col], [id]: clone(data) }; emit(); return Promise.resolve(); }
export const patch = (col, id, data) => put(col, id, { ...S.data[col][id], ...clone(data) });
export const savePhoto = async blob => ({ url: URL.createObjectURL(blob) });
export const photoSrc = p => /^(blob:|data:image\/)/.test(p?.url || '') ? p.url : '';

// Half-filled forms are kept while the page is open.
const mem = {};
const dkey = k => `${S.session?.id || ''}-${k}`;
export const readDraft = k => mem[dkey(k)] ? clone(mem[dkey(k)]) : null;
export const writeDraft = (k, v) => { mem[dkey(k)] = v; };
export const dropDraft = k => { delete mem[dkey(k)]; };
export function useDraft(k, init) {
  const [v, set] = useState(() => readDraft(k) || init());
  const upd = f => set(p => { const n = typeof f === 'function' ? f(p) : { ...p, ...f }; writeDraft(k, n); return n; });
  return [v, upd];
}

// Views over the raw collections
export const list = c => Object.entries(S.data[c]).map(([id, d]) => ({ ...d, id }));
export const leadStatus = id => {
  if (list('trainings').some(t => t.attendees?.[id] === 'Y')) return 'trained';
  return S.data.signoffs[id] ? 'signed' : 'new';
};
export const eventsOf = leadId => list('events').filter(e => e.leadId === leadId).sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.id.localeCompare(b.id));
export const catererName = e => S.data.leads[e?.leadId]?.name || e?.caterer || 'Caterer';
export const eventState = e => e.status === 'cancelled' ? 'cancelled' : S.data.reports[e.id]?.status === 'submitted' ? 'done' : S.data.reports[e.id] ? 'running' : 'planned';
export const nameOf = id => id === 'owner' ? 'App owner' : S.data.accounts[id]?.name || 'Unknown';
export const newId = uid;
