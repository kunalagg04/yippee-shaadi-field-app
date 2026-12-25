// Made-up data. Every name, number and place entry here is a sample.
import { today, addDays, nextEventId } from './util.js';
import { SCORES } from './flow.js';
import { sampleMoments } from './moments.js';
// Stand-in pictures: a bowl from above.
const pic = (label, tint) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="${tint}"/><circle cx="212" cy="214" r="128" fill="#000" opacity=".12"/><circle cx="200" cy="200" r="128" fill="#fff"/><circle cx="200" cy="200" r="104" fill="#ffb27a"/><g fill="none" stroke="#fff3e6" stroke-width="9" stroke-linecap="round"><path d="M112 190c30-50 60 40 92 0s54-44 84 0"/><path d="M106 216c30-40 66 34 96 0s60-32 92 4"/><path d="M122 246c30-36 54 24 82 0s50-22 76 2"/><path d="M130 162c28-34 50 22 76-6s46-18 64 8"/><path d="M160 134c18-12 30 12 48 2s26-4 34 4"/><path d="M152 272c20-14 36 10 56 0s30-6 40 0"/></g><g fill="#0b7a45"><circle cx="164" cy="176" r="8"/><circle cx="236" cy="236" r="8"/><circle cx="246" cy="166" r="7"/></g><g fill="#d0142c"><circle cx="186" cy="252" r="8"/><circle cx="212" cy="172" r="8"/></g></svg>`);
export function sample() {
  const T = today(), now = Date.now(), H = 36e5;
  const P = (label, i = 0, geo = true) => ({ url: pic(label, ['#e94d00', '#f3c9a8', '#c4102f'][i % 3]), at: now - 5 * H + i * 6e5, taken: now - 5 * H + i * 6e5, ...(geo ? { lat: +(25.4358 + i / 900).toFixed(5), lng: +(81.8463 - i / 1100).toFixed(5), src: 'photo' } : {}) });
  const accounts = {
    ravi: { loginId: 'AM01', name: 'Raj', role: 'am', active: true, hash: 'demo' },
    neha: { loginId: 'AM02', name: 'Neha Sample', role: 'am', active: true, hash: 'demo' },
    desk: { loginId: 'OFFICE', name: 'Ram', role: 'office', active: true, hash: 'demo' },
  };
  const L = (name, n, address, by, more) => ({ name, phone: '555550100' + n, address, assignedTo: by, createdAt: now - n * 864e5, ...more });
  const leads = {
    'YP-L0001': L('Shri Balaji Caterers', 1, 'Civil Lines, Prayagraj', 'ravi', { trainingDate: addDays(T, -6), trainingConfirmed: true }),
    'YP-L0002': L('Annapurna Halwai', 2, 'Naini Bazaar, Prayagraj', 'ravi', { trainingDate: T, trainingConfirmed: true }),
    'YP-L0003': L('Gupta Tent and Catering', 3, 'Jhusi, Prayagraj', 'ravi', { trainingDate: addDays(T, 2) }),
    'YP-L0004': L('Mishra Bhojnalaya', 4, 'Karchhana, Prayagraj', 'neha'),
    'YP-L0005': L('Royal Feast Caterers', 5, 'Phaphamau, Prayagraj', 'ravi'),
    'YP-L0006': L('Verma Halwai', 6, 'Soraon, Prayagraj', 'neha', { fieldAdded: true }),
  };
  const m = T.slice(0, 7), so = (n, by) => ({ plan: { [m]: n }, kit: P('welcome kit', n), remarks: '', by, at: now - 7 * 864e5 });
  const signoffs = { 'YP-L0001': so(6, 'ravi'), 'YP-L0002': so(3, 'ravi'), 'YP-L0003': so(2, 'ravi') };
  const events = {}, reports = {};
  const E = (leadId, venue, address, guests, off, type, by = 'ravi') => { const id = nextEventId(leadId, new Set(Object.keys(events))); events[id] = { leadId, venue, address, guests, date: addDays(T, off), type, by, status: 'planned', createdAt: now - 6 * 864e5 }; return id; };
  const full = (id, type, off) => {
    const ph = { attendance: P('manager at venue', 0), canopy: P('canopy', 1), bowls: P('bowls', 2), game: P('game', 3), stickers: P('stickers', 4), guest1: P('guests 1', 5), guest2: P('guests 2', 6), guest3: P('guests 3', 7) };
    if (type === 'free') Object.assign(ph, { wrappers: P('wrappers', 8), end: P('activity end', 9, off !== -2) });
    const pts = [22, 17, 13, 12, 12, 8];
    reports[id] = { type, by: 'ravi', status: 'submitted', stock: 160, guests: events[id].guests, photos: ph, scores: Object.fromEntries(SCORES.map((s, i) => [s.k, pts[i]])), startedAt: now + off * 864e5, submittedAt: now + off * 864e5 + 3 * H, updatedAt: now };
  };
  full(E('YP-L0001', 'Anand Vatika', 'George Town, Prayagraj', 450, -5, 'free'), 'free', -5);
  full(E('YP-L0001', 'Shubham Garden', 'Tagore Town, Prayagraj', 520, -4, 'free'), 'free', -4);
  full(E('YP-L0001', 'Rajmahal Lawn', 'Allahpur, Prayagraj', 380, -2, 'free'), 'free', -2);
  const run = E('YP-L0001', 'Pushpanjali Palace', 'Civil Lines, Prayagraj', 600, 0, 'paid');
  reports[run] = { type: 'paid', by: 'ravi', status: 'draft', stock: 200, guests: 600, photos: { attendance: P('manager at venue', 0), canopy: P('canopy', 1) }, scores: {}, startedAt: now - 2 * H, updatedAt: now - H };
  E('YP-L0001', 'Utsav Marriage Hall', 'Katra, Prayagraj', 500, 0, 'paid');
  E('YP-L0002', 'Kamla Garden', 'Naini, Prayagraj', 420, 0, 'free'); E('YP-L0002', 'Shiv Vatika', 'Naini, Prayagraj', 350, 3, 'free');
  E('YP-L0003', 'Ganga Lawn', 'Jhusi, Prayagraj', 300, 5, 'free');
  const attendance = {};
  for (const [who, days] of [['ravi', [1, 2, 3, 5, 6]], ['neha', [0, 1, 2, 4, 5]]]) for (const d of days) { const k = addDays(T, -d); attendance[`${who}_${k}`] = { acc: who, date: k, at: now - d * 864e5 - 2 * H, photo: P('attendance', d) }; }
  const trainings = { t1: { date: addDays(T, -6), attendees: { 'YP-L0001': 'Y' }, hygiene: 'Y', photos: { stall: P('stall demo', 1), consumer: P('engagement', 2), cook: P('cooking demo', 3), kit: P('kit', 4) }, remarks: '', by: 'ravi', at: now - 6 * 864e5 } };
  // Put every photo and check-in at a believable hour on its own day.
  const at = (key, h, m = 0) => { const [y, mo, d] = key.split('-').map(Number); return new Date(y, mo - 1, d, h, m).getTime(); };
  events[run].date = addDays(T, -1);
  for (const [k, a] of Object.entries(attendance)) { a.at = at(a.date, 10, a.acc === 'neha' ? 12 : 4); if (a.at > now) { delete attendance[k]; continue; } a.photo.at = a.photo.taken = a.at; }
  for (const [id, r] of Object.entries(reports)) { const k = events[id].date; r.startedAt = at(k, 19, 5); Object.values(r.photos).forEach((p, i) => { p.at = p.taken = at(k, 19, 5 + i * 14); }); r.updatedAt = at(k, 21, 50); if (r.submittedAt) r.submittedAt = r.updatedAt; }
  for (const s of Object.values(signoffs)) { s.at = at(addDays(T, -7), 12, 30); s.kit.at = s.kit.taken = s.at; }
  for (const t of Object.values(trainings)) { t.at = at(t.date, 15, 40); Object.values(t.photos).forEach((p, i) => { p.at = p.taken = t.at + i * 6e5; }); }
  const moments = sampleMoments(n => addDays(T, -n), i => P('activity', i));
  return { accounts, leads, signoffs, events, trainings, reports, attendance, moments };
}
