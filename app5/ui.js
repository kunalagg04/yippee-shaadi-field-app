import { html, useState, useEffect, useRef } from '../vendor/preact.js';
import { ICONS } from './icons.js';
import { takePhoto, readPlace } from './photo.js';
import { photoSrc, explain } from './store.js';
import { useLocate, locState, turnOn, turnOff, warm, whereNow } from './locate.js';
import { fmtStamp } from './util.js';
import { back } from './router.js';
import { Noodles } from './noodles.js';

export const Icon = ({ n, s }) => html`<svg class=${'i' + (s ? ' s' : '')} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: ICONS[n] }}></svg>`;

let showToast = () => {};
export const toast = (text, bad) => showToast({ text, bad, k: Date.now() });
export function Toaster() {
  const [t, set] = useState(null), r = useRef(); showToast = set;
  // A popover sits above open sheets, so messages are never hidden behind one.
  useEffect(() => { if (!t) return; try { r.current.showPopover(); } catch {} const x = setTimeout(() => set(null), t.bad ? 6500 : 3200); return () => clearTimeout(x); }, [t]);
  return html`<div role="status" aria-live="polite">${t && html`<div key=${t.k} ref=${r} popover="manual" class=${'toast' + (t.bad ? ' bad' : '')}>${t.text}</div>`}</div>`;
}
export const fail = e => toast(explain(e), true);

export function Sheet({ title, onClose, children, cls }) {
  const r = useRef();
  useEffect(() => { const d = r.current; d.showModal(); return () => d.close(); }, []);
  return html`<dialog ref=${r} class=${cls || ''} aria-label=${title} onCancel=${e => { e.preventDefault(); onClose(); }} onClick=${e => e.target === r.current && onClose()}>
    <div class="dhead"><h2>${title}</h2><button type="button" class="icon" aria-label="Close" onClick=${onClose}><${Icon} n="x"/></button></div>
    <div class="dbody">${children}</div></dialog>`;
}

// The coloured head of a tab. Its selected tab opens into the white page below.
export const Hero = ({ tone, title, sub, me, children, tabs }) => html`<header class=${'hero' + (tone === 'paid' ? ' paid-tone' : '') + (tabs ? ' tabbed' : '')}><${Noodles}/><div class="herotop"><p>${sub}</p>${me}</div><h1>${title}</h1>${children}${tabs}</header>`;
export const Tabs = ({ value, onChange, options, label }) => html`<div class="tabs" role="group" aria-label=${label}>${options.map(o => html`<button type="button" key=${o.k} aria-pressed=${value === o.k} onClick=${() => onChange(o.k)}>${o.t}${o.n != null && html`<em class="num">${o.n}</em>`}</button>`)}</div>`;
export const Bar = ({ title, sub, parent, children, tone }) => html`<header class=${'bar' + (tone ? ' toned' : '') + (tone === 'paid' ? ' paid-tone' : '')}><button class="icon" aria-label="Back" onClick=${() => back(parent)}><${Icon} n="back"/></button><div><h1>${title}</h1>${sub && html`<p>${sub}</p>`}</div>${children}</header>`;
export const Empty = ({ icon, title, children }) => html`<div class="empty"><span class="disc"><${Icon} n=${icon}/></span><h3>${title}</h3>${children}</div>`;
export const Note = ({ kind = '', icon = 'alert', children }) => html`<div class=${'note ' + kind}><${Icon} n=${icon}/><div>${children}</div></div>`;
export const Seg = ({ value, onChange, options, label }) => html`<div class="seg" role="group" aria-label=${label}>${options.map(o => html`<button type="button" key=${o.k} aria-pressed=${value === o.k} onClick=${() => onChange(o.k)}>${o.t}${o.n != null && html`<em class="num">${o.n}</em>`}</button>`)}</div>`;
export const Find = ({ value, onChange, label }) => html`<div class="find"><${Icon} n="search"/><input id="find" type="search" aria-label=${label} placeholder=${label} value=${value} onInput=${e => onChange(e.target.value)}/></div>`;

export const Field = ({ id, label, hint, err, children }) => html`<div class=${'field' + (err ? ' bad' : '')} id=${'f-' + id}>${label && html`<label for=${id}>${label}</label>`}${hint && html`<div class="hint">${hint}</div>`}${children}${err && html`<div class="err">${err}</div>`}</div>`;
export const Text = ({ id, value, onChange, area, unit, ...p }) => {
  const el = area ? html`<textarea id=${id} value=${value ?? ''} onInput=${e => onChange(e.target.value)} ...${p}></textarea>` : html`<input id=${id} value=${value ?? ''} onInput=${e => onChange(e.target.value)} ...${p}/>`;
  return unit ? html`<div class="unit">${el}<span>${unit}</span></div>` : el;
};
// Whole numbers only; the box always shows what is stored.
export const Num = ({ id, value, onChange, unit, max = 6, ...p }) => html`<${Text} id=${id} unit=${unit} inputmode="numeric" autocomplete="off" value=${value} ...${p} onChange=${v => { const d = v.replace(/\D/g, '').slice(0, max); onChange(d === '' ? '' : +d); const el = document.getElementById(id); if (el && el.value !== d) el.value = d; }}/>`;
export const YesNo = ({ value, onChange, label }) => html`<div class="yn" role="group" aria-label=${label}><button type="button" aria-pressed=${value === 'Y'} onClick=${() => onChange('Y')}>Yes</button><button type="button" class="n" aria-pressed=${value === 'N'} onClick=${() => onChange('N')}>No</button></div>`;

// Dropdown with search. options: {k, t, sub, tag}
export function Picker({ id, title, value, placeholder, options, onPick, extra, onType, empty }) {
  const [open, set] = useState(false), [q, setQ] = useState('');
  const cur = options.find(o => o.k === value), ql = q.trim().toLowerCase();
  const show = options.filter(o => !ql || (o.k + ' ' + o.t + ' ' + (o.sub || '')).toLowerCase().includes(ql)).slice(0, 80);
  const pick = k => { set(false); setQ(''); onPick(k); };
  return html`<button type="button" id=${id} class=${'pick' + (value ? '' : ' none')} aria-haspopup="dialog" onClick=${() => set(true)}><span>${cur ? cur.t : value || placeholder}</span><${Icon} n="down"/></button>
  ${open && html`<${Sheet} title=${title} onClose=${() => set(false)}>
    ${(options.length > 5 || onType) && html`<div class="row" style="margin-bottom:8px"><${Find} value=${q} onChange=${setQ} label=${onType ? 'Search or type a new ID' : 'Search'}/></div>`}
    ${show.map(o => html`<button type="button" class="opt" key=${o.k} onClick=${() => pick(o.k)}><div><b>${o.t}</b>${o.sub && html`<p>${o.sub}</p>`}</div>${o.tag}${o.k === value && html`<${Icon} n="check"/>`}</button>`)}
    ${!show.length && html`<p class="mute" style="padding:12px 4px">${ql ? 'Nothing matches that.' : empty || 'Nothing here yet.'}</p>`}
    ${onType && ql && onType(q, pick)}
    ${extra && html`<button type="button" class="opt" onClick=${() => pick(extra.k)}><div><b>${extra.t}</b><p>${extra.sub}</p></div><${Icon} n="plus"/></button>`}
  </${Sheet}>`}`;
}

const HELP = html`<p><b>Android:</b> tap the icon to the left of the web address, open Permissions, and allow Location.</p><p><b>iPhone:</b> open Settings, then Privacy and Security, Location Services, Safari Websites, and choose While Using the App. In Safari, also check the page’s own settings beside the web address.</p>`;
export function LocationSheet({ onClose }) {
  const st = useLocate(), [busy, set] = useState(false);
  const yes = async () => { set(true); const r = await turnOn(); set(false); if (r.state === 'on') { toast(r.found ? 'Location is on for every photo' : 'Location is on. Your phone hasn’t found a signal yet.'); onClose(); } };
  return html`<${Sheet} title=${st === 'blocked' ? 'Location is blocked' : 'Add location to every photo?'} onClose=${() => { if (st === 'ask') turnOff(); onClose(); }}><div class="stack">
    ${st === 'blocked' ? html`<p>Your browser isn’t letting this app use your location. Switch it on, then try again.</p>${HELP}` : html`<div class="askpin"><${Icon} n="pin"/></div><p>Each photo you take will be saved with the place it was taken, so the office can see it was shot at the venue.</p><p class="mute">Your location is read only when you open the app or take a photo, never in the background. In this demo it stays in your browser. Your phone will ask you to confirm.</p>`}
    <button class="btn full" disabled=${busy} onClick=${yes}>${busy ? 'Waiting for your phone…' : st === 'blocked' ? 'Try again' : 'Allow location'}</button>
    <button class="btn line full" onClick=${() => { turnOff(); onClose(); }}>${st === 'blocked' ? 'Continue without location' : 'Not now'}</button></div></${Sheet}>`;
}
export function LocationSwitch() {
  const st = useLocate(), [ask, set] = useState(false), on = st === 'on'; if (st === 'none') return null;
  return html`<button type="button" class="switch" role="switch" aria-checked=${on} onClick=${() => on ? turnOff() : set(true)}><span><b>Location on every photo</b><small>${on ? 'On. Each photo is saved with its place.' : st === 'blocked' ? 'Blocked by your browser. Tap to fix.' : 'Off'}</small></span><i></i></button>${ask && html`<${LocationSheet} onClose=${() => set(false)}/>`}`;
}
// Asks once, right after an AM first logs in. Later visits just get the location ready.
export function LocationAsk() {
  const [ask, set] = useState(locState() === 'ask');
  useEffect(() => { warm(); }, []);
  return ask && html`<${LocationSheet} onClose=${() => set(false)}/>`;
}
export function LocationNote() {
  const st = useLocate(), [ask, set] = useState(false);
  return html`${['off', 'blocked'].includes(st) && html`<div style="margin-top:22px"><${Note} icon="pin"><b>Location is off.</b> Your photos are being saved without a place. <button type="button" class="link" onClick=${() => set(true)}>Turn on location</button></${Note}></div>`}${ask && html`<${LocationSheet} onClose=${() => set(false)}/>`}`;
}

export function PlaceSheet({ photo, onSave, onClose }) {
  const [v, set] = useState(Number.isFinite(photo.lat) ? `${photo.lat}, ${photo.lng}` : ''), [busy, setBusy] = useState(false), g = readPlace(v), short = /goo\.gl/.test(v);
  const here = async () => { setBusy(true); const f = await whereNow(); setBusy(false); if (f) onSave({ ...photo, lat: f.lat, lng: f.lng, acc: f.acc, src: 'phone' }); else toast('Your phone couldn’t find its location. Step outside or switch on GPS, then try again.', true); };
  return html`<${Sheet} title="Add the location" onClose=${onClose}><div class="stack">
    <p class="mute">${photo.why === 'old' ? 'This photo was taken earlier, so your present location wasn’t added to it.' : 'Your phone couldn’t find its location when this photo was taken.'}</p>
    ${photo.why !== 'old' && locState() === 'on' && html`<button class="btn full" disabled=${busy} onClick=${here}><${Icon} n="pin"/>${busy ? 'Finding you…' : 'Use my location now'}</button>`}
    <${Field} id="place" label="Latitude and longitude" hint="In Google Maps, press and hold on the venue and copy the numbers it shows." err=${v && !g ? (short ? 'Short map links don’t carry the location. Paste the numbers instead.' : 'Paste two numbers, like 25.4358, 81.8463.') : ''}><${Text} id="place" value=${v} onChange=${set} placeholder="25.4358, 81.8463" autocomplete="off"/></${Field}>
    <button class="btn line full" disabled=${!g} onClick=${() => onSave({ ...photo, ...g, acc: null, src: 'typed' })}>Save typed location</button></div></${Sheet}>`;
}

export const SRC = { phone: 'from the phone', photo: 'from the photo', typed: 'typed in' };
const placeText = p => `${p.lat}, ${p.lng}${p.acc ? ` (within ${p.acc} m)` : ''}`;
export function Shot({ id, label, hint, big, value, onChange, err, disabled, selfie }) {
  const [busy, set] = useState(false), [sheet, setSheet] = useState(''), src = photoSrc(value);
  const pick = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    set(true); try { onChange(await takePhoto(f)); } catch (x) { fail(x); } set(false);
  };
  const input = html`<input id=${id} type="file" accept="image/*" capture=${selfie ? 'user' : 'environment'} aria-label=${(value ? 'Retake: ' : 'Take photo: ') + label} disabled=${busy || disabled} onClick=${warm} onChange=${pick}/>`;
  return html`<div class=${'shot' + (big ? ' big' : '') + (err ? ' bad' : '')} id=${'f-' + id}>
    <div class=${'frame' + (src && !busy ? ' has' : '')}>${busy ? html`<span class="spin"></span><span>Saving photo…</span>` : src ? html`<img src=${src} alt=${label}/><span class="re"><${Icon} n="camera" s/>Retake</span>` : html`<span class="lens"><${Icon} n="camera"/></span><span>Take photo</span>`}${input}</div>
    <div class="cap">${label}</div>
    ${hint && html`<div class="time">${hint}</div>`}
    ${value && html`<div class="time">${fmtStamp(value.taken || value.at)}</div>`}
    ${value && (Number.isFinite(value.lat) ? html`<div class="loc"><${Icon} n="pin" s/><span>${placeText(value)}</span></div>` : html`<button type="button" class="loc miss" onClick=${() => setSheet(locState() === 'on' || value.why === 'old' ? 'place' : 'ask')}><${Icon} n="pin" s/>Add location</button>`)}
    ${sheet === 'place' && html`<${PlaceSheet} photo=${value} onClose=${() => setSheet('')} onSave=${p => { setSheet(''); onChange(p); }}/>`}
    ${sheet === 'ask' && html`<${LocationSheet} onClose=${() => setSheet(locState() === 'on' ? 'place' : '')}/>`}
  </div>`;
}
// A plain button that opens the camera and hands back the finished photo.
export function CameraButton({ onPhoto, onBusy, children }) {
  const [busy, set] = useState(false);
  const pick = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; set(true); onBusy(true); let p = null; try { p = await takePhoto(f, true); } catch (x) { fail(x); } set(false); onBusy(false); if (p) onPhoto(p); };
  return html`<div class="btn full cam"><${Icon} n="camera"/><span>${children}</span><input id="addphoto" type="file" accept="image/*" capture="environment" aria-label="Add a photo to your day" disabled=${busy} onClick=${warm} onChange=${pick}/></div>`;
}
export function Gallery({ shots }) {
  const [open, set] = useState(null);
  return html`<div class="gallery">${shots.filter(s => s.p).map(s => html`<button type="button" key=${s.t} onClick=${() => set(s)}><img loading="lazy" src=${photoSrc(s.p)} alt=${s.t}/><span>${s.t}</span>${html`<small class=${Number.isFinite(s.p.lat) ? 'mute' : ''} style=${Number.isFinite(s.p.lat) ? '' : 'color:var(--bad);font-weight:600'}>${Number.isFinite(s.p.lat) ? `${s.p.lat}, ${s.p.lng}` : 'No location'}</small>`}</button>`)}</div>
  ${open && html`<${Sheet} cls="photo" title=${open.t} onClose=${() => set(null)}><img src=${photoSrc(open.p)} alt=${open.t}/><p style="margin-top:12px">Taken ${fmtStamp(open.p.taken || open.p.at)}</p>
    ${Number.isFinite(open.p.lat) && html`<p><a target="_blank" rel="noopener" href=${`https://www.google.com/maps?q=${+open.p.lat},${+open.p.lng}`}>${placeText(open.p)}</a> <span class="mute">${SRC[open.p.src] || ''}</span></p>`}</${Sheet}>`}`;
}
export const toError = errs => { const k = Object.keys(errs)[0]; if (k) requestAnimationFrame(() => document.getElementById('f-' + k)?.scrollIntoView({ block: 'center', behavior: 'smooth' })); };
