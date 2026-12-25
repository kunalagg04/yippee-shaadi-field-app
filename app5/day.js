// An AM's day: every check-in, activity photo, event, sign-off and training, in time order, on a map.
// It is worked out from the records each time, so it is always up to date and nobody has to submit it.
import { html, useState, useEffect, useRef } from '../vendor/preact.js';
import { useStore, store, account, list, put, patch, catererName, photoSrc, useDraft, dropDraft, newId } from './store.js';
import { Icon, Bar, Empty, Note, Field, Text, Sheet, Shot, CameraButton, Picker, PlaceSheet, toast, fail } from './ui.js';
import { today, addDays, fmtDate, fmtTime, plural, initials } from './util.js';
import { swap } from './router.js';
import { STREETS } from './config.js';

export const GOAL = 5;
export const seen = { day: '' }; // the date an admin was last looking at
export const TAGS = [
  { k: 'meet', t: 'Caterer meet', who: true },
  { k: 'call', t: 'Tele-calling' },
  { k: 'visit', t: 'Venue visit' },
  { k: 'stock', t: 'Stock or kit' },
  { k: 'travel', t: 'Travelling' },
  { k: 'other', t: 'Something else' },
];
const AUTO = { in: 'Check-in', event: 'Event', signoff: 'Sign-off', training: 'Training' };
const tagName = k => TAGS.find(t => t.k === k)?.t || AUTO[k] || 'Activity';
const placed = p => p && Number.isFinite(p.lat) && Number.isFinite(p.lng);
const onDay = (ms, key) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` === key; };
const when = (p, at) => p?.taken && Math.abs((p.at || at) - p.taken) < 432e5 ? p.taken : at;

export function dayStops(who, day) {
  const D = store().data, out = [], a = D.attendance[`${who}_${day}`];
  const add = (k, id, photo, at, title, more) => out.push({ k, id, photo, at: when(photo, at), title, ...more });
  if (a) add('in', 'in', a.photo, a.at, 'Checked in', { col: 'attendance', doc: `${who}_${day}` });
  for (const m of list('moments')) if (m.acc === who && m.date === day) add(m.tag, m.id, m.photo, m.at, m.leadId && D.leads[m.leadId] ? D.leads[m.leadId].name : tagName(m.tag), { note: m.note, col: 'moments', doc: m.id });
  // An event, sign-off or training counts once, however many photos it has.
  for (const r of list('reports')) { const p = r.photos?.attendance; if (r.by === who && p && onDay(p.taken || p.at, day)) { const e = D.events[r.id]; add('event', r.id, p, p.at, e?.venue || r.id, { note: `${e?.type === 'paid' ? 'Paid' : 'Free'} event, ${catererName(e)}`, href: 'report-' + r.id, paid: e?.type === 'paid' }); } }
  for (const s of list('signoffs')) if (s.by === who && s.kit && onDay(s.at, day)) add('signoff', s.id, s.kit, s.at, D.leads[s.id]?.name || s.id, { href: 'lead-' + s.id });
  for (const t of list('trainings')) if (t.by === who && t.date === day) { const n = Object.values(t.attendees || {}).filter(v => v === 'Y').length; add('training', t.id, t.photos?.stall, t.at, `${plural(n, 'caterer')} trained`, { href: 'trained-' + t.id }); }
  return out.sort((x, y) => x.at - y.at).map((s, i) => ({ ...s, n: i + 1 }));
}
const km = (a, b) => { const r = Math.PI / 180, s = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(s)); };
export const distance = stops => { const p = stops.filter(s => placed(s.photo)).map(s => s.photo); return p.slice(1).reduce((n, x, i) => n + km(p[i], x), 0); };
const kmText = n => n < 10 ? (Math.round(n * 10) / 10) + ' km' : Math.round(n) + ' km';
// Photos less than 45 minutes apart belong to one spell. Five photos in one or two spells is a rush, not a day in the field.
export const spells = stops => stops.reduce((n, s, i) => n + (!i || s.at - stops[i - 1].at > 27e5 ? 1 : 0), 0);
export const bunched = stops => stops.length >= GOAL && spells(stops) < 3;
export const tally = stops => {
  const c = {}; for (const s of stops) if (s.k !== 'in') c[s.k] = (c[s.k] || 0) + 1;
  const t = Object.entries(c).map(([k, n]) => k === 'call' || k === 'travel' ? tagName(k).toLowerCase() + (n > 1 ? ` ${n} times` : '') : k === 'other' ? `${n} other` : plural(n, k === 'stock' ? 'stock or kit run' : tagName(k).toLowerCase())).join(', ');
  return t && t[0].toUpperCase() + t.slice(1);
};
const ago = ms => { const m = Math.max(0, Math.round((Date.now() - ms) / 6e4)); return m < 60 ? plural(m, 'minute') : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : plural(m / 60, 'hour'); };

/* Map. Stops are drawn to scale; streets sit behind them where the page may load a street map. */
const X = lng => (lng + 180) / 360 * 256, Y = lat => { const s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256; };
export function RouteMap({ points, route, onPick, tall }) {
  const box = useRef(), [w, setW] = useState(0), h = tall ? 340 : 280;
  useEffect(() => { const ro = new ResizeObserver(() => setW(box.current?.clientWidth || 0)); ro.observe(box.current); return () => ro.disconnect(); }, []);
  const pts = points.filter(p => placed(p.photo));
  if (!pts.length) return html`<div ref=${box} hidden></div>`;
  const xs = pts.map(p => X(p.photo.lng)), ys = pts.map(p => Y(p.photo.lat)), mid = a => (Math.min(...a) + Math.max(...a)) / 2, span = a => Math.max(...a) - Math.min(...a);
  const z = Math.min(15.5, Math.max(3, Math.log2(Math.min((w - 90) / (span(xs) || 1e-9), (h - 110) / (span(ys) || 1e-9))))), k = 2 ** z, cx = mid(xs) * k, cy = mid(ys) * k - 6;
  const at = pts.map((p, i) => ({ p, x: xs[i] * k - cx + w / 2, y: ys[i] * k - cy + h / 2 }));
  // Stops that would sit on top of each other share one pin.
  const pins = []; for (const a of at) { const q = pins.find(b => Math.hypot(b.x - a.x, b.y - a.y) < 34); q ? q.all.push(a.p) : pins.push({ x: a.x, y: a.y, all: [a.p] }); }
  const label = all => { const n = all.map(p => p.pin ?? p.n); if (n.length === 1) return n[0]; if (typeof n[0] === 'string') return n.length > 2 ? `${n[0]} +${n.length - 1}` : n.join(' '); return n.every((v, i) => !i || v === n[i - 1] + 1) ? `${n[0]}–${n[n.length - 1]}` : n.length > 3 ? `${n[0]} +${n.length - 1}` : n.join(', '); };
  const tz = Math.min(18, Math.round(z)), size = 256 * 2 ** (z - tz), tiles = [], r = 2 ** (tz);
  if (STREETS && w) for (let i = Math.floor((cx - w / 2) / size); i <= Math.floor((cx + w / 2) / size); i++) for (let j = Math.floor((cy - h / 2) / size); j <= Math.floor((cy + h / 2) / size); j++) if (j >= 0 && j < r && i >= 0 && i < r) tiles.push([i, j]);
  const perKm = 256 * k / (40075 * Math.cos(pts[0].photo.lat * Math.PI / 180)), bar = [0.1, 0.25, 0.5, 1, 2, 5, 10, 20, 50, 100].filter(v => v * perKm < w * .34).pop() || 0.1;
  const line = route && at.length > 1 ? 'M' + at.map(a => `${a.x.toFixed(1)} ${a.y.toFixed(1)}`).join('L') : '';
  return html`<div class=${'map' + (STREETS ? '' : ' plain')} ref=${box} style=${`height:${h}px`}>
    ${w > 0 && html`${tiles.map(([i, j]) => html`<img key=${`${tz}/${i}/${j}`} class="tile" alt="" src=${`https://tile.openstreetmap.org/${tz}/${i}/${j}.png`} style=${`left:${(i * size - cx + w / 2).toFixed(1)}px;top:${(j * size - cy + h / 2).toFixed(1)}px;width:${(size + .6).toFixed(1)}px;height:${(size + .6).toFixed(1)}px`} onError=${e => e.target.remove()}/>`)}
    ${line && html`<svg width=${w} height=${h} aria-hidden="true"><path d=${line} stroke="#fff" stroke-width="8"/><path d=${line} stroke="var(--orange)" stroke-width="4"/></svg>`}
    ${pins.map((q, i) => html`<button type="button" key=${i} class="pin" style=${`left:${q.x.toFixed(1)}px;top:${q.y.toFixed(1)}px`} aria-label=${q.all.map(p => `${p.n ? 'Stop ' + p.n + ', ' : ''}${p.title}`).join('; ')} onClick=${() => onPick?.(q.all[0])}>${label(q.all)}</button>`)}
    <div class="scale num"><i style=${`width:${(bar * perKm).toFixed(0)}px`}></i>${bar < 1 ? bar * 1000 + ' m' : bar + ' km'}</div>
    ${STREETS && html`<a class="osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>`}`}</div>`;
}
const routeUrl = stops => 'https://www.google.com/maps/dir/' + stops.filter(s => placed(s.photo)).slice(0, 10).map(s => `${+s.photo.lat},${+s.photo.lng}`).join('/');

export const Progress = ({ stops }) => html`<div class="prog"><p><b class="num">${stops.length}</b> ${stops.length > GOAL ? `photos, ${GOAL} needed` : `of ${GOAL} photos`}</p><div class="slots" aria-hidden="true">${Array.from({ length: Math.max(GOAL, stops.length) }, (_, i) => html`<i key=${i} class=${i < stops.length ? 'on' : ''}></i>`)}</div></div>`;

export function DayBody({ stops, admin, mine }) {
  const [open, setOpen] = useState(null), [fix, setFix] = useState(null);
  const located = stops.filter(s => placed(s.photo)), far = distance(stops), lost = stops.length - located.length, first = stops[0], last = stops[stops.length - 1];
  const show = s => { setOpen(s); }, src = s => photoSrc(s.photo);
  if (!stops.length) return html`<${Empty} icon="pin" title="No photos this day"><p>${admin ? 'Nothing was recorded.' : 'There’s nothing recorded for this day.'}</p></${Empty}>`;
  return html`<div class="figs plain num"><div><dt>between stops</dt><dd>${located.length > 1 ? kmText(far) : '–'}</dd></div><div><dt>first to last photo</dt><dd>${stops.length > 1 ? html`${Math.floor((last.at - first.at) / 36e5)}<small> h</small> ${Math.round((last.at - first.at) / 6e4) % 60}<small> min</small>` : '–'}</dd></div></div>
    ${tally(stops) && html`<p class="tally">${tally(stops)}</p>`}
    ${located.length > 0 ? html`<${RouteMap} points=${stops} route onPick=${show}/><p class="small mute mapnote">${located.length > 1 ? 'Lines join the stops in order. They aren’t the road taken.' : 'The route appears after the second photo.'}${lost > 0 ? ` ${plural(lost, 'photo')} without a location.` : ''} ${located.length > 1 && html`<a href=${routeUrl(stops)} target="_blank" rel="noopener">Open in Google Maps</a>`}</p>` : html`<div style="margin-top:18px"><${Note} icon="pin">These photos have no location, so there’s no map yet.</${Note}></div>`}
    <ol class="line">${stops.map(s => html`<li key=${s.id}><button type="button" class="pic" aria-label=${`Open photo: ${s.title}`} onClick=${() => show(s)}>${src(s) && html`<img src=${src(s)} alt="" loading="lazy"/>`}<b class="num">${s.n}</b></button>
      <div class="g"><p class="num t">${fmtTime(s.at)}<span class=${'tag' + (s.k === 'event' ? s.paid ? ' paid' : ' free' : '')}>${tagName(s.k)}</span></p><h3>${s.title}</h3>${s.note && html`<p class="mute">${s.note}</p>`}
      ${!placed(s.photo) && (mine && s.col ? html`<button type="button" class="loc miss" onClick=${() => setFix(s)}><${Icon} n="pin" s/>Add location</button>` : html`<p class="nolo">No location</p>`)}</div></li>`)}</ol>
    ${open && html`<${Sheet} cls="photo" title=${open.title} onClose=${() => setOpen(null)}>${src(open) && html`<img src=${src(open)} alt=${open.title}/>`}<p style="margin-top:14px"><b>${tagName(open.k)}</b>, ${fmtTime(open.at)}</p>${open.note && html`<p>${open.note}</p>`}${placed(open.photo) && html`<p><a target="_blank" rel="noopener" href=${`https://www.google.com/maps?q=${+open.photo.lat},${+open.photo.lng}`}>${open.photo.lat}, ${open.photo.lng}</a></p>`}${open.href && html`<p style="margin-top:14px"><a class="btn line sm" href=${'#' + (admin ? open.k === 'event' ? 'office-event-' + open.id : open.k === 'signoff' ? 'office-caterer-' + open.id : '' : open.href)} hidden=${admin && open.k === 'training'}>Open full record</a></p>`}</${Sheet}>`}
    ${fix && html`<${PlaceSheet} photo=${fix.photo} onClose=${() => setFix(null)} onSave=${p => { const s = fix; setFix(null); patch(s.col, s.doc, { photo: p }).then(() => toast('Location added')).catch(fail); }}/>`}`;
}

/* The AM's own live day, inside the Attendance tab */
export function LiveDay() {
  const S = useStore(), me = account(), T = today(), stops = dayStops(me.id, T), left = GOAL - stops.length, last = stops[stops.length - 1], [, tick] = useState(0), [busy, setBusy] = useState(false), [wait, setWait] = useDraft('moment-' + T, () => ({ photo: null }));
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 6e4); return () => clearInterval(t); }, []);
  const got = photo => { setWait({ photo, tag: '', note: '', leadId: '' }); location.hash = 'moment'; };
  return html`<section class="stack" style="margin-top:34px;gap:16px"><h2 class="sec" style="margin:0">Your day</h2><${Progress} stops=${stops}/>
    <p class="mute" style="margin-top:-4px">${left <= 0 ? 'You’ve reached today’s five. You can keep adding.' : `${left} more to go. ${last && Date.now() - last.at > 72e5 ? `Your last photo was ${ago(last.at)} ago.` : 'Spread them through the day, one for each thing you do.'}`}</p>
    ${wait.photo ? html`<a class="btn full" href="#moment"><${Icon} n="edit"/>Finish your last photo</a>` : html`<${CameraButton} onBusy=${setBusy} onPhoto=${got}>${busy ? 'Saving photo…' : 'Add a photo'}</${CameraButton}>`}
    ${stops.length > 0 && html`<div><${DayBody} stops=${stops} mine/></div>`}</section>`;
}
export function Moment() {
  const S = useStore(), me = account(), T = today(), key = 'moment-' + T, [f, set] = useDraft(key, () => ({ photo: null, tag: '', note: '', leadId: '' })), [err, setErr] = useState({}), [busy, setBusy] = useState(false), t = TAGS.find(x => x.k === f.tag);
  const save = async () => {
    const e = {}; if (!f.photo) e.photo = 1; if (!f.tag) e.tag = 'Choose what you were doing.'; setErr(e); if (Object.keys(e).length) return;
    setBusy(true);
    try { await put('moments', newId(), { acc: me.id, date: T, at: Date.now(), photo: f.photo, tag: f.tag, note: f.note.trim(), leadId: t.who ? f.leadId || '' : '' }); dropDraft(key); toast('Added to your day'); swap('attendance'); } catch (x) { fail(x); setBusy(false); }
  };
  const leads = list('leads').sort((a, b) => (b.assignedTo === me.id) - (a.assignedTo === me.id) || a.id.localeCompare(b.id)).map(l => ({ k: l.id, t: `${l.id} · ${l.name}`, sub: l.address }));
  return html`<div class="page"><${Bar} title="Add to your day" sub=${fmtDate(T)} parent="attendance"/><div class="stack lg" style="padding-top:18px">
    <${Shot} id="mo" big geo label="What you’re doing" value=${f.photo} err=${err.photo} onChange=${p => set({ photo: p })}/>
    <div class=${'field' + (err.tag ? ' bad' : '')} id="f-tag"><span class="lab">What was this?</span><div class="chips" role="group" aria-label="What was this?">${TAGS.map(x => html`<button type="button" key=${x.k} aria-pressed=${f.tag === x.k} onClick=${() => { setErr({}); set({ tag: x.k }); }}>${x.t}</button>`)}</div>${err.tag && html`<div class="err">${err.tag}</div>`}</div>
    ${t?.who && html`<${Field} id="mlead" label="Which caterer? (optional)"><${Picker} id="mlead" title="Choose the caterer" value=${f.leadId} placeholder="Choose from the list" options=${leads} onPick=${k => set({ leadId: k })}/></${Field}>`}
    <${Field} id="mnote" label="Short note (optional)"><${Text} id="mnote" value=${f.note} maxlength="120" placeholder="Met the owner, will confirm dates tomorrow" onChange=${v => set({ note: v })} autocomplete="off"/></${Field}></div>
    <div class="foot"><button class="btn" disabled=${busy || !f.photo} onClick=${save}>${busy ? 'Saving…' : 'Add to my day'}</button></div></div>`;
}

const lines = (name, day, stops) => `${name}, ${fmtDate(day)}\n${plural(stops.length, 'photo')}${tally(stops) ? ': ' + tally(stops) : ''}\n${kmText(distance(stops))} between stops\n` + stops.map(s => `${fmtTime(s.at)}  ${tagName(s.k)}${s.title !== tagName(s.k) && s.k !== 'in' ? ': ' + s.title : ''}${s.note ? ' (' + s.note + ')' : ''}`).join('\n');
export function DayPage({ who, day, admin }) {
  if (admin) seen.day = day;
  const S = useStore(), a = S.data.accounts[who], stops = dayStops(who, day), T = today(), base = admin ? `office-day-${who}-` : 'day-', go = n => swap(base + addDays(day, n));
  const copy = async () => { try { await navigator.clipboard.writeText(lines(a?.name || 'AM', day, stops)); toast('Summary copied'); } catch { toast('Copying isn’t allowed here.', true); } };
  return html`<div class="page"><${Bar} title=${fmtDate(day)} sub=${admin ? a?.name || 'AM' : day === T ? 'Your day so far' : 'Your day'} parent=${admin ? 'office-attendance' : 'attendance'}><button class="icon" aria-label="Previous day" onClick=${() => go(-1)}><span class="flip"><${Icon} n="right"/></span></button><button class="icon" aria-label="Next day" disabled=${day >= T} style=${day >= T ? 'opacity:.3' : ''} onClick=${() => go(1)}><${Icon} n="right"/></button></${Bar}>
    <div style="padding-top:22px">${stops.length > 0 && html`<${Progress} stops=${stops}/>`}
    ${admin && bunched(stops) && html`<div style="margin-top:18px"><${Note} kind="bad" icon="clock">These ${stops.length} photos were taken in ${spells(stops) === 1 ? 'one short spell' : 'only two short spells'}, not through the day.</${Note}></div>`}
    <${DayBody} stops=${stops} admin=${admin} mine=${!admin}/>
    ${stops.length > 0 && html`<button class="btn line full" style="margin-top:26px" onClick=${copy}><${Icon} n="copy"/>Copy summary for WhatsApp</button>`}</div></div>`;
}

/* Admin: everyone's day on one screen */
export function TeamDay({ team, day }) {
  useStore(); const rows = team.map(a => { const stops = dayStops(a.id, day), at = stops.filter(s => placed(s.photo)).pop(); return { a, stops, at }; });
  const pts = rows.filter(r => r.at).map(r => ({ photo: r.at.photo, title: `${r.a.name}, ${fmtTime(r.at.at)}`, pin: initials(r.a.name), id: r.a.id }));
  return html`${pts.length > 0 && html`<h2 class="sec" style="margin-top:8px">${day === today() ? 'Where they were last' : 'Last stop of the day'}</h2><${RouteMap} points=${pts} tall onPick=${p => { location.hash = `office-day-${p.id}-${day}`; }}/>`}
    <h2 class="sec">Each AM’s day</h2><div class="stack">${rows.sort((x, y) => y.stops.length - x.stops.length).map(({ a, stops }) => html`<a class="item" key=${a.id} href=${`#office-day-${a.id}-${day}`}><span class=${'disc count num' + (stops.length >= GOAL ? ' ok' : stops.length ? '' : ' red')}>${stops.length}<small>of ${GOAL}</small></span><div class="g"><h3>${a.name}</h3><p>${stops.length ? tally(stops) || 'Checked in only' : 'Not checked in'}</p>${stops.length > 1 && html`<p class="num">${fmtTime(stops[0].at)} to ${fmtTime(stops[stops.length - 1].at)}, ${kmText(distance(stops))}</p>`}${bunched(stops) && html`<p style="color:var(--bad);font-weight:600">Photos taken in a rush</p>`}</div><${Icon} n="right"/></a>`)}</div>`;
}
