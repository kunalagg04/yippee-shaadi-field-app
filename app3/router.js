// Each screen is a plain #name, so the phone's back button works.
import { useState, useEffect } from '../vendor/preact.js';
const trail = [];
export const here = () => location.hash.slice(1);
export const go = to => { if (here() !== to) location.hash = to; };
export const swap = to => { trail.pop(); history.replaceState(null, '', '#' + to); trail.push(to); dispatchEvent(new Event('route')); };
export const back = parent => { if (trail.length > 1 && trail[trail.length - 2] === parent) history.back(); else swap(parent); };
export function useRoute() {
  const [r, set] = useState(here());
  useEffect(() => {
    trail.push(here());
    const on = () => { const h = here(); if (trail[trail.length - 1] !== h) { if (trail[trail.length - 2] === h) trail.pop(); else trail.push(h); } set(h); };
    addEventListener('hashchange', on); addEventListener('route', on);
    return () => { removeEventListener('hashchange', on); removeEventListener('route', on); };
  }, []);
  return r;
}
