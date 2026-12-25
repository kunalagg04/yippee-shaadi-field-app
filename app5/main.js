import { html, render, useState, useEffect } from '../vendor/preact.js';
import { useStore, account, startDemo, endDemo, resume } from './store.js';
import { check } from './login.js';
import { Icon, Toaster, Sheet, Field, Text, LocationSwitch, LocationAsk } from './ui.js';
import { useRoute, swap } from './router.js';
import { initials } from './util.js';
import * as F from './field.js';
import * as O from './office.js';
import { PosterNoodles } from './noodles.js';
import { DayPage, Moment } from './day.js';

const TABS = {
  am: [['attendance', 'Attendance', 'attendance'], ['onboarding', 'Onboarding', 'onboarding'], ['free', 'Free Sampling', 'free'], ['paid', 'Paid Sampling', 'paid']],
  office: [['office', 'Overview', 'home'], ['office-caterers', 'Caterers', 'list'], ['office-events', 'Events', 'events'], ['office-attendance', 'Attendance', 'attendance'], ['office-team', 'Team', 'team']],
};

const HOME = { ravi: 'attendance', desk: 'office' };
// The main page is for acquisition managers. WPP and ITC log in at #admin, from the button at the top.
const Door = ({ admin, children }) => html`<div class=${'login' + (admin ? ' admin' : '')} key=${admin ? 'admin' : 'am'}>
  <a class="door" href=${admin ? '#' : '#admin'}><${Icon} n=${admin ? 'user' : 'lock'} s/>${admin ? 'AM login' : 'Admin login'}</a>
  <div class="poster"><${PosterNoodles}/><h1>YiPPee!<br/>Shaadi</h1></div>
  <div class="side"><h2>${admin ? 'Admin login' : 'Acquisition Manager login'}</h2><p>${admin ? 'For the WPP and ITC teams.' : 'For AMs working in the field.'}</p>${children}</div></div>`;
function Login({ admin }) {
  const [id, setId] = useState(''), [pass, setPass] = useState(''), [see, setSee] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault(); setErr('');
    if (!id.trim() || !pass) { setErr('Enter your login ID and password.'); return; }
    setBusy(true);
    try { const who = await check(id, pass); if (who && (who === 'desk') === admin) { swap(HOME[who]); startDemo(who, id.trim().toLowerCase()); return; }
      setErr(!who ? 'That login ID and password don’t match.' : admin ? 'This is an AM login. Use the AM login button at the top.' : 'This is an admin login. Use the Admin login button at the top.'); }
    catch (x) { setErr(x.message); }
    setBusy(false);
  };
  return html`<${Door} admin=${admin}>
    <form class="stack" onSubmit=${submit} novalidate>
      <${Field} id="login" label="Login ID"><${Text} id="login" value=${id} onChange=${setId} autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck=${false}/></${Field}>
      <${Field} id="password" label="Password" err=${err}><div class="pass"><${Text} id="password" type=${see ? 'text' : 'password'} value=${pass} onChange=${setPass} autocomplete="current-password" autocapitalize="none"/><button type="button" class="icon" aria-label=${see ? 'Hide password' : 'Show password'} onClick=${() => setSee(!see)}><${Icon} n=${see ? 'eyeoff' : 'eye'}/></button></div></${Field}>
      <button class="btn full" disabled=${busy}>${busy ? 'Logging in…' : 'Log in'}</button></form></${Door}>`;
}

function screen(route, me) {
  const m = (re, f) => { const x = route.match(re); return x && f(x); };
  return m(/^office-day-([a-z0-9]+)-(\d{4}-\d\d-\d\d)$/, x => html`<${DayPage} admin who=${x[1]} day=${x[2]}/>`) || m(/^day-(\d{4}-\d\d-\d\d)$/, x => html`<${DayPage} who=${account()?.id} day=${x[1]}/>`)
    || m(/^office-caterer-(.+)$/, x => html`<${O.CatererEdit} id=${x[1]}/>`) || m(/^office-event-(.+)$/, x => html`<${O.EventEdit} id=${x[1]}/>`)
    || m(/^lead-(.+)$/, x => html`<${F.LeadPage} id=${x[1]}/>`) || m(/^signoff(?:-(.+))?$/, x => html`<${F.SignOff} lead=${x[1]}/>`) || m(/^trained-(.+)$/, x => html`<${F.TrainingView} id=${x[1]}/>`)
    || m(/^train(?:-(.+))?$/, x => html`<${F.Training} lead=${x[1]}/>`) || m(/^start-(free|paid)$/, x => html`<${F.StartEvent} type=${x[1]}/>`) || m(/^report-(.+)$/, x => html`<${F.Report} id=${x[1]}/>`)
    || ({ moment: () => html`<${Moment}/>`, attendance: () => html`<${F.Attendance} me=${me}/>`, onboarding: () => html`<${F.Onboarding} me=${me} tab="onboarding"/>`, training: () => html`<${F.Onboarding} me=${me} tab="training"/>`, free: () => html`<${F.Sampling} type="free" me=${me}/>`, paid: () => html`<${F.Sampling} type="paid" me=${me}/>`,
      office: () => html`<${O.Overview} me=${me}/>`, 'office-caterers': () => html`<${O.Caterers} me=${me}/>`, 'office-events': () => html`<${O.Events} me=${me}/>`, 'office-attendance': () => html`<${O.AttendanceLog} me=${me}/>`, 'office-team': () => html`<${O.Team} me=${me}/>`, 'office-add': () => html`<${O.CatererEdit}/>`, 'office-import': () => html`<${O.Import}/>` }[route]?.());
}
const tabOf = (r, S) => {
  if (r.startsWith('office')) return r.startsWith('office-caterer') || r === 'office-add' || r === 'office-import' ? 'office-caterers' : r.startsWith('office-event') ? 'office-events' : r.startsWith('office-day') ? 'office-attendance' : r;
  if (r === 'moment' || r.startsWith('day-')) return 'attendance';
  if (/^(lead|signoff|train|trained|training)\b/.test(r)) return 'onboarding';
  const t = r.match(/^start-(\w+)/)?.[1] || (r.startsWith('report-') && S.data.events[r.slice(7)]?.type); return t || r;
};

function App() {
  const S = useStore(), route = useRoute(), acc = account(), [menu, setMenu] = useState(false);
  const inOffice = route.startsWith('office'), side = inOffice ? 'office' : 'am', canOffice = acc?.role === 'office', canField = acc?.role === 'am';
  useEffect(() => { document.querySelector('.main')?.scrollTo(0, 0); }, [route]);
  useEffect(() => { if (acc && ((inOffice && !canOffice) || (!inOffice && !canField) || !screen(route, null))) swap(canField ? 'attendance' : 'office'); }, [acc?.id, route, canOffice, canField]);
  if (!acc) { const admin = /^(admin|office)/.test(route); return html`<${Login} key=${admin} admin=${admin}/><${Toaster}/>`; }
  const me = html`<button class="me" aria-label="Your profile" onClick=${() => setMenu(true)}>${initials(acc.name)}</button>`, cur = tabOf(route, S);
  const leave = () => { setMenu(false); endDemo(); swap(canOffice ? 'admin' : ''); };
  return html`<div class="shell">
    <main class="main"><div key=${route}>${screen(route, me)}</div></main>
    <nav class="nav" aria-label="Main"><div class="brand"><p>YiPPee!<br/>Shaadi</p></div>${TABS[side].map(([to, t, i]) => html`<a key=${to} href=${'#' + to} class=${'t-' + to} aria-current=${cur === to ? 'page' : undefined}><span><${Icon} n=${i}/></span>${t}</a>`)}</nav>
    ${menu && html`<${Sheet} title=${acc.name} onClose=${() => setMenu(false)}><p class="mute" style="margin-bottom:16px">${acc.role === 'am' ? 'Acquisition Manager (AM)' : 'Admin (WPP or ITC)'}, login ID ${acc.loginId}. Sample data, resets on reload.</p><div class="stack">
      ${canField && html`<${LocationSwitch}/>`}<button class="btn line full" onClick=${leave}><${Icon} n="out"/>Log out</button></div></${Sheet}>`}
    ${canField && html`<${LocationAsk}/>`}<${Toaster}/></div>`;
}

const root = document.getElementById('app');
root.textContent = '';
resume(Object.keys(HOME));
render(html`<${App}/>`, root);
