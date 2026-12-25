// The back office: tele-calling and project staff keep leads, events, training dates and logins right.
import { html, useState } from '../vendor/preact.js';
import { useStore, store, account, list, put, patch, eventsOf, eventState, catererName, leadStatus, nameOf, setSession, newId } from './store.js';
import { Icon, Bar, Empty, Note, Seg, Find, Field, Text, Num, Sheet, Gallery, toast, fail } from './ui.js';
import { today, addDays, fmtDate, fmtTime, plural, cleanId, validId, cleanPhone, hashPassword, newPassword, uid, dayKey } from './util.js';
import { totalScore, noPlace, oldShots, SCORES, STEPS } from './flow.js';
import { ReportView, LeadTag, TYPE } from './field.js';
import { go, swap } from './router.js';

const Top = ({ title, sub, me, children }) => html`<header class="top"><div><h1>${title}</h1>${sub && html`<p class="mute">${sub}</p>`}</div>${children}${me}</header>`;
const STATE = { planned: ['', 'Planned'], running: ['free', 'In progress'], done: ['ok', 'Reported'], cancelled: ['bad', 'Cancelled'] };
const StateTag = ({ e }) => { const [c, t] = STATE[eventState(e)]; return html`<span class=${'tag ' + c}>${t}</span>`; };
const rowKeys = f => ({ tabindex: 0, onClick: f, onKeyDown: e => (e.key === 'Enter') && f() });
const ams = () => list('accounts').filter(a => a.role === 'am' && a.active !== false).sort((a, b) => a.name.localeCompare(b.name));

async function saveCsv(name, rows) {
  const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t]/.test(s) && !/^-?[\d.]+$/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
  const a = document.createElement('a'); a.href = url; a.download = `${name}-${today()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function Overview({ me }) {
  const S = useStore(), T = today(), leads = list('leads'), evs = list('events').filter(e => e.status !== 'cancelled');
  const signed = leads.filter(l => S.data.signoffs[l.id]), trained = leads.filter(l => leadStatus(l.id) === 'trained');
  const done = evs.filter(e => eventState(e) === 'done'), free = done.filter(e => e.type === 'free'), paid = done.filter(e => e.type === 'paid');
  const ran = new Set(done.map(e => e.leadId)), ranPaid = new Set(paid.map(e => e.leadId));
  const steps = [['Leads', leads.length], ['Signed off', signed.length], ['Trained', trained.length], ['First event done', leads.filter(l => ran.has(l.id)).length], ['First paid event done', leads.filter(l => ranPaid.has(l.id)).length, 1]];
  const max = Math.max(1, leads.length);
  const confirm = signed.filter(l => l.trainingDate && !l.trainingConfirmed && leadStatus(l.id) === 'signed'), added = leads.filter(l => l.fieldAdded);
  const late = evs.filter(e => e.date < T && eventState(e) === 'planned'), gaps = done.filter(e => noPlace(S.data.reports[e.id]).length), old = done.filter(e => oldShots(S.data.reports[e.id]).length);
  const paidAll = evs.filter(e => e.type === 'paid' && e.date <= T), team = ams(), here = team.filter(a => S.data.attendance[`${a.id}_${T}`]);
  const todo = [
    confirm.length && ['train', `${plural(confirm.length, 'training date')} to confirm`, confirm.map(l => l.name), 'office-caterers'],
    added.length && ['onboarding', `${plural(added.length, 'caterer')} added in the field`, added.map(l => l.name), 'office-caterers'],
    late.length && ['clock', `${plural(late.length, 'past event')} without a report`, late.map(e => e.venue), 'office-events'],
    gaps.length && ['pin', `${plural(gaps.length, 'report')} with a photo location missing`, gaps.map(e => e.venue), 'office-event-' + gaps[0].id],
    old.length && ['camera', `${plural(old.length, 'report')} with photos taken earlier`, old.map(e => e.venue), 'office-event-' + old[0].id],
  ].filter(Boolean);
  return html`<div class="page wide"><${Top} title="Back office" sub=${fmtDate(T)} me=${me}/>
    ${!team.length && html`<div style="margin-bottom:18px"><${Empty} icon="team" title="Set up your first manager"><p>Create a login for each acquisition manager, then add the leads from the tele-calling office.</p><a class="btn" href="#office-team">Create a login</a></${Empty}></div>`}
    <div class="cols"><div class="stack" style="gap:36px"><section><h2>From lead to paid event</h2><div class="drop">${steps.map(([t, n, p]) => html`<button key=${t} class=${p ? 'p' : ''} onClick=${() => go('office-caterers')}><span><b class="num">${n}</b><i style=${`height:${n / max * 78}%`}></i></span>${t}</button>`)}</div></section>
      <section class="card"><h2 style="margin-bottom:14px">Events</h2><dl class="facts"><dt>Free events reported</dt><dd class="num">${free.length} of ${evs.filter(e => e.type === 'free').length}</dd><dt>Paid events reported</dt><dd class="num">${paid.length} of ${evs.filter(e => e.type === 'paid').length}</dd><dt>Paid events covered to date</dt><dd class="num">${paidAll.length ? `${paidAll.filter(e => S.data.reports[e.id]).length} of ${paidAll.length}` : 'None due yet'}</dd><dt>Average partner score</dt><dd class="num">${done.length ? Math.round(done.reduce((n, e) => n + totalScore(S.data.reports[e.id]), 0) / done.length) + ' of 100' : 'No reports yet'}</dd></dl></section></div>
      <div class="stack" style="gap:14px"><section class="todo"><h2 style="margin-bottom:6px">Needs attention</h2><div class="stack">${todo.map(([i, t, n, to]) => html`<a class="item" key=${t} href=${'#' + to}><span class="disc red"><${Icon} n=${i}/></span><div class="g"><h3>${t}</h3><p>${n.slice(0, 3).join(', ')}${n.length > 3 ? ` and ${n.length - 3} more` : ''}</p></div><${Icon} n="right"/></a>`)}${!todo.length && html`<${Note} kind="ok" icon="check">Nothing needs your attention.</${Note}>`}</div></section>
      ${team.length > 0 && html`<a class="item" href="#office-attendance"><span class="disc ok"><${Icon} n="attendance"/></span><div class="g"><h3>${here.length} of ${plural(team.length, 'manager')} present</h3><p>${team.filter(a => !here.includes(a)).map(a => a.name).join(', ') ? 'Not marked: ' + team.filter(a => !here.includes(a)).map(a => a.name).join(', ') : 'Everyone has marked today'}</p></div><${Icon} n="right"/></a>`}</div></div></div>`;
}

export function Caterers({ me }) {
  const S = useStore(), [q, setQ] = useState(''), [st, setSt] = useState('all'), ql = q.trim().toLowerCase(), all = list('leads').sort((a, b) => a.id.localeCompare(b.id));
  const need = l => l.fieldAdded || (S.data.signoffs[l.id] && l.trainingDate && !l.trainingConfirmed && leadStatus(l.id) === 'signed');
  const show = all.filter(l => (st === 'all' || need(l)) && (!ql || `${l.id} ${l.name} ${l.address} ${l.phone}`.toLowerCase().includes(ql)));
  const csv = () => saveCsv('caterers', [['Lead ID', 'Name', 'Contact', 'Address', 'Manager', 'Stage', 'Training date', 'Confirmed', 'Events', 'Reported', 'Remarks'], ...all.map(l => { const e = eventsOf(l.id).filter(x => x.status !== 'cancelled'); return [l.id, l.name, l.phone, l.address, l.assignedTo ? nameOf(l.assignedTo) : '', { new: 'Not signed off', signed: 'Signed off', trained: 'Trained' }[leadStatus(l.id)], l.trainingDate, l.trainingConfirmed ? 'Yes' : 'No', e.length, e.filter(x => eventState(x) === 'done').length, S.data.signoffs[l.id]?.remarks]; })]);
  return html`<div class="page wide"><${Top} title="Caterers" sub=${plural(all.length, 'lead')} me=${me}/>
    <div class="row wrap" style="margin-bottom:16px"><a class="btn sm" href="#office-add"><${Icon} n="plus" s/>Add a lead</a><a class="btn alt sm" href="#office-import"><${Icon} n="upload" s/>Paste from Excel</a>${all.length > 0 && html`<button class="btn line sm" onClick=${csv}><${Icon} n="download" s/>Download</button>`}</div>
    ${all.length > 0 && html`<${Seg} label="Show" value=${st} onChange=${setSt} options=${[{ k: 'all', t: 'All', n: all.length }, { k: 'need', t: 'Needs a check', n: all.filter(need).length }]}/><div class="row" style="margin-bottom:16px"><${Find} value=${q} onChange=${setQ} label="Search name, ID, area or number"/></div>`}
    ${show.length ? html`<div class="tablewrap"><table><thead><tr><th>Caterer</th><th>Contact</th><th>Manager</th><th>Training</th><th class="r">Stage</th></tr></thead><tbody>${show.slice(0, 300).map(l => html`<tr key=${l.id} ...${rowKeys(() => go('office-caterer-' + l.id))}><td><b>${l.name}</b><small class="id">${l.id}</small></td><td>${l.phone}<small>${l.address}</small></td><td>${l.assignedTo ? nameOf(l.assignedTo) : html`<span class="mute">No manager</span>`}</td><td>${leadStatus(l.id) === 'trained' ? 'Done' : l.trainingDate ? html`${fmtDate(l.trainingDate)}<small>${l.trainingConfirmed ? 'Confirmed' : 'To confirm'}</small>` : html`<span class="mute">No date</span>`}</td><td class="r">${l.fieldAdded ? html`<span class="tag bad">Added in field</span>` : html`<${LeadTag} id=${l.id}/>`}</td></tr>`)}</tbody></table></div>${show.length > 300 && html`<p class="mute" style="margin-top:12px">Showing the first 300. Search to find the rest.</p>`}`
    : html`<${Empty} icon="list" title=${all.length ? 'No caterer matches' : 'No leads yet'}><p>${all.length ? 'Try another word, or show all.' : 'Add the leads from the tele-calling office. Paste many at once from Excel.'}</p></${Empty}>`}</div>`;
}

export function CatererEdit({ id }) {
  const S = useStore(), l = S.data.leads[id];
  const [f, set0] = useState(() => ({ id: id || '', name: l?.name || '', phone: l?.phone || '', address: l?.address || '', assignedTo: l?.assignedTo || '', trainingDate: l?.trainingDate || '', trainingConfirmed: !!l?.trainingConfirmed })), [errs, setErrs] = useState({}), [busy, setBusy] = useState(false);
  const set = p => set0(x => ({ ...x, ...p }));
  if (id && !l) return html`<div class="page"><${Bar} title="Caterer" parent="office-caterers"/><${Empty} icon="list" title="Caterer not found"/></div>`;
  const save = async () => {
    const e = {}, nid = id || cleanId(f.id);
    if (!id && !validId(nid)) e.id = 'Use letters, numbers and hyphens, like YP-L0001.'; else if (!id && S.data.leads[nid]) e.id = 'This lead ID is already used.';
    if (!f.name.trim()) e.name = 'Add the name.'; if (f.phone && cleanPhone(f.phone).length !== 10) e.phone = 'Enter a 10-digit number.';
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true); const d = { name: f.name.trim(), phone: cleanPhone(f.phone), address: f.address.trim(), assignedTo: f.assignedTo, trainingDate: f.trainingDate, trainingConfirmed: !!f.trainingDate && f.trainingConfirmed, fieldAdded: false };
    try { await (id ? patch('leads', id, d) : put('leads', nid, { ...d, createdAt: Date.now() })); toast(id ? 'Caterer updated' : 'Lead added'); swap('office-caterers'); } catch (x) { fail(x); }
    setBusy(false);
  };
  const evs = id ? eventsOf(id) : [], so = S.data.signoffs[id];
  return html`<div class="page"><${Bar} title=${id ? l.name : 'Add a lead'} sub=${id || ''} parent="office-caterers"/><div class="stack lg" style="padding-top:18px">
    ${l?.fieldAdded && html`<${Note}>${nameOf(l.addedBy)} added this caterer in the field. Check the details and save to clear this.</${Note}>`}
    ${!id && html`<${Field} id="oid" label="Unique lead ID" err=${errs.id}><${Text} id="oid" value=${f.id} onChange=${v => set({ id: v })} placeholder="YP-L0001" autocomplete="off"/></${Field}>`}
    <${Field} id="oname" label="Name of caterer or halwai" err=${errs.name}><${Text} id="oname" value=${f.name} onChange=${v => set({ name: v })} autocomplete="off"/></${Field}>
    <${Field} id="ophone" label="Contact number" err=${errs.phone}><${Text} id="ophone" type="tel" value=${f.phone} onChange=${v => set({ phone: v })} autocomplete="off"/></${Field}>
    <${Field} id="oaddr" label="Address"><${Text} id="oaddr" area rows="2" value=${f.address} onChange=${v => set({ address: v })}/></${Field}>
    <${Field} id="oam" label="Acquisition manager"><select id="oam" value=${f.assignedTo} onChange=${e => set({ assignedTo: e.target.value })}><option value="">Not assigned</option>${ams().map(a => html`<option value=${a.id}>${a.name}</option>`)}</select></${Field}>
    <${Field} id="otd" label="Training date"><${Text} id="otd" type="date" value=${f.trainingDate} onChange=${v => set({ trainingDate: v, trainingConfirmed: false })}/></${Field}>
    ${f.trainingDate && html`<label class="row" style="min-height:44px;font-weight:500"><input id="otc" type="checkbox" checked=${f.trainingConfirmed} onChange=${e => set({ trainingConfirmed: e.target.checked })} style="width:24px;min-height:24px;accent-color:#000"/>Confirmed with the caterer by phone</label>`}
    ${evs.length > 0 && html`<div><h2 class="sec" style="margin-top:4px">Event venues</h2><div class="stack">${evs.map(e => html`<a class="item" key=${e.id} href=${'#office-event-' + e.id}><div class="g"><h3>${e.venue}</h3><p>${e.id}, ${fmtDate(e.date)}</p></div><${StateTag} e=${e}/><${Icon} n="right"/></a>`)}</div></div>`}
    ${so?.kit && html`<div><h2 class="sec" style="margin-top:4px">Sign-off</h2><p class="mute" style="margin-bottom:12px">${nameOf(so.by)}, ${fmtDate(dayKey(new Date(so.at)))}${so.remarks ? `. Remarks: ${so.remarks}` : ''}</p><${Gallery} shots=${[{ t: 'Welcome kit handover', p: so.kit }]}/></div>`}
    </div><div class="foot"><button class="btn" disabled=${busy} onClick=${save}>${busy ? 'Saving…' : id ? 'Save changes' : 'Add lead'}</button></div></div>`;
}

function parsePaste(s) {
  const S = store(), seen = new Set(), by = {}; for (const a of list('accounts')) { by[a.loginId.toLowerCase()] = a.id; by[a.name.toLowerCase()] = a.id; }
  return s.split(/\r?\n/).map(r => r.split('\t').map(c => c.trim())).filter(r => r.some(Boolean)).filter((r, i) => !(i === 0 && /lead|unique|\bid\b/i.test(r[0]) && !/\d/.test(r[0]))).map(r => {
    const id = cleanId(r[0]), phone = cleanPhone(r[2]); let bad = '';
    if (!validId(id)) bad = 'Lead ID isn’t valid'; else if (seen.has(id)) bad = 'Same ID twice in this list'; else if (!r[1]) bad = 'No name'; else if (phone && phone.length !== 10) bad = 'Contact isn’t 10 digits';
    seen.add(id); return { id, name: r[1] || '', phone, address: r[3] || '', am: by[(r[4] || '').toLowerCase()] || '', amText: r[4] || '', bad, old: !!S.data.leads[id] };
  });
}
export function Import() {
  useStore(); const [t, set] = useState(''), [n, setN] = useState(-1), rows = parsePaste(t), ok = rows.filter(r => !r.bad);
  const run = async () => {
    setN(0);
    try { for (let i = 0; i < ok.length; i++) { const r = ok[i], d = { name: r.name, phone: r.phone, address: r.address, ...(r.am ? { assignedTo: r.am } : {}) }; await (r.old ? patch('leads', r.id, d) : put('leads', r.id, { assignedTo: '', trainingDate: '', ...d, createdAt: Date.now() })); setN(i + 1); if (i % 20 === 19) await new Promise(z => setTimeout(z, 800)); } toast(`${plural(ok.length, 'lead')} saved`); swap('office-caterers'); }
    catch (e) { fail(e); setN(-1); }
  };
  return html`<div class="page"><${Bar} title="Paste from Excel" parent="office-caterers"/><div class="stack lg" style="padding-top:18px"><p>Copy the cells in this column order and paste them below: lead ID, name, contact number, address, manager’s login ID. The last column is optional. IDs already in the app are updated.</p>
    <${Field} id="paste" label="Cells from Excel"><${Text} id="paste" area rows="6" value=${t} onChange=${set} placeholder=${'YP-L0001\tShri Balaji Caterers\t…'}/></${Field}>
    ${rows.length > 0 && html`<div class="stack"><p><b>${plural(ok.length, 'lead')} ready</b>${rows.length > ok.length && html`, <span style="color:var(--bad);font-weight:600">${rows.length - ok.length} to fix</span>`}</p>${[...rows.filter(r => r.bad), ...ok].slice(0, 30).map((r, i) => html`<div class="item" key=${i}><div class="g"><h3>${r.name || 'No name'}</h3><p>${r.id || 'No ID'}${r.phone && ', ' + r.phone}</p>${r.amText && !r.am && html`<p>Manager “${r.amText}” not found</p>`}</div><span class=${'tag ' + (r.bad ? 'bad' : r.old ? '' : 'ok')}>${r.bad || (r.old ? 'Update' : 'New')}</span></div>`)}${rows.length > 30 && html`<p class="mute">and ${rows.length - 30} more</p>`}</div>`}
    </div><div class="foot"><button class="btn" disabled=${!ok.length || n >= 0} onClick=${run}>${n >= 0 ? `Saving ${n} of ${ok.length}…` : ok.length ? `Save ${plural(ok.length, 'lead')}` : 'Save leads'}</button></div></div>`;
}

export function Events({ me }) {
  const S = useStore(), [ty, setTy] = useState('all'), [st, setSt] = useState('all'), [q, setQ] = useState(''), ql = q.trim().toLowerCase(), all = list('events').sort((a, b) => b.date.localeCompare(a.date));
  const show = all.filter(e => (ty === 'all' || e.type === ty) && (st === 'all' || eventState(e) === st) && (!ql || `${e.id} ${e.venue} ${e.address} ${catererName(e)} ${e.leadId}`.toLowerCase().includes(ql)));
  const csv = () => saveCsv('events', [['Event ID', 'Lead ID', 'Caterer', 'Type', 'Date', 'Venue', 'Address', 'Guests expected', 'Status', 'Stock (packs)', 'Guests planned', 'Canopy lat', 'Canopy long', ...SCORES.map(s => `${s.t} (${s.max})`), 'Total score', 'Manager', 'Photos'], ...all.map(e => { const r = S.data.reports[e.id], n = STEPS[e.type].flatMap(s => s.photos || []); return [e.id, e.leadId === 'OTHER' ? 'Others' : e.leadId, catererName(e), TYPE[e.type], e.date, e.venue, e.address, e.guests, STATE[eventState(e)][1], r?.stock, r?.guests, r?.photos?.canopy?.lat, r?.photos?.canopy?.lng, ...SCORES.map(s => r?.scores?.[s.k]), r ? totalScore(r) : '', nameOf(r?.by || e.by), r ? `${n.filter(k => r.photos?.[k]).length} of ${n.length}` : '']; })]);
  return html`<div class="page wide"><${Top} title="Events" sub=${plural(all.length, 'event')} me=${me}>${all.length > 0 && html`<button class="btn line sm" onClick=${csv}><${Icon} n="download" s/>Download</button>`}</${Top}>
    ${all.length > 0 && html`<${Seg} label="Sampling type" value=${ty} onChange=${setTy} options=${[{ k: 'all', t: 'All' }, { k: 'free', t: 'Free' }, { k: 'paid', t: 'Paid' }]}/><div class="row wrap" style="margin-bottom:16px"><div style="flex:1 1 220px;display:flex"><${Find} value=${q} onChange=${setQ} label="Search venue, caterer or ID"/></div><select id="est" aria-label="Status" style="flex:0 1 180px" value=${st} onChange=${e => setSt(e.target.value)}><option value="all">Any status</option>${Object.entries(STATE).map(([k, v]) => html`<option value=${k}>${v[1]}</option>`)}</select></div>`}
    ${show.length ? html`<div class="tablewrap"><table><thead><tr><th>Event</th><th>Caterer</th><th>Date</th><th>Type</th><th class="r">Status</th></tr></thead><tbody>${show.slice(0, 300).map(e => html`<tr key=${e.id} ...${rowKeys(() => go('office-event-' + e.id))}><td><b>${e.venue}</b><small class="id">${e.id}</small></td><td>${catererName(e)}<small>${e.guests ? e.guests + ' guests' : ''}</small></td><td>${fmtDate(e.date)}</td><td><span class=${'tag ' + e.type}>${TYPE[e.type]}</span></td><td class="r"><${StateTag} e=${e}/>${eventState(e) === 'done' && html`<small class="num">Score ${totalScore(S.data.reports[e.id])}</small>`}</td></tr>`)}</tbody></table></div>`
    : html`<${Empty} icon="events" title=${all.length ? 'No event matches' : 'No events yet'}><p>${all.length ? 'Change the search or the filters.' : 'Events appear when a manager signs off a caterer with venues.'}</p></${Empty}>`}</div>`;
}

export function EventEdit({ id }) {
  const S = useStore(), e = S.data.events[id], r = S.data.reports[id], [ask, setAsk] = useState(false), [busy, setBusy] = useState(false), [errs, setErrs] = useState({});
  const [f, set0] = useState(() => ({ venue: e?.venue || '', address: e?.address || '', guests: e?.guests ?? '', date: e?.date || '', type: e?.type || 'free' })), set = p => set0(x => ({ ...x, ...p }));
  if (!e) return html`<div class="page"><${Bar} title="Event" parent="office-events"/><${Empty} icon="events" title="Event not found"/></div>`;
  const ev = { ...e, id }, act = async (fn, msg) => { setBusy(true); try { await fn(); toast(msg); } catch (x) { fail(x); } setBusy(false); };
  const save = () => { const x = {}; if (!f.venue.trim()) x.venue = 'Add the venue name.'; if (!f.date) x.date = 'Pick the date.'; setErrs(x); if (!Object.keys(x).length) act(() => patch('events', id, { ...f, venue: f.venue.trim(), address: f.address.trim() }), 'Event updated'); };
  const gaps = r ? noPlace(r) : [], old = r ? oldShots(r) : [];
  return html`<div class="page"><${Bar} title=${e.venue} sub=${`${id}, ${catererName(ev)}`} parent="office-events"><${StateTag} e=${ev}/></${Bar}><div class="stack lg" style="padding-top:18px">
    ${gaps.length > 0 && html`<${Note} kind="bad" icon="pin">No location on: ${gaps.join(', ')}.</${Note}>`}
    ${old.length > 0 && html`<${Note} kind="bad" icon="camera">Taken more than 12 hours before being added: ${old.join(', ')}.</${Note}>`}
    <section class="card stack lg"><h2 style="font-size:25px;letter-spacing:-.032em">Event details</h2>
      <${Field} id="ev" label="Venue name" err=${errs.venue}><${Text} id="ev" value=${f.venue} onChange=${v => set({ venue: v })} autocomplete="off"/></${Field}><${Field} id="ea" label="Venue address"><${Text} id="ea" area rows="2" value=${f.address} onChange=${v => set({ address: v })}/></${Field}>
      <div class="two"><${Field} id="eg" label="Guests expected"><${Num} id="eg" value=${f.guests} max=${5} onChange=${v => set({ guests: v })}/></${Field}><${Field} id="ed" label="Event date" err=${errs.date}><${Text} id="ed" type="date" value=${f.date} onChange=${v => set({ date: v })}/></${Field}></div>
      ${!r && html`<div class="field"><span class="lab">Sampling type</span><${Seg} label="Sampling type" value=${f.type} onChange=${k => set({ type: k })} options=${[{ k: 'free', t: 'Free' }, { k: 'paid', t: 'Paid' }]}/></div>`}
      <div class="row wrap"><button class="btn" disabled=${busy} onClick=${save}>Save changes</button>${e.status === 'cancelled' ? html`<button class="btn line" disabled=${busy} onClick=${() => act(() => patch('events', id, { status: 'planned' }), 'Event is back on')}>Restore event</button>` : !r && html`<button class="btn line" onClick=${() => setAsk(true)}>Cancel event</button>`}</div></section>
    <div class="row"><h2 style="font-size:25px;letter-spacing:-.032em;flex:1">Report</h2>${r?.status === 'submitted' && html`<button class="btn line sm" disabled=${busy} onClick=${() => act(() => patch('reports', id, { status: 'draft', updatedAt: Date.now() }), 'Sent back to the manager')}><${Icon} n="refresh" s/>Send back to edit</button>`}</div>
    <${ReportView} id=${id}/></div>
    ${ask && html`<${Sheet} title="Cancel this event?" onClose=${() => setAsk(false)}><p style="margin-bottom:18px">${e.venue} on ${fmtDate(e.date)} will leave the manager’s list. You can restore it later.</p><div class="row wrap"><button class="btn red" onClick=${() => { setAsk(false); act(() => patch('events', id, { status: 'cancelled' }), 'Event cancelled'); }}>Cancel event</button><button class="btn line" onClick=${() => setAsk(false)}>Keep event</button></div></${Sheet}>`}</div>`;
}

export function AttendanceLog({ me }) {
  const S = useStore(), [d, set] = useState(today()), team = ams(), got = a => S.data.attendance[`${a.id}_${d}`];
  return html`<div class="page wide"><${Top} title="Attendance" sub=${team.length ? `${team.filter(got).length} of ${team.length} present` : ''} me=${me}/>
    <div class="row" style="margin-bottom:18px"><button class="icon" aria-label="Previous day" onClick=${() => set(addDays(d, -1))}><${Icon} n="back"/></button><div style="flex:1;max-width:240px"><${Text} id="aday" type="date" aria-label="Day" max=${today()} value=${d} onChange=${v => v && set(v)}/></div><button class="icon" aria-label="Next day" disabled=${d >= today()} style=${`transform:scaleX(-1);${d >= today() ? 'opacity:.3' : ''}`} onClick=${() => set(addDays(d, 1))}><${Icon} n="back"/></button></div>
    ${team.filter(got).length > 0 && html`<${Gallery} shots=${team.filter(got).map(a => ({ t: `${a.name}, ${fmtTime(got(a).at)}`, p: got(a).photo, geo: true }))}/>`}
    ${team.some(a => !got(a)) && html`<h2 class="sec">Not marked</h2><div class="stack">${team.filter(a => !got(a)).map(a => html`<div class="item" key=${a.id}><span class="disc red"><${Icon} n="user"/></span><div class="g"><h3>${a.name}</h3><p>${a.loginId}</p></div></div>`)}</div>`}
    ${!team.length && html`<${Empty} icon="team" title="No managers yet"><p>Create logins in Team and their attendance will show here.</p></${Empty}>`}</div>`;
}

export function Team({ me }) {
  const S = useStore(), self = account(), [add, setAdd] = useState(null), [code, setCode] = useState(null), [act, setAct] = useState(null), [errs, setErrs] = useState({}), [busy, setBusy] = useState(false);
  const all = list('accounts').sort((a, b) => (a.active === false) - (b.active === false) || a.role.localeCompare(b.role) || a.name.localeCompare(b.name));
  const secret = async () => { const pass = newPassword(), salt = uid(); return { pass, salt, hash: await hashPassword(pass, salt) }; };
  const create = async () => {
    const e = {}, lid = cleanId(add.loginId); if (!add.name.trim()) e.name = 'Add the name.'; if (lid.length < 3) e.lid = 'Use at least 3 letters or numbers.'; else if (all.some(a => a.loginId === lid)) e.lid = 'This login ID is taken.';
    setErrs(e); if (Object.keys(e).length) return; setBusy(true);
    try { const s = await secret(); await put('accounts', newId(), { name: add.name.trim(), loginId: lid, role: add.role, active: true, salt: s.salt, hash: s.hash, createdAt: Date.now() }); setAdd(null); setCode({ name: add.name.trim(), lid, pass: s.pass }); } catch (x) { fail(x); } setBusy(false);
  };
  const reset = async a => { setBusy(true); try { const s = await secret(); await patch('accounts', a.id, { salt: s.salt, hash: s.hash }); setAct(null); setCode({ name: a.name, lid: a.loginId, pass: s.pass }); } catch (x) { fail(x); } setBusy(false); };
  const flip = async a => { try { await patch('accounts', a.id, { active: a.active === false }); setAct(null); toast(a.active === false ? 'Login switched on' : 'Login switched off'); } catch (x) { fail(x); } };
  const n = all.filter(a => a.role === 'am').length;
  return html`<div class="page wide"><${Top} title="Team" sub=${plural(all.filter(a => a.active !== false).length, 'active login')} me=${me}/>
    <button class="btn" onClick=${() => { setErrs({}); setAdd({ name: '', loginId: 'AM' + String(n + 1).padStart(2, '0'), role: 'am' }); }}><${Icon} n="plus"/>Create a login</button>
    <div class="stack" style="margin-top:14px">${all.map(a => html`<button class="item" key=${a.id} onClick=${() => setAct(a)} style=${a.active === false ? 'opacity:.65' : ''}><span class=${'disc ' + (a.role === 'am' ? '' : 'red')}><${Icon} n="user"/></span><div class="g"><h3>${a.name}</h3><p>Login ID ${a.loginId}</p></div><span class="tag">${a.active === false ? 'Off' : a.role === 'am' ? 'Manager' : 'Back office'}</span><${Icon} n="right"/></button>`)}
    ${!all.length && html`<${Empty} icon="team" title="No logins yet"><p>Create one for each acquisition manager and for the tele-calling office.</p></${Empty}>`}</div>
    ${add && html`<${Sheet} title="Create a login" onClose=${() => setAdd(null)}><div class="stack lg"><${Field} id="tn" label="Name" err=${errs.name}><${Text} id="tn" value=${add.name} onChange=${v => setAdd(x => ({ ...x, name: v }))} autocomplete="off"/></${Field}><${Field} id="tl" label="Login ID" err=${errs.lid}><${Text} id="tl" value=${add.loginId} onChange=${v => setAdd(x => ({ ...x, loginId: v }))} autocomplete="off"/></${Field}><div class="field"><span class="lab">Opens</span><${Seg} label="Opens" value=${add.role} onChange=${k => setAdd(x => ({ ...x, role: k }))} options=${[{ k: 'am', t: 'Manager app' }, { k: 'office', t: 'Back office' }]}/></div><button class="btn full" disabled=${busy} onClick=${create}>${busy ? 'Creating…' : 'Create login'}</button></div></${Sheet}>`}
    ${code && html`<${Sheet} title=${`Login for ${code.name}`} onClose=${() => setCode(null)}><div class="stack"><p>Send these to ${code.name}. The password is shown only now; you can make a new one any time.</p><div class="code"><div style="flex:1"><p class="small mute">Login ID</p><b>${code.lid}</b></div></div><div class="code"><div style="flex:1"><p class="small mute">Password</p><b>${code.pass}</b></div></div><button class="btn full" onClick=${async () => { try { await navigator.clipboard.writeText(`YiPPee! Shaadi app\nLogin ID: ${code.lid}\nPassword: ${code.pass}`); toast('Copied'); } catch { toast('Copying isn’t allowed here. Select the text instead.', true); } }}><${Icon} n="copy"/>Copy both</button></div></${Sheet}>`}
    ${act && html`<${Sheet} title=${act.name} onClose=${() => setAct(null)}><div class="stack">${(S.owner || S.mode === 'demo') && act.active !== false && html`<button class="btn full" onClick=${() => { const a = act; setAct(null); setSession({ id: a.id, owner: true, hash: a.hash, demo: S.mode === 'demo' }); go(a.role === 'am' ? 'attendance' : 'office'); }}><${Icon} n="swap"/>Open the app as ${act.name}</button>`}${S.mode !== 'demo' && html`<button class="btn alt full" disabled=${busy} onClick=${() => reset(act)}>Make a new password</button>`}${act.id !== self?.id && html`<button class="btn line full" onClick=${() => flip(act)}>${act.active === false ? 'Switch login on' : 'Switch login off'}</button>`}</div></${Sheet}>`}</div>`;
}
