// Noodle strands: parallel lines along a looping curve, drawn piece by piece so later loops pass over earlier ones.
import { html } from '../vendor/preact.js';
const at = (t, a, b) => [a * t - b * Math.sin(t), -b * Math.cos(t)];
const line = (from, to, off, a, b) => {
  const n = Math.max(12, Math.ceil((to - from) * 22)), p = [];
  for (let i = 0; i <= n; i++) {
    const t = from + (to - from) * i / n, [x, y] = at(t, a, b), dx = a - b * Math.cos(t), dy = b * Math.sin(t), l = Math.hypot(dx, dy) || 1;
    p.push(`${(x - dy / l * off).toFixed(1)} ${(y + dx / l * off).toFixed(1)}`);
  }
  return 'M' + p.join('L');
};
const PI = Math.PI;
function build({ from, to, a, b, n, gap }) {
  const cut = PI / 2, parts = [];
  for (let t = from; t < to - .01; t += cut) parts.push({ band: line(t, Math.min(to, t + cut), 0, a, b), s: Array.from({ length: n }, (_, i) => line(t - .08, Math.min(to, t + cut) + .08, (i - (n - 1) / 2) * gap, a, b)) });
  return parts;
}
const HERO = build({ from: -PI * 7.2, to: PI * 3.4, a: 46, b: 122, n: 5, gap: 17 });
const POSTER = build({ from: -PI * 9, to: PI * 9, a: 60, b: 170, n: 7, gap: 19 });
const Draw = ({ parts, w, band, ground, tint }) => parts.map((p, k) => html`<g key=${k}><path d=${p.band} stroke=${ground} stroke-width=${band}/>${p.s.map((d, i) => html`<path key=${i} d=${d} stroke=${tint(i)} stroke-width=${w}/>`)}</g>`);
export const Noodles = () => html`<svg class="noodles" viewBox="-170 -166 420 332" fill="none" aria-hidden="true"><${Draw} parts=${HERO} w=${10} band=${88} ground="var(--tone)" tint=${() => 'currentColor'}/></svg>`;
const TINT = ['#fff', '#ffc2a0', '#fff', '#fb9a66', '#fff', '#ffc2a0', '#fff'];
export const PosterNoodles = () => html`<svg viewBox="-1500 -245 3000 490" fill="none" aria-hidden="true"><${Draw} parts=${POSTER} w=${12} band=${146} ground="var(--orange)" tint=${i => TINT[i]}/></svg>`;
