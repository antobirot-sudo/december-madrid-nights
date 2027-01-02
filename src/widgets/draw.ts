/* Instruments en SVG pour les widgets : même géométrie que dans l’application, figée à l’instant de la mise à jour. */
import { TAU, weekScale } from '../lib/dial';

const f = (n: number) => n.toFixed(1);
const at = (c: number, r: number, a: number) => `${f(c + Math.sin(a) * r)} ${f(c - Math.cos(a) * r)}`;
const svg = (s: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" fill="none">${body}</svg>`;
const SHADES = ['#1162BF', '#4C8FDD', '#A3C9F0'];

export function ring(c: number, r: number, gap: number, n: number, rows: number, lit?: [number, number]) {
  let out = '';
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, on = !lit || (a - lit[0] + TAU) % TAU <= (lit[1] - lit[0] + TAU) % TAU;
    out += `<circle cx="${f(c + Math.sin(a) * (r + j * gap))}" cy="${f(c - Math.cos(a) * (r + j * gap))}" r="${(gap * (0.36 - (j / rows) * 0.14) * (lit && on ? 1.2 : 1)).toFixed(2)}" fill="${on ? SHADES[j] ?? SHADES[2] : '#D2E3F5'}"/>`;
  }
  return out;
}
const ticks = (c: number, r: number, n: number, every: number) => { let a = ''; for (let i = 0; i < n; i++) { const t = (i / n) * TAU; a += `M${at(c, r, t)}L${at(c, r - (i % every ? r * 0.05 : r * 0.1), t)}`; } return `<path d="${a}" stroke="#091C33" stroke-width="${Math.max(0.9, r * 0.014).toFixed(2)}" stroke-linecap="round" stroke-opacity="0.8"/>`; };
function arc(c: number, r: number, a: number, b: number, w: number, color = '#166ADC', cap = 'butt') {
  const e = Math.min(b, a + TAU * 0.9999), big = e - a > Math.PI ? 1 : 0;
  return e - a < 0.002 ? '' : `<path d="M${at(c, r, a)}A${f(r)} ${f(r)} 0 ${big} 1 ${at(c, r, e)}" stroke="${color}" stroke-width="${f(w)}" stroke-linecap="${cap}"/>`;
}
const bead = (c: number, r: number, a: number, s: number) => { const x = c + Math.sin(a) * r, y = c - Math.cos(a) * r; return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(s)}" fill="#FFFFFF" stroke="#CBDFF4" stroke-width="0.8"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(s * 0.56)}" fill="#166ADC"/><circle cx="${f(x - s * 0.18)}" cy="${f(y - s * 0.2)}" r="${f(s * 0.15)}" fill="#FFFFFF"/>`; };

export function weekSvg(size: number, parts: number[], goal: number | null) {
  const c = size / 2, gap = size * 0.021, r = c - gap * 2.6, total = parts.reduce((a, b) => a + b, 0), full = Math.max(total, weekScale(total, goal)); let a = 0, body = ring(c, r, gap, 96, 3) + ticks(c, r * 0.95, 60, 5);
  parts.slice(0, 24).forEach((m, i, l) => { const b = a + (m / full) * TAU; body += arc(c, r * 0.895, a + (i ? 0.02 : 0), b - (i < l.length - 1 ? 0.02 : 0), r * 0.085); a = b; });
  return svg(size, body + bead(c, r * 0.915, a, Math.max(5, r * 0.11)));
}
export function sleepSvg(size: number, bed: number, wake: number) {
  const c = size / 2, gap = size * 0.023, r = c - gap * 2.6, known = bed >= 0 && wake >= 0, a = (bed / 1440) * TAU, b = (wake / 1440) * TAU, e = b < a ? b + TAU : b;
  return svg(size, ring(c, r, gap, 84, 3, known ? [a, b] : [0, -0.001]) + ticks(c, r * 0.94, 24, 6) + (known ? arc(c, r, a, e, 1.6) + bead(c, r, a, r * 0.1) + bead(c, r, b, r * 0.1) : ''));
}
export function waterSvg(size: number, ratio: number, top = 0.6) {
  const c = size / 2, gap = size * 0.022, r = c - gap * 2.6, R = r * 0.9, s = R * 0.082; let body = ring(c, r, gap, 84, 3);
  const sheet = (ph: number, lift: number, hot: string, cold: string, k: number) => {
    for (let x = -R; x <= R; x += s) { const u = x / R, y0 = R - (0.1 + ratio * top) * 2 * R + lift + (Math.sin(u * 2.6 + ph) * 0.62 + Math.sin(u * 4.3 - ph) * 0.2) * R * 0.15; for (let j = 0; ; j++) { const y = y0 + j * s; if (y > R) break; if (Math.hypot(x, y) > R - 1) continue; const q = Math.min(1, (y - y0) / (R * 1.1)); body += `<circle cx="${f(c + x)}" cy="${f(c + y)}" r="${(s * (0.42 - q * 0.16)).toFixed(2)}" fill="${q < 0.35 ? hot : cold}" fill-opacity="${((1 - q * 0.8) * k).toFixed(2)}"/>`; } }
  };
  if (ratio > 0) { sheet(3.6, -R * 0.05, '#B5D5F8', '#D7E8FB', 0.8); sheet(1.5, R * 0.04, '#166ADC', '#6FAAF0', 1); }
  return svg(size, body);
}
