// The activity sheet as data: every photo, number and score, in the sheet's order.
export const PHOTOS = {
  attendance: { t: 'You with the set-up at the venue', geo: true, big: true },
  canopy: { t: 'Canopy', geo: true },
  bowls: { t: 'Branded bowls displayed' },
  game: { t: 'Engagement game' },
  stickers: { t: 'Stickers to kids' },
  guest1: { t: 'Guests, picture 1' },
  guest2: { t: 'Guests, picture 2' },
  guest3: { t: 'Guests, picture 3' },
  wrappers: { t: 'Empty stock wrappers', geo: true },
  end: { t: 'Activity end', geo: true },
};
export const SCORES = [
  { k: 'hygiene', t: 'Hygiene and food safety', max: 25 },
  { k: 'mop', t: 'MOP compliance', max: 20 },
  { k: 'branding', t: 'Branding and visibility', max: 15 },
  { k: 'engagement', t: 'Sampling and consumer engagement', max: 15 },
  { k: 'stock', t: 'Stock management and reconciliation', max: 15 },
  { k: 'reporting', t: 'Reporting and documentation', max: 10 },
];
const BASE = [
  { k: 'in', t: 'Attendance', photos: ['attendance'] },
  { k: 'setup', t: 'Set-up', nums: ['stock', 'guests'], photos: ['canopy', 'bowls'] },
  { k: 'live', t: 'Sampling', photos: ['game', 'stickers', 'guest1', 'guest2', 'guest3'] },
];
const SCORE = { k: 'score', t: 'Score', scores: true };
// Paid events have no wrapper or activity-end picture.
export const STEPS = { free: [...BASE, { k: 'close', t: 'Close', photos: ['wrappers', 'end'] }, SCORE], paid: [...BASE, SCORE] };
export const TRAIN_PHOTOS = [
  { k: 'stall', t: 'Stall set-up demo' },
  { k: 'consumer', t: 'Consumer engagement training' },
  { k: 'cook', t: 'How to cook demo' },
  { k: 'kit', t: 'Onboarding kit handover', hint: 'Canopy, apron, chef cap, stickers, partner visiting card' },
];
const filled = v => v !== '' && v !== null && v !== undefined;
export const stepState = (step, r) => {
  const miss = [];
  for (const n of step.nums || []) if (!filled(r[n])) miss.push(n === 'stock' ? 'Quantity of stock' : 'Guests planned');
  for (const p of step.photos || []) if (!r.photos?.[p]) miss.push('Photo: ' + PHOTOS[p].t);
  if (step.scores) for (const s of SCORES) { const v = r.scores?.[s.k]; if (!filled(v) || +v > s.max) miss.push('Score: ' + s.t); }
  const all = (step.nums?.length || 0) + (step.photos?.length || 0) + (step.scores ? SCORES.length : 0);
  return { miss, all, done: all - miss.length };
};
export const progress = (type, r) => { let a = 0, d = 0; for (const s of STEPS[type]) { const x = stepState(s, r || {}); a += x.all; d += x.done; } return { all: a, done: d, pct: Math.round(d / a * 100) }; };
export const totalScore = r => SCORES.reduce((n, s) => n + (+r?.scores?.[s.k] || 0), 0);
export const noPlace = r => Object.entries(r?.photos || {}).filter(([k, p]) => p && PHOTOS[k]?.geo && !Number.isFinite(p.lat)).map(([k]) => PHOTOS[k].t);
export const oldShots = r => Object.entries(r?.photos || {}).filter(([, p]) => p && p.taken && p.at - p.taken > 12 * 36e5).map(([k]) => PHOTOS[k]?.t);
