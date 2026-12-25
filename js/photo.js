// Shrinks a picture before upload, and reads its place and time from EXIF first.
import { savePhoto } from './store.js';
function exif(buf) {
  const v = new DataView(buf), out = {};
  if (v.byteLength < 12 || v.getUint16(0) !== 0xffd8) return out;
  let p = 2;
  while (p + 10 < v.byteLength) {
    const mark = v.getUint16(p); if ((mark & 0xff00) !== 0xff00 || mark === 0xffda) break;
    const len = v.getUint16(p + 2);
    if (mark === 0xffe1 && v.getUint32(p + 4) === 0x45786966) {
      const t = p + 10, le = v.getUint16(t) === 0x4949, u16 = o => v.getUint16(o, le), u32 = o => v.getUint32(o, le);
      const dir = off => { const r = {}, b = t + off, n = u16(b); for (let i = 0; i < n; i++) { const e = b + 2 + i * 12; r[u16(e)] = e; } return r; };
      const at = e => t + u32(e + 8), rat = o => u32(o) / (u32(o + 4) || 1), chr = o => String.fromCharCode(v.getUint8(o));
      const top = dir(u32(t + 4));
      if (top[0x8825]) {
        const g = dir(u32(top[0x8825] + 8));
        if (g[2] && g[4]) {
          const deg = e => { const o = at(e); return rat(o) + rat(o + 8) / 60 + rat(o + 16) / 3600; };
          const lat = deg(g[2]) * (g[1] && chr(g[1] + 8) === 'S' ? -1 : 1), lng = deg(g[4]) * (g[3] && chr(g[3] + 8) === 'W' ? -1 : 1);
          if (Number.isFinite(lat) && Number.isFinite(lng) && (lat || lng)) Object.assign(out, { lat, lng });
        }
      }
      if (top[0x8769]) {
        const x = dir(u32(top[0x8769] + 8)), e = x[0x9003];
        if (e) { let s = ''; for (let i = 0, o = at(e); i < 19; i++) s += chr(o + i); const m = s.match(/(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/); if (m) out.taken = new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime(); }
      }
      break;
    }
    p += 2 + len;
  }
  return out;
}
const phoneGps = () => new Promise(res => {
  if (!navigator.geolocation) return res(null);
  const t = setTimeout(() => res(null), 8000), end = v => { clearTimeout(t); res(v); };
  try { navigator.geolocation.getCurrentPosition(g => end({ lat: g.coords.latitude, lng: g.coords.longitude, src: 'phone' }), () => end(null), { enableHighAccuracy: true, timeout: 7500, maximumAge: 60000 }); } catch { end(null); }
});
async function shrink(file) {
  let img;
  try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { throw new Error('That file didn’t open as a photo. Use a JPEG or PNG picture.'); }
  const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); img.close?.();
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('The photo couldn’t be prepared. Try again.')), 'image/jpeg', .8));
}
export async function takePhoto(file, geo) {
  let meta = {}; try { meta = exif(await file.slice(0, 262144).arrayBuffer()); } catch {}
  const place = geo ? phoneGps() : null;
  const saved = await savePhoto(await shrink(file));
  const out = { ...saved, at: Date.now(), taken: meta.taken || file.lastModified || Date.now() };
  if (geo) { const g = Number.isFinite(meta.lat) ? { lat: meta.lat, lng: meta.lng, src: 'photo' } : await place; if (g) Object.assign(out, { lat: +g.lat.toFixed(6), lng: +g.lng.toFixed(6), src: g.src }); }
  return out;
}
export function readPlace(s) {
  const n = '(-?\\d{1,3}\\.\\d{2,})';
  const m = s.match(new RegExp(`!3d${n}!4d${n}`)) || s.match(new RegExp(`[@=/]${n},\\s*${n}`)) || s.match(new RegExp(`${n}[,\\s]+${n}`));
  if (!m) return null;
  const lat = +m[1], lng = +m[2];
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat: +lat.toFixed(6), lng: +lng.toFixed(6) } : null;
}
