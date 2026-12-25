// Location for photos. Nothing is read until the person says yes in the app and in the browser's own prompt.
import { useState, useEffect } from '../vendor/preact.js';
const KEY = 'yp-demo-location', has = 'geolocation' in navigator;
let choice = null, perm = 'prompt', last = null, busy = null, ver = 0;
try { choice = localStorage.getItem(KEY); } catch {}
const subs = new Set(), emit = () => { ver++; subs.forEach(f => f(ver)); };
if (has) navigator.permissions?.query({ name: 'geolocation' }).then(p => { perm = p.state; emit(); p.onchange = () => { perm = p.state; emit(); }; }).catch(() => {});

// none: no location on this device. ask: not decided yet. off: said no in the app. blocked: the browser says no. on: ready.
export const locState = () => !has ? 'none' : choice === 'on' ? (perm === 'denied' ? 'blocked' : 'on') : choice === 'off' ? 'off' : 'ask';
export function useLocate() { const [, set] = useState(0); useEffect(() => { subs.add(set); set(ver); return () => subs.delete(set); }, []); return locState(); }
const choose = v => { choice = v; try { localStorage.setItem(KEY, v); } catch {} emit(); };

const read = () => busy || (busy = new Promise(done => navigator.geolocation.getCurrentPosition(
  g => { perm = 'granted'; last = { lat: +g.coords.latitude.toFixed(6), lng: +g.coords.longitude.toFixed(6), acc: Math.round(g.coords.accuracy), at: Date.now(), src: 'phone' }; done(last); },
  e => { if (e.code === 1) perm = 'denied'; done(null); },
  { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 })).then(v => { busy = null; emit(); return v; }));

export const turnOff = () => { last = null; choose('off'); };
export async function turnOn() { choose('on'); const f = await read(); return { state: locState(), found: !!f }; }
// Called when a camera opens, so the place is usually ready by the time the photo is taken.
export const warm = () => { if (locState() === 'on') read(); };
export async function whereNow() {
  if (locState() !== 'on') return null;
  if (last && Date.now() - last.at < 30000) return last;
  return (await read()) || (last && Date.now() - last.at < 120000 ? last : null);
}
