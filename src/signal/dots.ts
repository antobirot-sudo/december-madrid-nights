/* Écriture matricielle : chaque signe est un tracé, échantillonné en points régulièrement espacés. */
type Seg = ['l', number, number, number, number] | ['a', number, number, number, number, number, number] | ['q', number, number, number, number, number, number] | ['d', number, number];
// l : ligne · a : arc (cx, cy, rx, ry, degrés début, fin) · q : courbe · d : point seul. y vers le bas, hauteur = 1.
const GLYPHS: Record<string, { w: number; s: Seg[] }> = {
  '0': { w: 0.6, s: [['a', 0.3, 0.5, 0.28, 0.48, -90, 262]] },
  '1': { w: 0.5, s: [['l', 0.06, 0.2, 0.27, 0.02], ['l', 0.27, 0.1, 0.27, 0.98], ['l', 0.04, 0.98, 0.21, 0.98], ['l', 0.33, 0.98, 0.5, 0.98]] },
  '2': { w: 0.58, s: [['a', 0.3, 0.29, 0.26, 0.27, -170, 28], ['l', 0.49, 0.48, 0.04, 0.98], ['l', 0.12, 0.98, 0.57, 0.98]] },
  '3': { w: 0.58, s: [['a', 0.28, 0.26, 0.25, 0.24, -160, 80], ['a', 0.28, 0.735, 0.28, 0.245, -80, 160], ['d', 0.22, 0.49]] },
  '4': { w: 0.62, s: [['l', 0.43, 0.02, 0.43, 0.98], ['l', 0.37, 0.1, 0.02, 0.7], ['l', 0.1, 0.72, 0.36, 0.72], ['l', 0.51, 0.72, 0.62, 0.72]] },
  '5': { w: 0.58, s: [['l', 0.52, 0.02, 0.12, 0.02], ['l', 0.11, 0.1, 0.08, 0.45], ['a', 0.27, 0.68, 0.29, 0.3, -122, 155]] },
  '6': { w: 0.6, s: [['a', 0.3, 0.68, 0.28, 0.3, -170, 180], ['q', 0.46, 0.02, 0.12, 0.26, 0.03, 0.6]] },
  '7': { w: 0.56, s: [['l', 0.02, 0.02, 0.54, 0.02], ['l', 0.52, 0.11, 0.19, 0.98]] },
  '8': { w: 0.58, s: [['a', 0.29, 0.25, 0.22, 0.23, 90, 440], ['a', 0.29, 0.74, 0.27, 0.245, -76, 256]] },
  '9': { w: 0.6, s: [['a', 0.3, 0.32, 0.28, 0.3, 0, 350], ['q', 0.57, 0.4, 0.48, 0.74, 0.14, 0.98]] },
  ':': { w: 0.16, s: [['d', 0.08, 0.32], ['d', 0.08, 0.74]] },
  ',': { w: 0.16, s: [['d', 0.09, 0.95], ['d', 0.06, 1.06]] },
  '.': { w: 0.14, s: [['d', 0.07, 0.96]] },
  ' ': { w: 0.24, s: [] },
  '-': { w: 0.4, s: [['l', 0.04, 0.55, 0.36, 0.55]] },
  '—': { w: 0.6, s: [['l', 0.04, 0.55, 0.56, 0.55]] },
  '/': { w: 0.4, s: [['l', 0.36, 0.02, 0.04, 0.98]] },
  '%': { w: 0.66, s: [['l', 0.54, 0.06, 0.12, 0.94], ['a', 0.13, 0.2, 0.11, 0.14, 0, 300], ['a', 0.53, 0.8, 0.11, 0.14, 0, 300]] },
  m: { w: 0.78, s: [['l', 0.04, 0.4, 0.04, 0.98], ['a', 0.22, 0.58, 0.17, 0.17, -160, 0], ['l', 0.39, 0.67, 0.39, 0.98], ['a', 0.57, 0.58, 0.17, 0.17, -160, 0], ['l', 0.74, 0.67, 0.74, 0.98]] },
  i: { w: 0.14, s: [['d', 0.07, 0.17], ['l', 0.07, 0.4, 0.07, 0.98]] },
  n: { w: 0.46, s: [['l', 0.04, 0.4, 0.04, 0.98], ['a', 0.23, 0.59, 0.19, 0.18, -160, 0], ['l', 0.42, 0.68, 0.42, 0.98]] },
  h: { w: 0.48, s: [['l', 0.04, 0.02, 0.04, 0.98], ['a', 0.24, 0.6, 0.2, 0.19, -160, 0], ['l', 0.44, 0.69, 0.44, 0.98]] },
  k: { w: 0.44, s: [['l', 0.04, 0.02, 0.04, 0.98], ['l', 0.4, 0.42, 0.12, 0.68], ['l', 0.2, 0.75, 0.42, 0.98]] },
  g: { w: 0.5, s: [['a', 0.25, 0.68, 0.21, 0.28, 10, 350], ['l', 0.46, 0.42, 0.46, 1.06], ['a', 0.25, 1.06, 0.21, 0.18, 20, 150]] },
  L: { w: 0.5, s: [['l', 0.04, 0.02, 0.04, 0.98], ['l', 0.13, 0.98, 0.48, 0.98]] },
  s: { w: 0.4, s: [['a', 0.2, 0.54, 0.15, 0.14, -20, -250], ['a', 0.2, 0.83, 0.16, 0.15, -90, 160]] },
};

/* Icônes en points (boîte 1 × 1). */
export const ICONS: Record<string, Seg[]> = {
  home: [['l', 0.08, 0.5, 0.5, 0.1], ['l', 0.58, 0.18, 0.92, 0.5], ['l', 0.2, 0.52, 0.2, 0.92], ['l', 0.8, 0.52, 0.8, 0.92], ['l', 0.3, 0.92, 0.38, 0.92], ['l', 0.62, 0.92, 0.72, 0.92], ['l', 0.4, 0.82, 0.4, 0.66], ['l', 0.5, 0.62, 0.51, 0.62], ['l', 0.6, 0.66, 0.6, 0.82]],
  sport: [['l', 0.36, 0.5, 0.64, 0.5], ['l', 0.27, 0.26, 0.27, 0.74], ['l', 0.73, 0.26, 0.73, 0.74], ['l', 0.13, 0.34, 0.13, 0.66], ['l', 0.87, 0.34, 0.87, 0.66], ['d', 0.02, 0.5], ['d', 0.98, 0.5], ['d', 0.2, 0.22], ['d', 0.2, 0.78], ['d', 0.8, 0.22], ['d', 0.8, 0.78]],
  health: [['q', 0.5, 0.92, 0.08, 0.64, 0.07, 0.36], ['a', 0.285, 0.34, 0.215, 0.2, -165, -25], ['d', 0.5, 0.33], ['a', 0.715, 0.34, 0.215, 0.2, -155, -15], ['q', 0.93, 0.36, 0.92, 0.64, 0.57, 0.86]],
  evo: [['d', 0.08, 0.9], ['l', 0.28, 0.72, 0.28, 0.9], ['l', 0.49, 0.52, 0.49, 0.9], ['l', 0.7, 0.32, 0.7, 0.9], ['l', 0.91, 0.1, 0.91, 0.9]],
  echo: [['a', 0.5, 0.5, 0.42, 0.42, 0, 342], ['a', 0.5, 0.5, 0.24, 0.24, 20, 330], ['d', 0.5, 0.5]],
};

const cache = new Map<string, Float32Array>();
/** Points [x, y, …] d’une liste de tracés, espacés de `sp` (en fraction de la hauteur). */
function sample(key: string, segs: Seg[], sp: number): Float32Array {
  const k = `${key}|${sp}`;
  const hit = cache.get(k);
  if (hit) return hit;
  const out: number[] = [];
  for (const s of segs) {
    if (s[0] === 'd') { out.push(s[1], s[2]); continue; }
    const f = s[0] === 'l' ? (t: number) => [s[1] + (s[3] - s[1]) * t, s[2] + (s[4] - s[2]) * t]
      : s[0] === 'a' ? (t: number) => { const a = ((s[5] + (s[6] - s[5]) * t) * Math.PI) / 180; return [s[1] + Math.cos(a) * s[3], s[2] + Math.sin(a) * s[4]]; }
      : (t: number) => { const u = 1 - t; return [u * u * s[1] + 2 * u * t * s[3] + t * t * s[5], u * u * s[2] + 2 * u * t * s[4] + t * t * s[6]]; };
    let len = 0; let p = f(0); const M = 48; const acc = [0];
    for (let i = 1; i <= M; i++) { const q = f(i / M); len += Math.hypot(q[0] - p[0], q[1] - p[1]); acc.push(len); p = q; }
    const n = Math.max(1, Math.round(len / sp));
    for (let i = 0; i <= n; i++) { const target = (i / n) * len; let j = 1; while (j < M && acc[j] < target) j++; const t = (j - 1 + (target - acc[j - 1]) / Math.max(1e-6, acc[j] - acc[j - 1])) / M; const q = f(t); out.push(q[0], q[1]); }
  }
  const r = new Float32Array(out);
  cache.set(k, r);
  return r;
}

const GAP = 0.13;
export function textWidth(str: string) { let w = 0; for (const ch of str) w += (GLYPHS[ch]?.w ?? 0.3) + GAP; return Math.max(0, w - GAP); }
/** Points d’un texte, centrés en (0, 0), en unités de hauteur ; [x, y, index du signe]. */
export function textDots(str: string, sp = 0.088): Float32Array {
  const k = `T|${str}|${sp}`; const hit = cache.get(k); if (hit) return hit;
  const out: number[] = []; let x = -textWidth(str) / 2; let gi = 0;
  for (const ch of str) { const g = GLYPHS[ch]; if (g) { const d = sample(ch, g.s, sp); for (let i = 0; i < d.length; i += 2) out.push(x + d[i], d[i + 1] - 0.5, gi); } x += (g?.w ?? 0.3) + GAP; gi++; }
  const r = new Float32Array(out); if (cache.size > 900) cache.clear(); cache.set(k, r); return r;
}
export const iconDots = (name: string, sp = 0.105) => sample(`I:${name}`, ICONS[name] ?? ICONS.echo, sp);
