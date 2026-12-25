// What an acquisition manager sees: the four tabs and the forms behind them.
import { html, useState, useEffect, useRef } from '../vendor/preact.js';
import { useStore, store, account, list, put, patch, photoSrc, eventsOf, eventState, catererName, leadStatus, useDraft, readDraft, writeDraft, dropDraft, nameOf, newId } from './store.js';
import { Icon, Bar, Empty, Note, Seg, Find, Field, Text, Num, YesNo, Picker, Shot, Gallery, Hero, Tabs, LocationNote, toast, fail, toError } from './ui.js';
import { today, addDays, fmtDate, dayBits, fmtTime, months, monthLabel, plural, cleanId, validId, cleanPhone, nextEventId, walkInId, clone, dayKey } from './util.js';
import { PHOTOS, SCORES, STEPS, TRAIN_PHOTOS, stepState, progress, totalScore } from './flow.js';
import { go, swap } from './router.js';
import { LiveDay, dayStops } from './day.js';

export const TYPE = { free: 'Free', paid: 'Paid' };
const LEAD_TAG = { new: ['', 'Not signed off'], signed: ['free', 'Signed off'], trained: ['ok', 'Trained'] };
export const LeadTag = ({ id }) => { const [c, t] = LEAD_TAG[leadStatus(id)]; return html`<span class=${'tag ' + c}>${t}</span>`; };
const leadOpts = f => list('leads').filter(f || (() => true)).sort((a, b) => a.id.localeCompare(b.id)).map(l => ({ k: l.id, t: `${l.id} · ${l.name}`, sub: l.address }));

export function EventItem({ e }) {
  const b = dayBits(e.date), st = eventState(e), r = store().data.reports[e.id], pr = r && progress(e.type, r);
  return html`<a class="item" href=${'#report-' + e.id}><div class=${'date ' + e.type}><b>${b.d}</b>${b.m}</div><div class="g"><h3>${e.venue}</h3><p>${catererName(e)}</p><p><span class="id">${e.id}</span></p>
    ${st === 'running' && html`<div class="meter" role="img" aria-label=${pr.pct + '% filled'}><i style=${`width:${pr.pct}%`}></i></div>`}</div>
    ${st === 'done' ? html`<div class="pts num">${totalScore(r)}<small>of 100</small></div>` : st === 'running' ? html`<span class="tag num">${pr.done} of ${pr.all}</span>` : html`<${Icon} n="right"/>`}</a>`;
}

/* Attendance */
export function Attendance({ me }) {
  const S = useStore(), acc = account(), T = today(), id = `${acc.id}_${T}`, mine = S.data.attendance[id];
  const [shot, set] = useDraft('attendance-' + T, () => ({ photo: null })), [busy, setBusy] = useState(false), [redo, setRedo] = useState(false);
  const mark = async () => { setBusy(true); try { await put('attendance', id, { acc: acc.id, date: T, at: Date.now(), photo: shot.photo }); dropDraft('attendance-' + T); set({ photo: null }); dropDraft('attendance-' + T); setRedo(false); toast('Attendance marked'); } catch (e) { fail(e); } setBusy(false); };
  const evs = list('events').filter(e => e.status !== 'cancelled' && (e.by === acc.id || S.data.leads[e.leadId]?.assignedTo === acc.id));
  const run = evs.filter(e => eventState(e) === 'running'), now = evs.filter(e => e.date === T && eventState(e) === 'planned');
  const late = evs.filter(e => e.date < T && eventState(e) === 'planned');
  const train = list('leads').filter(l => l.trainingDate && l.trainingDate <= T && leadStatus(l.id) === 'signed' && (l.assignedTo === acc.id || S.data.signoffs[l.id]?.by === acc.id));
  const idle = !run.length && !now.length && !train.length && !late.length;
  const first = acc.name.split(' ')[0], prev = [1, 2, 3, 4, 5, 6].map(n => { const k = addDays(T, -n); return { k, n: dayStops(acc.id, k).length }; }).find(d => d.n);
  return html`<div class="page"><${Hero} title="Attendance" sub=${`${first}, ${fmtDate(T)}`} me=${me}>
      <div class="week">${[6, 5, 4, 3, 2, 1, 0].map(n => { const k = addDays(T, -n), b = dayBits(k), on = S.data.attendance[`${acc.id}_${k}`]; return html`<div key=${k} class=${(on ? 'in' : '') + (n ? '' : ' today')}><a href=${'#day-' + k} aria-label=${`${fmtDate(k)}: ${on ? 'present' : 'not marked'}. See this day`}>${b.w}<b>${b.d}</b></a></div>`; })}</div></${Hero}>
    <${LocationNote}/>
    <section class="stack" style="padding-top:28px">
      ${mine && !redo ? html`<div class="present"><img src=${photoSrc(mine.photo)} alt="Your check-in photo"/><div><h2 style="font-size:25px;letter-spacing:-.032em">You’re marked present</h2><p class="mute">Checked in at ${fmtTime(mine.at)}</p></div></div>`
      : html`<div><h2 style="font-size:25px;letter-spacing:-.032em">Mark today’s attendance</h2><p class="mute" style="margin-top:4px">Take a photo of yourself where you are working today.</p></div>
        <${Shot} id="att" label="Your photo" big selfie value=${shot.photo} onChange=${p => set({ photo: p })}/>
        <button class="btn full" disabled=${!shot.photo || busy} onClick=${mark}>${busy ? 'Saving…' : 'Mark attendance'}</button>`}
    </section>
    ${mine && html`<${LiveDay}/>`}
    ${prev && html`<div class="stack" style="margin-top:22px"><a class="item" href=${'#day-' + prev.k}><span class="disc"><${Icon} n="pin"/></span><div class="g"><h3>${fmtDate(prev.k)}</h3><p>${plural(prev.n, 'photo')}. See the map and summary</p></div><${Icon} n="right"/></a></div>`}
    <h2 class="sec">Your work today</h2>
    <div class="stack">
      ${run.map(e => html`<${EventItem} key=${e.id} e=${e}/>`)}${now.map(e => html`<${EventItem} key=${e.id} e=${e}/>`)}
      ${train.length > 0 && html`<a class="item" href="#training"><span class="disc"><${Icon} n="train"/></span><div class="g"><h3>${plural(train.length, 'caterer')} to train</h3><p>${train.slice(0, 3).map(l => l.name).join(', ')}</p></div><${Icon} n="right"/></a>`}
      ${late.length > 0 && html`<a class="item" href=${'#' + late[0].type}><span class="disc red"><${Icon} n="clock"/></span><div class="g"><h3>${plural(late.length, 'past event')} not reported</h3><p>${late.slice(0, 3).map(e => e.venue).join(', ')}</p></div><${Icon} n="right"/></a>`}
      ${idle && html`<${Empty} icon="attendance" title="Nothing due today"><p>Events and trainings planned for today will show here.</p></${Empty}>`}
    </div></div>`;
}

/* Onboarding */
export function Onboarding({ me, tab }) {
  const S = useStore(), acc = account(), [q, setQ] = useState(''), [who, setWho] = useState('mine');
  const mineOf = l => l.assignedTo === acc.id || S.data.signoffs[l.id]?.by === acc.id || l.addedBy === acc.id;
  const all = list('leads'), mine = all.filter(mineOf), ql = q.trim().toLowerCase();
  const rank = { new: 0, signed: 1, trained: 2 };
  const show = (who === 'mine' ? mine : all).filter(l => !ql || `${l.id} ${l.name} ${l.address} ${l.phone}`.toLowerCase().includes(ql)).sort((a, b) => rank[leadStatus(a.id)] - rank[leadStatus(b.id)] || a.id.localeCompare(b.id));
  return html`<div class="page"><${Hero} title="Onboarding" sub=${`${acc.name.split(' ')[0]}’s caterers`} me=${me} tabs=${html`<${Tabs} label="Onboarding stage" value=${tab} onChange=${k => swap(k)} options=${[{ k: 'onboarding', t: 'Sign-off' }, { k: 'training', t: 'Training' }]}/>`}>
      <dl class="figs num">${[['new', 'to sign off'], ['signed', 'to train'], ['trained', 'trained']].map(([k, t]) => html`<div key=${k}><dt>${t}</dt><dd>${mine.filter(l => leadStatus(l.id) === k).length}</dd></div>`)}</dl></${Hero}>
    <div style="height:26px"></div>
    ${tab === 'training' ? html`<${TrainingList}/>` : html`
    <a class="btn full" href="#signoff"><${Icon} n="plus"/>New sign-off</a>
    <div class="sechead"><h2>Caterers</h2><div class="row"><button class="link" onClick=${() => setWho(who === 'mine' ? 'all' : 'mine')}>${who === 'mine' ? 'Show everyone’s' : 'Show only mine'}</button></div></div>
    ${(show.length > 5 || q) && html`<div class="row" style="margin:6px 0 8px"><${Find} value=${q} onChange=${setQ} label="Search name, ID or area"/></div>`}
    <div class="stack">${show.map(l => { const n = eventsOf(l.id).filter(e => e.status !== 'cancelled').length; return html`<a class="item" key=${l.id} href=${'#lead-' + l.id}><div class="g"><h3>${l.name}</h3><p><span class="id">${l.id}</span>${n > 0 && ` · ${plural(n, 'event')}`}</p><p>${l.address}</p></div><${LeadTag} id=${l.id}/><${Icon} n="right"/></a>`; })}
    ${!show.length && html`<${Empty} icon="onboarding" title=${q ? 'No caterer matches' : 'No caterers here yet'}><p>${q ? 'Try the lead ID or a part of the name.' : 'Leads from the tele-calling office appear here once they’re assigned to you.'}</p></${Empty}>`}</div>`}
  </div>`;
}

export function LeadPage({ id }) {
  const S = useStore(), l = S.data.leads[id], s = S.data.signoffs[id];
  if (!l) return html`<div class="page"><${Bar} title="Caterer" parent="onboarding"/><${Empty} icon="list" title="Caterer not found"><p>The lead ID may have been changed by the office.</p></${Empty}></div>`;
  const evs = eventsOf(id), st = leadStatus(id);
  return html`<div class="page"><${Bar} title=${l.name} sub=${id} parent="onboarding"><${LeadTag} id=${id}/></${Bar}>
    <div class="card" style="margin-top:20px"><dl class="facts"><dt>Contact</dt><dd><a href=${'tel:+91' + cleanPhone(l.phone)}>${l.phone || 'Not given'}</a></dd><dt>Address</dt><dd>${l.address || 'Not given'}</dd>
      ${s && html`<dt>Planned</dt><dd>${Object.entries(s.plan || {}).sort().map(([m, n]) => `${plural(+n, 'event')} in ${monthLabel(m)}`).join(', ') || 'Not given'}</dd>`}
      ${s && html`<dt>Training</dt><dd>${st === 'trained' ? 'Done' : l.trainingDate ? html`${fmtDate(l.trainingDate)} <span class=${'tag ' + (l.trainingConfirmed ? 'ok' : '')}>${l.trainingConfirmed ? 'Confirmed' : 'Waiting for tele-caller'}</span>` : 'No date yet'}</dd>`}
      ${s?.remarks && html`<dt>Remarks</dt><dd>${s.remarks}</dd>`}</dl></div>
    ${!s ? html`<div style="margin-top:16px"><a class="btn full" href=${'#signoff-' + id}>Start sign-off</a></div>` : html`
    <div class="sechead"><h2>Event venues</h2><a class="btn alt sm" href=${'#signoff-' + id}><${Icon} n="plus" s/>Add or update</a></div>
    <div class="stack">${evs.map(e => e.status === 'cancelled' ? html`<div class="item" key=${e.id}><div class="g"><h3>${e.venue}</h3><p>${e.id}, ${fmtDate(e.date)}</p></div><span class="tag bad">Cancelled</span></div>` : html`<${EventItem} key=${e.id} e=${e}/>`)}${!evs.length && html`<${Empty} icon="events" title="No venues yet"><p>Add a venue to get its event ID.</p></${Empty}>`}</div>
    ${st === 'signed' && html`<div style="margin-top:20px"><a class="btn line full" href=${'#train-' + id}><${Icon} n="train"/>Record training</a></div>`}
    ${s.kit && html`<h2 class="sec">Welcome kit handover</h2><${Gallery} shots=${[{ t: 'Welcome kit handover', p: s.kit }]}/>`}`}
  </div>`;
}

const venue = () => ({ venue: '', address: '', guests: '', date: '' });
export function SignOff({ lead }) {
  const S = useStore(), acc = account(), key = 'signoff-' + (lead || 'new'), T = today();
  const seed = id => { const l = S.data.leads[id], s = S.data.signoffs[id], m = months()[0].id; return { leadId: id || '', isNew: false, name: l?.name || '', phone: l?.phone || '', address: l?.address || '', month: m, count: s?.plan?.[m] ?? '', plan: clone(s?.plan) || {}, venues: s ? [] : [venue()], kit: clone(s?.kit) || null, trainingDate: l?.trainingDate || '', remarks: s?.remarks || '', step: 0 }; };
  const [f, set] = useDraft(key, () => seed(lead)), [errs, setErrs] = useState({}), [busy, setBusy] = useState(false), [done, setDone] = useState(null);
  const known = S.data.leads[f.leadId], old = f.leadId ? eventsOf(f.leadId) : [];
  const freeUsed = old.filter(e => e.status !== 'cancelled' && e.type === 'free').length;
  // First three events are free stock, later ones are paid, unless the manager changes it.
  const typeOf = i => f.venues[i].type || (freeUsed + f.venues.slice(0, i).filter((v, j) => typeOf(j) === 'free').length < 3 ? 'free' : 'paid');
  const top = () => document.querySelector('.main')?.scrollTo(0, 0);
  const setV = (i, p) => set(x => ({ ...x, venues: x.venues.map((v, j) => j === i ? { ...v, ...p } : v) }));
  const used = v => v.venue || v.address || v.guests !== '' || v.date;
  const check = n => {
    const e = {};
    if (n === 0) {
      if (!f.leadId) e.lead = 'Choose the lead ID first.';
      if (!known && f.leadId) { if (!f.name.trim()) e.name = 'Add the caterer’s name.'; if (cleanPhone(f.phone).length !== 10) e.phone = 'Enter a 10-digit number.'; if (!f.address.trim()) e.address = 'Add the address.'; }
      if (f.count === '') e.count = 'Enter how many events are planned.';
    }
    if (n === 1) f.venues.forEach((v, i) => { if (!used(v) && (old.length || f.count === 0)) return; if (!v.venue.trim()) e['v' + i + 'n'] = 'Add the venue name.'; if (!v.address.trim()) e['v' + i + 'a'] = 'Add the venue address.'; if (!v.guests) e['v' + i + 'g'] = 'Enter the guest count.'; if (!v.date) e['v' + i + 'd'] = 'Pick the event date.'; });
    if (n === 2) { if (!f.kit) e.kit = 'Take the handover picture.'; if (!f.trainingDate && leadStatus(f.leadId) !== 'trained') e.tdate = 'Pick a planned training date.'; }
    setErrs(e); toError(e); return !Object.keys(e).length;
  };
  const next = () => { if (check(f.step)) { set({ step: f.step + 1 }); top(); } };
  const jump = n => { if (n < f.step || check(f.step)) { setErrs({}); set({ step: Math.min(n, f.step + 1) }); top(); } };
  const save = async () => {
    for (const n of [0, 1, 2]) if (!check(n)) { set({ step: n }); return; }
    setBusy(true);
    try {
      const id = f.leadId, taken = new Set(Object.keys(S.data.events)), vs = f.venues.map((v, i) => ({ ...v, type: typeOf(i) })).filter(used);
      for (const v of vs) { v.id = v.id || nextEventId(id, taken); taken.add(v.id); }
      set({ venues: vs.length ? vs : f.venues });
      if (!known) await put('leads', id, { name: f.name.trim(), phone: cleanPhone(f.phone), address: f.address.trim(), assignedTo: acc.id, addedBy: acc.id, fieldAdded: true, createdAt: Date.now(), trainingDate: f.trainingDate });
      else if ((known.trainingDate || '') !== f.trainingDate) await patch('leads', id, { trainingDate: f.trainingDate, trainingConfirmed: false });
      const was = S.data.signoffs[id];
      await put('signoffs', id, { ...clone(was), plan: { ...f.plan, [f.month]: f.count }, kit: f.kit, remarks: f.remarks.trim(), by: was?.by || acc.id, at: was?.at || Date.now(), updatedAt: Date.now() });
      for (const v of vs) await put('events', v.id, { leadId: id, venue: v.venue.trim(), address: v.address.trim(), guests: v.guests, date: v.date, type: v.type, by: acc.id, status: 'planned', createdAt: Date.now() });
      dropDraft(key); setDone({ id, name: known?.name || f.name, vs }); toast('Sign-off saved'); top();
    } catch (e) { fail(e); }
    setBusy(false);
  };
  if (done) return html`<div class="page"><${Bar} title="Sign-off saved" parent="onboarding"/>
    <div class="donehead"><span class="disc ok"><${Icon} n="check"/></span><h2>${done.name}</h2><p class="mute"><span class="id">${done.id}</span>${done.vs.length > 0 && (done.vs.length === 1 ? '. The event below has its own ID for reporting.' : '. Each event below has its own ID for reporting.')}</p></div>
    <div class="stack">${done.vs.map(v => html`<div class=${'ticket ' + v.type} key=${v.id}><div><b class="num">${v.id}</b><p>${v.venue}, ${fmtDate(v.date)}</p></div><span>${TYPE[v.type]}</span></div>`)}</div>
    <div class="stack" style="margin-top:28px"><button class="btn full" onClick=${() => { if (lead) swap('signoff'); else { set(seed('')); dropDraft(key); setErrs({}); setDone(null); } }}>Sign off another caterer</button><a class="btn line full" href=${'#lead-' + done.id}>View caterer</a></div></div>`;
  const pickLead = id => { const saved = readDraft('signoff-' + id); if (saved) { dropDraft(key); go('signoff-' + id); return; } set(seed(id)); setErrs({}); };
  const typed = (q, pick) => { const id = cleanId(q); return !S.data.leads[id] && html`<button type="button" class="opt" disabled=${!validId(id)} onClick=${() => { pick(id); }}><div><b>Use new ID ${id}</b><p>${validId(id) ? 'Not on the office list. You’ll add the caterer’s details yourself.' : 'IDs have at least 3 letters or numbers, like YP-L0001.'}</p></div><${Icon} n="plus"/></button>`; };
  const names = ['Caterer', 'Event venues', 'Kit and training'];
  return html`<div class="page"><${Bar} title=${S.data.signoffs[f.leadId] ? 'Update sign-off' : 'New sign-off'} sub=${f.leadId ? `${f.leadId}${f.name ? ', ' + f.name : ''}` : 'Your entries are kept as you go'} parent=${lead ? 'lead-' + lead : 'onboarding'}/>
    <nav class="steps" aria-label="Steps">${names.map((n, i) => html`<button type="button" key=${n} aria-current=${i === f.step ? 'step' : undefined} class=${i < f.step ? 'full' : ''} onClick=${() => jump(i)}><i><b style=${`width:${i < f.step ? 100 : i === f.step ? 50 : 0}%`}></b></i>${n}</button>`)}</nav>
    ${f.step === 0 && html`<div class="stack lg">
      <${Field} id="lead" label="Unique lead ID" err=${errs.lead}><${Picker} id="lead" title="Choose the lead ID" value=${f.leadId} placeholder="YP-L0001" options=${leadOpts()} onPick=${pickLead} onType=${typed} empty="No leads from the office yet. Type the ID you were given."/></${Field}>
      ${f.leadId && !known && html`<${Note}>${f.leadId} isn’t on the office list. Fill in the details below and the office will check them.</${Note}>`}
      ${f.leadId && (known ? html`<div class="card"><dl class="facts"><dt>Caterer</dt><dd>${known.name}</dd><dt>Contact</dt><dd>${known.phone || 'Not given'}</dd><dt>Address</dt><dd>${known.address || 'Not given'}</dd></dl><p class="small mute" style="margin-top:10px">Kept by the office. Ask them if something is wrong.</p></div>`
      : html`<${Field} id="name" label="Name of caterer or halwai" err=${errs.name}><${Text} id="name" value=${f.name} onChange=${v => set({ name: v })} autocomplete="off"/></${Field}>
        <${Field} id="phone" label="Contact number" err=${errs.phone}><${Text} id="phone" type="tel" inputmode="tel" value=${f.phone} onChange=${v => set({ phone: v })} autocomplete="off"/></${Field}>
        <${Field} id="address" label="Address" err=${errs.address}><${Text} id="address" area value=${f.address} onChange=${v => set({ address: v })}/></${Field}>`)}
      <div class="two"><${Field} id="month" label="Month"><select id="month" value=${f.month} onChange=${e => { const m = e.target.value; set(x => ({ ...x, plan: x.count === '' ? x.plan : { ...x.plan, [x.month]: x.count }, month: m, count: x.plan[m] ?? '' })); }}>${months().map(m => html`<option value=${m.id}>${m.label}</option>`)}</select></${Field}>
      <${Field} id="count" label="Events planned" err=${errs.count}><${Num} id="count" value=${f.count} max=${2} onChange=${v => set({ count: v })}/></${Field}></div></div>`}
    ${f.step === 1 && html`<div class="stack lg">
      ${old.length > 0 && html`<div class="stack"><h2 style="font-size:23px;letter-spacing:-.032em">Already added</h2>${old.map(e => html`<div class="item" key=${e.id}><div class=${'date ' + e.type}><b>${dayBits(e.date).d}</b>${dayBits(e.date).m}</div><div class="g"><h3>${e.venue}</h3><p class="id">${e.id}</p></div><${Icon} n="lock"/></div>`)}<p class="small mute" style="margin-top:8px">The office can change these.</p></div>`}
      ${f.venues.map((v, i) => html`<section class="card stack lg" key=${i}><div class="row"><h2 style="font-size:23px;letter-spacing:-.032em;flex:1">Event venue ${old.length + i + 1}</h2>${(f.venues.length > 1 || old.length > 0) && html`<button type="button" class="icon" aria-label=${`Remove venue ${old.length + i + 1}`} onClick=${() => { setErrs({}); set(x => ({ ...x, venues: x.venues.filter((_, j) => j !== i) })); }}><${Icon} n="trash"/></button>`}</div>
        <${Field} id=${`v${i}n`} label="Venue name" err=${errs[`v${i}n`]}><${Text} id=${`v${i}n`} value=${v.venue} onChange=${x => setV(i, { venue: x })} autocomplete="off"/></${Field}>
        <${Field} id=${`v${i}a`} label="Venue address" err=${errs[`v${i}a`]}><${Text} id=${`v${i}a`} area rows="2" value=${v.address} onChange=${x => setV(i, { address: x })}/></${Field}>
        <div class="two"><${Field} id=${`v${i}g`} label="Guests expected" err=${errs[`v${i}g`]}><${Num} id=${`v${i}g`} value=${v.guests} max=${5} onChange=${x => setV(i, { guests: x })}/></${Field}>
        <${Field} id=${`v${i}d`} label="Event date" err=${errs[`v${i}d`]}><${Text} id=${`v${i}d`} type="date" min=${T} value=${v.date} onChange=${x => setV(i, { date: x })}/></${Field}></div>
        ${v.guests !== '' && v.guests < 300 && html`<${Note}>Events need 300 or more guests to qualify.</${Note}>`}
        <div class="field"><span class="lab">Sampling type</span><${Seg} label="Sampling type" value=${typeOf(i)} onChange=${k => setV(i, { type: k })} options=${[{ k: 'free', t: 'Free' }, { k: 'paid', t: 'Paid' }]}/></div></section>`)}
      <button type="button" class="btn alt full" onClick=${() => set(x => ({ ...x, venues: [...x.venues, venue()] }))}><${Icon} n="plus"/>Add ${f.venues.length || old.length ? 'another venue' : 'a venue'}</button></div>`}
    ${f.step === 2 && html`<div class="stack lg">
      <${Shot} id="kit" big label="Welcome kit handover" hint="Show the official partner certificate, LOI, diary and pen." value=${f.kit} err=${errs.kit} onChange=${p => set({ kit: p })}/>${errs.kit && html`<p class="small" style="color:var(--bad)">${errs.kit}</p>`}
      <${Field} id="tdate" label="Planned caterer training date" hint="A tele-caller will confirm it with the caterer." err=${errs.tdate}><${Text} id="tdate" type="date" value=${f.trainingDate} onChange=${v => set({ trainingDate: v })}/></${Field}>
      <${Field} id="remarks" label="Remarks"><${Text} id="remarks" area value=${f.remarks} onChange=${v => set({ remarks: v })}/></${Field}></div>`}
    <div class="foot">${f.step > 0 && html`<button type="button" class="btn line" onClick=${() => { setErrs({}); set({ step: f.step - 1 }); top(); }}>Back</button>`}
      ${f.step < 2 ? html`<button type="button" class="btn" onClick=${next}>Continue</button>` : html`<button type="button" class="btn" disabled=${busy} onClick=${save}>${busy ? 'Saving…' : 'Complete sign-off'}</button>`}</div></div>`;
}

/* Training */
function TrainingList() {
  const S = useStore(), T = today(), due = list('leads').filter(l => leadStatus(l.id) === 'signed').sort((a, b) => (a.trainingDate || '9').localeCompare(b.trainingDate || '9'));
  const past = list('trainings').sort((a, b) => b.at - a.at);
  return html`<a class="btn full" href="#train"><${Icon} n="plus"/>Record a training</a>
    <h2 class="sec">To be trained</h2><div class="stack">${due.map(l => { const b = dayBits(l.trainingDate); return html`<a class="item" key=${l.id} href=${'#train-' + l.id}><div class=${'date' + (b.m ? '' : ' off')}><b>${b.d}</b>${b.m || 'No date'}</div><div class="g"><h3>${l.name}</h3><p class="id">${l.id}</p></div><span class=${'tag ' + (l.trainingConfirmed ? 'ok' : l.trainingDate && l.trainingDate < T ? 'bad' : '')}>${l.trainingConfirmed ? 'Confirmed' : l.trainingDate && l.trainingDate < T ? 'Overdue' : 'Not confirmed'}</span></a>`; })}
    ${!due.length && html`<${Empty} icon="train" title="No one is waiting"><p>Caterers show here after their sign-off.</p></${Empty}>`}</div>
    ${past.length > 0 && html`<h2 class="sec">Completed</h2><div class="stack">${past.map(t => { const y = Object.entries(t.attendees || {}).filter(([, v]) => v === 'Y').map(([k]) => S.data.leads[k]?.name || k); return html`<a class="item" key=${t.id} href=${'#trained-' + t.id}><span class="disc ok"><${Icon} n="check"/></span><div class="g"><h3>${plural(y.length, 'caterer')} trained</h3><p>${y.join(', ')}</p><p>${fmtDate(t.date)}, ${nameOf(t.by)}</p></div><${Icon} n="right"/></a>`; })}</div>`}`;
}
export function TrainingView({ id }) {
  const S = useStore(), t = S.data.trainings[id]; if (!t) return html`<div class="page"><${Bar} title="Training" parent="training"/><${Empty} icon="train" title="Training not found"/></div>`;
  return html`<div class="page"><${Bar} title="Training" sub=${`${fmtDate(t.date)}, ${nameOf(t.by)}`} parent="training"/><div class="card" style="margin:16px 0"><dl class="facts">${Object.entries(t.attendees || {}).map(([k, v]) => html`<dt class="id">${k}</dt><dd>${S.data.leads[k]?.name || 'Caterer'}: ${v === 'Y' ? 'trained' : 'not trained'}</dd>`)}<dt>Hygiene SOP</dt><dd>${t.hygiene === 'Y' ? 'Covered' : 'Not covered'}</dd>${t.remarks && html`<dt>Remarks</dt><dd>${t.remarks}</dd>`}</dl></div><${Gallery} shots=${TRAIN_PHOTOS.map(p => ({ t: p.t, p: t.photos?.[p.k] }))}/></div>`;
}
export function Training({ lead }) {
  const S = useStore(), acc = account(), key = 'train-' + (lead || 'new');
  const [f, set] = useDraft(key, () => ({ who: lead ? { [lead]: '' } : {}, hygiene: '', photos: {}, remarks: '' })), [errs, setErrs] = useState({}), [busy, setBusy] = useState(false);
  const save = async () => {
    const e = {}, w = Object.values(f.who);
    if (!w.length) e.who = 'Add at least one caterer.'; else if (w.some(v => !v)) e.who = 'Mark Yes or No for each caterer.';
    if (!f.hygiene) e.hyg = 'Mark Yes or No.';
    for (const p of TRAIN_PHOTOS) if (!f.photos[p.k]) e['t-' + p.k] = 1;
    setErrs(e); if (Object.keys(e).length) { toError(e); toast('Some details are still missing', true); return; }
    setBusy(true);
    try { await put('trainings', newId(), { date: today(), attendees: f.who, hygiene: f.hygiene, photos: f.photos, remarks: f.remarks.trim(), by: acc.id, at: Date.now() }); dropDraft(key); toast('Training saved'); swap('training'); } catch (x) { fail(x); }
    setBusy(false);
  };
  return html`<div class="page"><${Bar} title="Record training" sub="One entry covers a group session" parent=${lead ? 'lead-' + lead : 'training'}/>
    <div class="stack lg" style="padding-top:18px">
    <div class=${'field' + (errs.who ? ' bad' : '')} id="f-who"><span class="lab">Caterers trained</span>
      <div class="stack">${Object.entries(f.who).map(([id, v]) => html`<div class="item" key=${id}><div class="g"><h3>${S.data.leads[id]?.name || id}</h3><p class="id">${id}</p></div><${YesNo} label=${`Was ${S.data.leads[id]?.name || id} trained?`} value=${v} onChange=${x => set(p => ({ ...p, who: { ...p.who, [id]: x } }))}/></div>`)}
      <${Picker} id="who" title="Add a caterer" placeholder=${Object.keys(f.who).length ? 'Add another lead ID' : 'Choose a lead ID'} options=${leadOpts(l => S.data.signoffs[l.id] && !(l.id in f.who))} onPick=${id => set(p => ({ ...p, who: { ...p.who, [id]: 'Y' } }))} empty="Every signed-off caterer is already added."/></div>
      ${errs.who && html`<div class="err">${errs.who}</div>`}</div>
    <div class=${'field' + (errs.hyg ? ' bad' : '')} id="f-hyg"><div class="card row"><div style="flex:1"><h2 style="font-size:18px">Hygiene standards</h2><p class="mute small">Was the hygiene SOP covered?</p></div><${YesNo} label="Hygiene SOP covered" value=${f.hygiene} onChange=${v => set({ hygiene: v })}/></div>${errs.hyg && html`<div class="err">${errs.hyg}</div>`}</div>
    <div><h2 style="font-size:25px;letter-spacing:-.032em;margin-bottom:16px">Group pictures</h2><div class="photos">${TRAIN_PHOTOS.map(p => html`<${Shot} key=${p.k} id=${'t-' + p.k} label=${p.t} hint=${p.hint} value=${f.photos[p.k]} err=${errs['t-' + p.k]} onChange=${x => set(q => ({ ...q, photos: { ...q.photos, [p.k]: x } }))}/>`)}</div></div>
    <${Field} id="tremarks" label="Remarks"><${Text} id="tremarks" area value=${f.remarks} onChange=${v => set({ remarks: v })}/></${Field}></div>
    <div class="foot"><button class="btn" disabled=${busy} onClick=${save}>${busy ? 'Saving…' : 'Save training'}</button></div></div>`;
}

/* Free and paid sampling */
export function Sampling({ type, me }) {
  const S = useStore(), acc = account(), T = today(), [who, setWho] = useState('mine'), [tab, setTab] = useState('open');
  const all = list('events').filter(e => e.type === type && e.status !== 'cancelled');
  const mine = all.filter(e => e.by === acc.id || S.data.leads[e.leadId]?.assignedTo === acc.id || S.data.reports[e.id]?.by === acc.id), src = who === 'mine' ? mine : all;
  const by = st => src.filter(e => eventState(e) === st).sort((a, b) => a.date.localeCompare(b.date)), run = by('running'), plan = by('planned'), done = by('done').reverse();
  const G = ({ t, l }) => l.length > 0 && html`<h2 class="sec">${t}</h2><div class="stack">${l.map(e => html`<${EventItem} key=${e.id} e=${e}/>`)}</div>`;
  return html`<div class="page"><${Hero} tone=${type} title=${TYPE[type] + ' sampling'} sub=${type === 'free' ? 'A caterer’s first three events' : 'Caterer pays 50% of MRP'} me=${me} tabs=${html`<${Tabs} label="Events" value=${tab} onChange=${setTab} options=${[{ k: 'open', t: 'To do', n: run.length + plan.length }, { k: 'done', t: 'Submitted', n: done.length }]}/>`}/>
    <div style="height:26px"></div>
    <a class="btn full" href=${'#start-' + type}><${Icon} n="plus"/>Start an event</a>
    ${tab === 'open' ? html`<${G} t=${type === 'paid' && run.length > 1 ? `Running now, ${run.length} at once` : 'Running now'} l=${run}/><${G} t="Not reported" l=${plan.filter(e => e.date < T)}/><${G} t="Today" l=${plan.filter(e => e.date === T)}/><${G} t="Coming up" l=${plan.filter(e => e.date > T)}/>`
    : html`<div class="stack" style="margin-top:14px">${done.map(e => html`<${EventItem} key=${e.id} e=${e}/>`)}</div>`}
    ${(tab === 'open' ? !run.length && !plan.length : !done.length) && html`<${Empty} icon=${type} title=${tab === 'open' ? `No ${type} events planned` : 'Nothing submitted yet'}><p>${tab === 'open' ? 'Add a venue in Onboarding and it will show here with its event ID.' : 'Finished event reports are kept here.'}</p></${Empty}>`}
    ${all.length > mine.length && html`<p style="text-align:center;margin-top:18px"><button class="link" onClick=${() => setWho(who === 'mine' ? 'all' : 'mine')}>${who === 'mine' ? 'Show everyone’s events' : 'Show only my events'}</button></p>`}
  </div>`;
}

export function StartEvent({ type }) {
  const S = useStore(), acc = account(), [f, set] = useDraft('start-' + type, () => ({ lead: '', event: '', caterer: '', venue: '' })), [errs, setErrs] = useState({}), [busy, setBusy] = useState(false);
  const open = f.lead && f.lead !== 'OTHER' ? eventsOf(f.lead).filter(e => e.type === type && !['cancelled', 'done'].includes(eventState(e))) : [];
  const ids = new Set(list('events').filter(e => e.type === type && !['cancelled', 'done'].includes(eventState(e))).map(e => e.leadId));
  const start = async () => {
    const e = {}; if (!f.lead) e.slead = 'Choose the lead ID.'; else if (f.lead === 'OTHER') { if (!f.caterer.trim()) e.caterer = 'Add the caterer’s name.'; if (!f.venue.trim()) e.venue = 'Add the venue.'; } else if (!f.event) e.sevent = 'Choose the event ID.';
    setErrs(e); if (Object.keys(e).length) return;
    if (f.lead !== 'OTHER') { dropDraft('start-' + type); swap('report-' + f.event); return; }
    setBusy(true);
    try { const id = walkInId(); await put('events', id, { leadId: 'OTHER', caterer: f.caterer.trim(), venue: f.venue.trim(), address: '', guests: '', date: today(), type, by: acc.id, status: 'planned', createdAt: Date.now() }); dropDraft('start-' + type); swap('report-' + id); } catch (x) { fail(x); setBusy(false); }
  };
  return html`<div class="page"><${Bar} title=${`Start a ${type} event`} parent=${type}/><div class="stack lg" style="padding-top:18px">
    <${Field} id="slead" label="Unique lead ID" err=${errs.slead}><${Picker} id="slead" title="Choose the lead ID" value=${f.lead === 'OTHER' ? 'Others' : f.lead} placeholder="Choose" options=${leadOpts(l => ids.has(l.id))} onPick=${k => { setErrs({}); const o = k === 'OTHER' ? [] : eventsOf(k).filter(e => e.type === type && !['cancelled', 'done'].includes(eventState(e))); set({ lead: k, event: o.length === 1 ? o[0].id : '' }); }} extra=${{ k: 'OTHER', t: 'Others', sub: 'The caterer isn’t on the list' }} empty=${`No caterer has an open ${type} event.`}/></${Field}>
    ${f.lead && f.lead !== 'OTHER' && html`<${Field} id="sevent" label="Unique event ID" hint="Created when the caterer was signed off." err=${errs.sevent}><${Picker} id="sevent" title="Choose the event ID" value=${f.event} placeholder="Choose" options=${open.map(e => ({ k: e.id, t: `${e.id} · ${e.venue}`, sub: `${fmtDate(e.date)}, ${e.guests} guests` }))} onPick=${k => { setErrs({}); set({ event: k }); }}/></${Field}>`}
    ${f.lead === 'OTHER' && html`<${Field} id="caterer" label="Name of caterer or halwai" err=${errs.caterer}><${Text} id="caterer" value=${f.caterer} onChange=${v => set({ caterer: v })} autocomplete="off"/></${Field}><${Field} id="venue" label="Event venue" err=${errs.venue}><${Text} id="venue" value=${f.venue} onChange=${v => set({ venue: v })} autocomplete="off"/></${Field}><${Note} icon="check">A new event ID is created for you.</${Note}>`}
    </div><div class="foot"><button class="btn" disabled=${busy} onClick=${start}>Continue</button></div></div>`;
}

export function Report({ id }) {
  const S = useStore(), ev = S.data.events[id], rep = S.data.reports[id];
  if (!ev) return html`<div class="page"><${Bar} title="Event" parent="free"/><${Empty} icon="events" title="Event not found"><p>The event ID may have been removed by the office.</p></${Empty}></div>`;
  if (rep?.status === 'submitted') return html`<div class="page"><${Bar} title=${ev.venue} sub=${id} parent=${ev.type} tone=${ev.type}/><div style="padding-top:28px"><${ReportView} id=${id}/></div></div>`;
  return html`<${ReportForm} key=${id} id=${id} ev=${ev}/>`;
}
function ReportForm({ id, ev }) {
  const S = useStore(), acc = account(), steps = STEPS[ev.type], T = today();
  const [f, setF] = useState(() => { const d = clone(S.data.reports[id]), l = readDraft('report-' + id), b = l && (l.updatedAt || 0) >= (d?.updatedAt || 0) ? l : d; return b || { type: ev.type, by: acc.id, status: 'draft', stock: '', guests: ev.guests || '', photos: {}, scores: {}, startedAt: null, updatedAt: 0 }; });
  const [at, setAt] = useState(() => { const n = steps.findIndex(s => stepState(s, f).miss.length); return n < 0 ? steps.length - 1 : n; });
  const [show, setShow] = useState(false), [busy, setBusy] = useState(false), [saved, setSaved] = useState('');
  const ref = useRef(f), timer = useRef(0), dirty = useRef(false), box = useStoreDraft(id);
  const flush = async () => { clearTimeout(timer.current); if (!dirty.current) return; dirty.current = false; setSaved('Saving…'); try { await put('reports', id, ref.current); setSaved('Saved'); } catch (e) { dirty.current = true; setSaved('Kept on this phone, not sent yet'); } };
  const set = p => { const n = { ...ref.current, ...(typeof p === 'function' ? p(ref.current) : p), updatedAt: Date.now() }; if (!n.startedAt) n.startedAt = Date.now(); ref.current = n; setF(n); box.write(n); dirty.current = true; clearTimeout(timer.current); timer.current = setTimeout(flush, 900); };
  useEffect(() => () => { flush(); }, []);
  const step = steps[at], top = () => document.querySelector('.main')?.scrollTo(0, 0), jump = n => { setAt(n); top(); };
  const miss = steps.map(s => stepState(s, f)), left = miss.reduce((n, m) => n + m.miss.length, 0), bad = k => show && miss[at].miss.includes(k);
  const submit = async () => {
    if (left) { setShow(true); toast(`${plural(left, 'item')} still missing`, true); return; }
    clearTimeout(timer.current); dirty.current = false; setBusy(true);
    try { await put('reports', id, { ...ref.current, status: 'submitted', submittedAt: Date.now(), updatedAt: Date.now() }); box.drop(); toast('Event report submitted'); top(); } catch (e) { dirty.current = true; fail(e); setBusy(false); }
  };
  return html`<div class=${'page' + (ev.type === 'paid' ? ' paid-tone' : '')}><${Bar} title=${ev.venue} sub=${`${id}, ${catererName(ev)}`} parent=${ev.type} tone=${ev.type}><span class="small mute" role="status">${saved}</span></${Bar}>
    <nav class="steps" aria-label="Report steps">${steps.map((s, i) => html`<button type="button" key=${s.k} aria-current=${i === at ? 'step' : undefined} class=${miss[i].miss.length ? '' : 'full'} aria-label=${`${s.t}, ${miss[i].done} of ${miss[i].all} done`} onClick=${() => jump(i)}><i><b style=${`width:${miss[i].done / miss[i].all * 100}%`}></b></i>${s.t}</button>`)}</nav>
    ${show && left > 0 && html`<div style="margin-bottom:18px"><${Note} kind="bad"><b>Still missing</b>${steps.map((s, i) => miss[i].miss.length > 0 && html`<p><button type="button" class="link" onClick=${() => jump(i)}>${s.t}</button>: ${miss[i].miss.map(m => m.replace(/^(Photo|Score): /, '')).join(', ')}</p>`)}</${Note}></div>`}
    ${at === 0 && ev.date > T && html`<div style="margin-bottom:18px"><${Note}>This event is planned for ${fmtDate(ev.date)}. Check that you picked the right one.</${Note}></div>`}
    ${at === 0 && html`<div class="card" style="margin-bottom:20px"><dl class="facts"><dt>Lead ID</dt><dd class="id">${ev.leadId === 'OTHER' ? 'Others' : ev.leadId}</dd><dt>Event ID</dt><dd class="id">${id}</dd><dt>Date</dt><dd>${fmtDate(ev.date)}</dd>${ev.address && html`<dt>Address</dt><dd>${ev.address}</dd>`}</dl></div>`}
    ${step.nums && html`<div class="two" style="margin-bottom:22px"><${Field} id="stock" label="Quantity of stock" err=${bad('Quantity of stock') && 'Enter the stock.'}><${Num} id="stock" unit="packs" value=${f.stock} onChange=${v => set({ stock: v })}/></${Field}><${Field} id="guests" label="Guests planned" err=${bad('Guests planned') && 'Enter the guests.'}><${Num} id="guests" value=${f.guests} max=${5} onChange=${v => set({ guests: v })}/></${Field}></div>`}
    ${step.photos && html`<div class=${'photos' + (step.photos.length === 1 ? ' one' : '')}>${step.photos.map(k => html`<${Shot} key=${k} id=${'p-' + k} label=${PHOTOS[k].t} big=${PHOTOS[k].big} value=${f.photos[k]} err=${bad('Photo: ' + PHOTOS[k].t)} onChange=${x => set(r => ({ photos: { ...r.photos, [k]: x } }))}/>`)}</div>`}
    ${step.scores && html`<section><${Hundred} r=${f} label="Partner assessment"/><div style="margin-top:14px">${SCORES.map(s => { const v = f.scores[s.k], over = v !== '' && +v > s.max; return html`<div class="score" key=${s.k}><label for=${'s-' + s.k}>${s.t}</label><div class="val"><${Num} id=${'s-' + s.k} max=${2} value=${v} onChange=${x => set(r => ({ scores: { ...r.scores, [s.k]: x } }))}/><span class="nowrap">of ${s.max}</span></div><input type="range" min="0" max=${s.max} style=${`--v:${Math.min(100, (+v || 0) / s.max * 100)}%`} value=${v === undefined || v === '' ? 0 : Math.min(v, s.max)} aria-label=${s.t + ' slider'} onInput=${e => set(r => ({ scores: { ...r.scores, [s.k]: +e.target.value } }))}/>${over ? html`<div class="err">The most you can give is ${s.max}.</div>` : bad('Score: ' + s.t) && html`<div class="err">Give a score.</div>`}</div>`; })}</div></section>`}
    <div class="foot">${at > 0 && html`<button type="button" class="btn line" onClick=${() => jump(at - 1)}>Back</button>`}${at < steps.length - 1 ? html`<button type="button" class="btn" onClick=${() => { flush(); jump(at + 1); }}>Next: ${steps[at + 1].t}</button>` : html`<button type="button" class="btn" disabled=${busy} onClick=${submit}>${busy ? 'Submitting…' : 'Submit report'}</button>`}</div></div>`;
}
const useStoreDraft = id => ({ write: v => writeDraft('report-' + id, v), drop: () => dropDraft('report-' + id) });

const Hundred = ({ r, label }) => html`<div class="grand"><b class="num">${totalScore(r)}</b><span>${label}<br/>of 100</span></div><div class="hundred" aria-hidden="true">${SCORES.map(s => html`<i key=${s.k} style=${`flex:${s.max} 1 0`}><em style=${`width:${Math.min(100, (+r.scores?.[s.k] || 0) / s.max * 100)}%`}></em></i>`)}</div>`;
export function ReportView({ id }) {
  const S = useStore(), ev = S.data.events[id], r = S.data.reports[id];
  if (!r) return html`<${Empty} icon="clock" title="No report yet"><p>The report shows here once the manager starts it.</p></${Empty}>`;
  return html`<div class=${'stack lg' + (ev.type === 'paid' ? ' paid-tone' : '')}><section class="card"><${Hundred} r=${r} label="Partner score"/><div class="parts num">${SCORES.map(s => html`<div key=${s.k}><span>${s.t}</span><b>${r.scores?.[s.k] ?? '–'} of ${s.max}</b></div>`)}</div></section>
    <section class="card"><dl class="facts"><dt>Caterer</dt><dd>${catererName(ev)}</dd><dt>Stock</dt><dd class="num">${r.stock === '' ? 'Not given' : r.stock + ' packs'}</dd><dt>Guests</dt><dd class="num">${r.guests === '' ? 'Not given' : r.guests}</dd><dt>${r.status === 'submitted' ? 'Submitted' : 'Started'}</dt><dd>${fmtDate(dayKey(new Date(r.submittedAt || r.startedAt)))} at ${fmtTime(r.submittedAt || r.startedAt)}, ${nameOf(r.by)}</dd></dl></section>
    <${Gallery} shots=${STEPS[ev.type].flatMap(s => s.photos || []).map(k => ({ t: PHOTOS[k].t, p: r.photos?.[k] }))}/></div>`;
}
