import { html, render, useState, useEffect } from '../vendor/preact.js';
import { useStore, account, startDemo, endDemo } from './store.js';
import { Icon, Toaster, Sheet } from './ui.js';
import { useRoute, swap, go } from './router.js';
import { initials } from './util.js';
import * as F from './field.js';
import * as O from './office.js';
import { PosterNoodles } from './noodles.js';

const TABS = {
  am: [['attendance', 'Attendance', 'attendance'], ['onboarding', 'Onboarding', 'onboarding'], ['free', 'Free Sampling', 'free'], ['paid', 'Paid Sampling', 'paid']],
  office: [['office', 'Overview', 'home'], ['office-caterers', 'Caterers', 'list'], ['office-events', 'Events', 'events'], ['office-attendance', 'Attendance', 'attendance'], ['office-team', 'Team', 'team']],
};

// The demo has no accounts: visitors pick a side of the app and get fresh sample data.
function Login() {
  const enter = to => { swap(to); startDemo(); };
  return html`<div class="login"><div class="poster"><${PosterNoodles}/><h1>YiPPee!<br/>Shaadi</h1></div><div class="side">
    <h2 style="font-size:28px;letter-spacing:-.032em">Try the field app</h2>
    <p class="mute" style="margin-top:6px">This demo runs on made-up data. You can change anything, and it all resets when you reload.</p>
    <div class="stack"><button class="btn full" onClick=${() => enter('attendance')}>Open the manager app</button>
    <button class="btn line full" onClick=${() => enter('office')}>Open the back office</button></div></div></div>`;
}

function screen(route, me) {
  const m = (re, f) => { const x = route.match(re); return x && f(x); };
  return m(/^office-caterer-(.+)$/, x => html`<${O.CatererEdit} id=${x[1]}/>`) || m(/^office-event-(.+)$/, x => html`<${O.EventEdit} id=${x[1]}/>`)
    || m(/^lead-(.+)$/, x => html`<${F.LeadPage} id=${x[1]}/>`) || m(/^signoff(?:-(.+))?$/, x => html`<${F.SignOff} lead=${x[1]}/>`) || m(/^trained-(.+)$/, x => html`<${F.TrainingView} id=${x[1]}/>`)
    || m(/^train(?:-(.+))?$/, x => html`<${F.Training} lead=${x[1]}/>`) || m(/^start-(free|paid)$/, x => html`<${F.StartEvent} type=${x[1]}/>`) || m(/^report-(.+)$/, x => html`<${F.Report} id=${x[1]}/>`)
    || ({ attendance: () => html`<${F.Attendance} me=${me}/>`, onboarding: () => html`<${F.Onboarding} me=${me} tab="onboarding"/>`, training: () => html`<${F.Onboarding} me=${me} tab="training"/>`, free: () => html`<${F.Sampling} type="free" me=${me}/>`, paid: () => html`<${F.Sampling} type="paid" me=${me}/>`,
      office: () => html`<${O.Overview} me=${me}/>`, 'office-caterers': () => html`<${O.Caterers} me=${me}/>`, 'office-events': () => html`<${O.Events} me=${me}/>`, 'office-attendance': () => html`<${O.AttendanceLog} me=${me}/>`, 'office-team': () => html`<${O.Team} me=${me}/>`, 'office-add': () => html`<${O.CatererEdit}/>`, 'office-import': () => html`<${O.Import}/>` }[route]?.());
}
const tabOf = (r, S) => {
  if (r.startsWith('office')) return r.startsWith('office-caterer') || r === 'office-add' || r === 'office-import' ? 'office-caterers' : r.startsWith('office-event') ? 'office-events' : r;
  if (/^(lead|signoff|train|trained|training)\b/.test(r)) return 'onboarding';
  const t = r.match(/^start-(\w+)/)?.[1] || (r.startsWith('report-') && S.data.events[r.slice(7)]?.type); return t || r;
};

function App() {
  const S = useStore(), route = useRoute(), acc = account(), [menu, setMenu] = useState(false);
  const inOffice = route.startsWith('office'), side = inOffice ? 'office' : 'am', canOffice = acc && (acc.role === 'office' || S.mode === 'demo' || (S.owner && S.session.owner)), canField = acc?.role === 'am';
  useEffect(() => { document.querySelector('.main')?.scrollTo(0, 0); }, [route]);
  useEffect(() => { if (acc && ((inOffice && !canOffice) || (!inOffice && !canField) || !screen(route, null))) swap(canField ? 'attendance' : 'office'); }, [acc?.id, route, canOffice, canField]);
  if (!acc) return html`<${Login}/><${Toaster}/>`;
  const me = html`<button class="me" aria-label="Your profile" onClick=${() => setMenu(true)}>${initials(acc.name)}</button>`, cur = tabOf(route, S);
  const leave = () => { setMenu(false); endDemo(); swap(''); };
  return html`<div class="shell">
    <div class="strip"><span>Demo with sample data. Nothing is saved.</span><button onClick=${leave}>Leave demo</button></div>
    <main class="main"><div key=${route}>${screen(route, me)}</div></main>
    <nav class="nav" aria-label="Main"><div class="brand"><p>YiPPee!<br/>Shaadi</p></div>${TABS[side].map(([to, t, i]) => html`<a key=${to} href=${'#' + to} class=${'t-' + to} aria-current=${cur === to ? 'page' : undefined}><span><${Icon} n=${i}/></span>${t}</a>`)}</nav>
    ${menu && html`<${Sheet} title=${acc.name} onClose=${() => setMenu(false)}><p class="mute" style="margin-bottom:16px">${acc.role === 'am' ? 'Acquisition manager' : 'Back office'}, login ID ${acc.loginId}</p><div class="stack">
      ${canOffice && canField && html`<button class="btn alt full" onClick=${() => { setMenu(false); go(inOffice ? 'attendance' : 'office'); }}><${Icon} n="swap"/>${inOffice ? 'Open manager app' : 'Open back office'}</button>`}
      <button class="btn line full" onClick=${leave}><${Icon} n="out"/>Leave demo</button></div></${Sheet}>`}
    <${Toaster}/></div>`;
}

const root = document.getElementById('app');
root.textContent = '';
render(html`<${App}/>`, root);
