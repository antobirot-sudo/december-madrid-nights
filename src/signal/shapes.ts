/* Formes de NIVAL · SIGNAL : chaque scène est un nuage de N points (x, y, z, groupe + luminosité).
   Repère : x ∈ [-1, 1] = largeur de l’écran, y vers le haut, origine = ancre de la scène.
   Le groupe (partie entière de w) dit au shader comment le point bouge ; la partie décimale est sa lumière. */

export const N = 18000;
export type SceneName = 'logo' | 'home' | 'sport' | 'drop' | 'evo' | 'echo' | 'timer' | 'moon' | 'face' | 'body' | 'calm';

export const G = { dust: 0, ribbon: 1, terrain: 2, tree: 3, drop: 4, shellA: 5, shellB: 6, shellC: 7, tunnel: 8, rings: 9, rise: 10, droplet: 11, moon: 12, glint: 13, solid: 14, flat: 15 } as const;

/* Générateur pseudo-aléatoire stable : les formes sont identiques à chaque ouverture. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const ridge = (x: number, y: number) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 4; i++) { const n = 1 - Math.abs(noise(x * f + i * 17.3, y * f - i * 9.1) * 2 - 1); s += n * n * a; a *= 0.5; f *= 2.05; } return s; };
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

class Cloud {
  d = new Float32Array(N * 4);
  n = 0;
  add(x: number, y: number, z: number, g: number, b: number) {
    if (this.n >= N) return;
    const o = this.n * 4;
    this.d[o] = x; this.d[o + 1] = y; this.d[o + 2] = z; this.d[o + 3] = g + clamp(b, 0.001, 0.995);
    this.n++;
  }
  get left() { return N - this.n; }
}

/* Ruban de particules du bas d’écran : x, rangée (z) ; la hauteur est calculée dans le shader. */
function ribbon(c: Cloud, r: () => number, count: number, y0: number, amp = 1) {
  for (let i = 0; i < count; i++) { const v = r(); c.add(r() * 2.3 - 1.15, y0, v, G.ribbon, (0.2 + 0.75 * Math.pow(1 - v, 2.2)) * amp); }
}
function dust(c: Cloud, r: () => number, count: number, h = 2.1) {
  for (let i = 0; i < count; i++) c.add(r() * 2.2 - 1.1, (r() - 0.5) * 2 * h, r(), G.dust, 0.05 + 0.3 * r() * r());
}
function tree(c: Cloud, r: () => number, x: number, y: number, h: number, pts: number, light: number) {
  for (let i = 0; i < pts; i++) {
    const t = Math.pow(r(), 0.8); // 0 = base, 1 = cime
    const tier = (t * 7) % 1;
    const w = h * 0.3 * (1 - t) * (0.45 + 0.75 * (1 - tier));
    const s = r() * 2 - 1;
    const trunk = r() < 0.12;
    c.add(x + (trunk ? (r() - 0.5) * 0.006 : s * w), y + (trunk ? r() * h : t * h - Math.abs(s) * w * 0.35), 0.75, G.tree, light * (0.35 + 0.6 * t + (s > 0 ? 0.12 : 0)) * (0.6 + 0.4 * r()));
  }
}

/* ───────── Accueil : massif en 3D, crêtes, sapins, colline au premier plan ───────── */
function home(): Float32Array {
  const r = rng(11), c = new Cloud();
  const height = (X: number, Z: number) => {
    const wx = X + (noise(X * 3, Z * 3) - 0.5) * 0.16, wz = Z + (noise(X * 3 + 9, Z * 3) - 0.5) * 0.16;
    const pk = (px: number, pz: number, w: number, h: number, e = 1.35) => { const d = Math.hypot((wx - px) / w, (wz - pz) / (w * 0.62)); return Math.pow(Math.max(0, 1 - d), e) * h; };
    const base = Math.max(pk(0.08, 0.66, 1.02, 0.92), pk(0.22, 0.38, 0.72, 0.5), pk(-0.42, 0.74, 0.66, 0.46), pk(-0.95, 0.86, 0.55, 0.3), pk(0.86, 0.84, 0.62, 0.34));
    return base * (0.6 + 0.66 * ridge(X * 1.9 + 1.7 + Z * 0.9, Z * 1.5 - X * 0.8 + 2.4)) + 0.03 * noise(X * 4, Z * 5);
  };
  // passe de visibilité : du premier plan vers le fond, on garde ce qui dépasse l’horizon
  const ROWS = 230, COLS = 460;
  const hor = new Float32Array(COLS).fill(-9);
  const cand: number[] = [];
  for (let i = 0; i < ROWS; i++) {
    const Z = i / (ROWS - 1);
    const persp = 1 - 0.2 * Z;
    for (let j = 0; j < COLS; j++) {
      const sx = (j / (COLS - 1)) * 2.4 - 1.2;
      const X = sx / persp;
      const h = height(X, Z);
      const y = h * 0.86 * persp + Z * 0.3 - 0.36;
      if (y <= hor[j]) continue;
      const step = y - hor[j];
      hor[j] = y;
      const e = 0.012;
      const dx = (height(X + e, Z) - height(X - e, Z)) / (2 * e), dz = (height(X, Z + e) - height(X, Z - e)) / (2 * e);
      const nl = Math.hypot(dx, 1, dz);
      const lit = clamp((dx * 0.72 - dz * 0.2 + 0.55) / nl); // lumière venant de la gauche
      const curv = clamp((2 * h - height(X + 0.035, Z) - height(X - 0.035, Z)) * 17); // arêtes
      const line = 0.72 + 0.28 * Math.pow(0.5 + 0.5 * Math.cos(h * 150), 2); // courbes de niveau
      const b = clamp(0.1 + 0.62 * Math.pow(lit, 1.5) + 0.42 * curv) * (0.34 + 0.72 * clamp(h * 1.7)) * line * (0.6 + 0.4 * clamp(step * 200));
      cand.push(sx, y, 0.35 - Z * 0.3, b);
    }
  }
  const total = cand.length / 4;
  const want = 10800;
  let guard = 0;
  while (c.n < want && guard++ < 600000) {
    const k = Math.floor(r() * total) * 4;
    const b = cand[k + 3];
    if (r() > Math.pow(b, 0.8) * 0.95 + 0.03) continue;
    c.add(cand[k] + (r() - 0.5) * 0.004, cand[k + 1] + (r() - 0.5) * 0.002, cand[k + 2], G.terrain, b * 0.95);
  }
  // colline au premier plan : lignes topographiques serrées
  const hill = (x: number) => -0.62 + 0.3 * Math.pow(clamp((x + 0.35) / 1.5), 1.5) + 0.03 * Math.sin(x * 5 + 1);
  for (let i = 0; i < 2600; i++) {
    const row = Math.floor(Math.pow(r(), 1.35) * 26), x = r() * 2.3 - 1.15;
    c.add(x, hill(x) - row * 0.011 - row * row * 0.0002 - 0.03 * Math.sin(x * 2.2 + row * 0.12), 0.7, G.terrain, (0.62 - row * 0.02) * (0.6 + 0.4 * Math.sin(x * 3 + row * 0.2)));
  }
  for (const [x, h, k] of [[0.98, 0.3, 1], [0.86, 0.35, 1], [0.74, 0.26, 0.9], [0.62, 0.25, 0.95], [0.5, 0.29, 0.95], [0.4, 0.2, 0.8], [0.29, 0.17, 0.7], [0.14, 0.15, 0.7], [0.06, 0.18, 0.75], [-0.98, 0.17, 0.7], [-0.86, 0.22, 0.8], [-0.71, 0.29, 0.9], [-0.55, 0.24, 0.8], [-0.44, 0.16, 0.7], [-0.33, 0.11, 0.6]] as const) tree(c, r, x, hill(x) - 0.01, h, Math.round(120 * (h / 0.25)), k);
  ribbon(c, r, 1500, -1.62, 0.85);
  dust(c, r, c.left, 1.7);
  return c.d;
}

/* ───────── Sport : tunnel hyperbolique (rangée dans z, recalculée au défilement) ───────── */
function sport(): Float32Array {
  const r = rng(23), c = new Cloud();
  for (let i = 0; i < 12800; i++) {
    const col = Math.round((r() * 2 - 1) * 62) / 62;
    const x = Math.sign(col) * Math.pow(Math.abs(col), 0.86) * 1.12;
    c.add(x, 0, Math.round(r() * 58) / 58, G.tunnel, 0.75);
  }
  ribbon(c, r, 3600, -1.62);
  dust(c, r, c.left);
  return c.d;
}

/* ───────── Eau : goutte de révolution ───────── */
export const dropR = (t: number) => { // t : 0 = pointe, 1 = bas
  const a = t * Math.PI; return Math.sin(a) * Math.pow(Math.sin(a / 2), 1.55);
};
function drop(): Float32Array {
  const r = rng(31), c = new Cloud();
  const R = 0.61;
  for (let i = 0; i < 54; i++) {
    const t = (i + 0.5) / 54;
    const rad = dropR(t) * R * 1.0, y = Math.cos(t * Math.PI) * 0.7 + 0.02;
    const k = Math.max(6, Math.round(100 * Math.pow(rad / 0.5, 0.62)));
    for (let j = 0; j < k; j++) { const a = (j / k) * Math.PI * 2 + (i % 2) * (Math.PI / k); c.add(Math.cos(a) * rad, y, Math.sin(a) * rad, G.drop, 0.55); }
  }
  for (let i = 0; i < 1100; i++) { const a = r() * Math.PI * 2, q = Math.sqrt(r()); c.add(Math.cos(a) * q, 0, Math.sin(a) * q, G.droplet, 0.8); } // surface de l’eau, posée au niveau par le shader
  for (let i = 0; i < 4200; i++) { const v = r(); c.add(r() * 2.3 - 1.15, -0.05, v, G.flat, 0.2 + 0.7 * Math.pow(1 - v, 2)); }
  ribbon(c, r, 3600, -1.62);
  dust(c, r, c.left);
  return c.d;
}

/* ───────── Évolution : nappe qui monte ───────── */
function evo(): Float32Array {
  const r = rng(43), c = new Cloud();
  for (let i = 0; i < 12600; i++) c.add(Math.round((r() * 2.3 - 1.15) * 74) / 74 + (r() - 0.5) * 0.002, 0, Math.round(Math.pow(r(), 1.25) * 46) / 46, G.rise, 0.8);
  ribbon(c, r, 3200, -1.62);
  dust(c, r, c.left);
  return c.d;
}

/* ───────── ECHO : trois coques de points ───────── */
function echo(): Float32Array {
  const r = rng(59), c = new Cloud();
  const shell = (n: number, R: number, g: number, b: number) => { for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - y * y), a = i * 2.399963; c.add(Math.cos(a) * q * R, y * R, Math.sin(a) * q * R, g, b); } };
  shell(6400, 0.6, G.shellA, 0.55); shell(3800, 0.47, G.shellB, 0.7); shell(2000, 0.3, G.shellC, 0.9);
  ribbon(c, r, 3000, -1.62, 0.8);
  dust(c, r, c.left);
  return c.d;
}

/* ───────── Minuteur : anneaux concentriques + rubans ───────── */
function timer(): Float32Array {
  const r = rng(67), c = new Cloud();
  for (let k = 0; k < 17; k++) { const R = 0.2 + k * 0.036, n = Math.round(70 + k * 26); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; c.add(Math.cos(a) * R, Math.sin(a) * R, k / 17, G.rings, 0.1 + 0.2 * (k / 17)); } }
  for (let i = 0; i < 4200; i++) { const v = r(); c.add(r() * 2.3 - 1.15, -0.98, v, G.flat, 0.25 + 0.7 * Math.pow(1 - v, 2)); }
  ribbon(c, r, 5000, -1.5);
  dust(c, r, c.left);
  return c.d;
}

/* ───────── Sommeil : lune et reflet ───────── */
function moon(): Float32Array {
  const r = rng(71), c = new Cloud();
  const craters = Array.from({ length: 16 }, () => { const u = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - u * u); return [Math.cos(a) * q, u, Math.abs(Math.sin(a) * q), 0.1 + r() * 0.24]; });
  const n = 7600, R = 0.44;
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - y * y), a = i * 2.399963;
    const x = Math.cos(a) * q, z = Math.sin(a) * q;
    let b = 0.72 + 0.3 * (noise(x * 3 + 5, y * 3 + z) - 0.5);
    for (const [cx, cy, cz, cr] of craters) { const d = Math.hypot(x - cx, y - cy, z - cz) / cr; if (d < 1) b *= 0.42 + 0.3 * d; else if (d < 1.18) b *= 1.3; }
    c.add(x * R, y * R + 0.1, z * R, G.moon, clamp(b));
  }
  for (let i = 0; i < 4600; i++) { const v = Math.pow(r(), 0.7), w = 0.16 + v * 0.75; const s = (r() + r() + r()) / 1.5 - 1; c.add(s * w, -0.52 - Math.round(v * 34) / 34 * 0.5, v, G.glint, (1 - Math.abs(s)) * 0.85 * (1 - v * 0.5)); }
  for (let i = 0; i < 1900; i++) { const x = r() * 2.3 - 1.15; const top = 0.05 + 0.16 * ridge(x * 1.4 + 3, 2) + 0.07 * Math.abs(x); c.add(x, -0.52 + Math.pow(r(), 0.45) * top, 0.1, G.terrain, 0.15 + 0.25 * r()); }
  ribbon(c, r, 2200, -1.62, 0.7);
  dust(c, r, c.left);
  return c.d;
}

/* ───────── Visage abstrait : relief en 3D, sans traits personnels ───────── */
export function faceDepth(x: number, y: number) { // x ∈ [-1,1], y ∈ [-1,1] dans l’ovale
  const g = (cx: number, cy: number, sx: number, sy: number) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
  let z = Math.sqrt(Math.max(0, 1 - x * x * 0.92 - y * y * 0.62)) * 0.8;
  z += 0.24 * g(0, -0.09, 0.12, 0.13) + 0.13 * g(0, 0.1, 0.09, 0.24) + 0.06 * g(-0.13, -0.12, 0.08, 0.06) + 0.06 * g(0.13, -0.12, 0.08, 0.06); // nez
  z -= 0.17 * (g(-0.36, 0.17, 0.2, 0.1) + g(0.36, 0.17, 0.2, 0.1)); // orbites
  z += 0.07 * (g(-0.36, 0.31, 0.24, 0.06) + g(0.36, 0.31, 0.24, 0.06)); // arcades
  z += 0.055 * (g(-0.36, 0.155, 0.12, 0.05) + g(0.36, 0.155, 0.12, 0.05)); // paupières
  z += 0.09 * (g(-0.52, -0.1, 0.22, 0.16) + g(0.52, -0.1, 0.22, 0.16)); // pommettes
  z += 0.085 * g(0, -0.4, 0.22, 0.045) + 0.095 * g(0, -0.5, 0.19, 0.05) - 0.07 * g(0, -0.45, 0.25, 0.018); // lèvres
  z += 0.1 * g(0, -0.78, 0.2, 0.13) - 0.05 * g(0, -0.62, 0.2, 0.05); // menton
  return z;
}
export const faceHalf = (y: number) => (y > 0 ? Math.sqrt(Math.max(0, 1 - Math.pow(y / 1.02, 2.4))) * 0.98 : Math.sqrt(Math.max(0, 1 - Math.pow(-y / 1.03, 2.1))) * (1 - 0.2 * Math.pow(-y, 1.3)));
function face(): Float32Array {
  const r = rng(83), c = new Cloud();
  const S = 0.62, SX = 0.5;
  const e = 0.012;
  let guard = 0;
  while (c.n < 12000 && guard++ < 400000) {
    const y = r() * 2 - 1, hw = faceHalf(y);
    if (hw < 0.03) continue;
    const x = (r() * 2 - 1) * hw;
    const z = faceDepth(x, y);
    const dx = (faceDepth(x + e, y) - faceDepth(x - e, y)) / (2 * e), dy = (faceDepth(x, y + e) - faceDepth(x, y - e)) / (2 * e);
    const nl = Math.hypot(dx, dy, 1);
    const lit = clamp((-dx * -0.3 + -dy * 0.5 + 0.7) / nl);
    const rim = Math.pow(Math.abs(x) / hw, 7);
    const b = clamp(0.03 + 0.72 * Math.pow(lit, 2.6) + 0.4 * rim);
    if (r() > 0.12 + b) continue;
    c.add(x * SX, y * S, (z - 0.45) * 0.5, G.solid, b * 0.78);
  }
  ribbon(c, r, 3200, -1.62, 0.8);
  dust(c, r, c.left);
  return c.d;
}

/* ───────── Silhouette : volumes anatomiques stylisés ───────── */
type Cap = [number, number, number, number, number, number]; // x1,y1,x2,y2,r1,r2 (côté droit, miroir ajouté)
const BODY: { mirror: boolean; caps: Cap[] }[] = [
  { mirror: false, caps: [[0, 0.86, 0, 0.78, 0.085, 0.07], [0, 0.72, 0, 0.66, 0.045, 0.055], [0, 0.42, 0, 0.12, 0.145, 0.115], [0, 0.1, 0, 0.0, 0.12, 0.135]] },
  { mirror: true, caps: [[0.075, 0.5, 0.125, 0.51, 0.1, 0.085], [0.05, 0.62, 0.17, 0.58, 0.035, 0.045], [0.215, 0.555, 0.225, 0.52, 0.068, 0.06], [0.235, 0.5, 0.275, 0.27, 0.052, 0.04], [0.28, 0.24, 0.32, 0.0, 0.042, 0.024], [0.325, -0.03, 0.335, -0.1, 0.026, 0.018], [0.085, -0.02, 0.105, -0.4, 0.092, 0.056], [0.105, -0.45, 0.112, -0.82, 0.058, 0.03], [0.115, -0.87, 0.14, -0.91, 0.03, 0.022]] },
];
function body(): Float32Array {
  const r = rng(97), c = new Cloud();
  const caps: Cap[] = [];
  for (const g of BODY) for (const k of g.caps) { caps.push(k); if (g.mirror) caps.push([-k[0], k[1], -k[2], k[3], k[4], k[5]]); }
  const area = caps.map((k) => (Math.hypot(k[2] - k[0], k[3] - k[1]) + k[4] + k[5]) * (k[4] + k[5]));
  const sum = area.reduce((a, b) => a + b, 0);
  const inside = (x: number, y: number, z: number, skip: number) => caps.some((k, i) => { if (i === skip) return false; const vx = k[2] - k[0], vy = k[3] - k[1]; const t = clamp(((x - k[0]) * vx + (y - k[1]) * vy) / (vx * vx + vy * vy)); return Math.hypot(x - k[0] - vx * t, y - k[1] - vy * t, z) < (k[4] + (k[5] - k[4]) * t) * 0.965; });
  caps.forEach((k, ci) => {
    const n = Math.round((area[ci] / sum) * 13500);
    const vx = k[2] - k[0], vy = k[3] - k[1], L = Math.hypot(vx, vy) || 1e-4, px = -vy / L, py = vx / L;
    for (let i = 0; i < n; i++) {
      const u = r() * (L + k[4] + k[5]) - k[4], a = r() * Math.PI * 2;
      const t = clamp(u / L); let q = k[4] + (k[5] - k[4]) * t;
      const over = u < 0 ? -u / k[4] : u > L ? (u - L) / k[5] : 0;
      q *= Math.sqrt(Math.max(0, 1 - over * over));
      const x = k[0] + (vx / L) * u + px * Math.cos(a) * q, y = k[1] + (vy / L) * u + py * Math.cos(a) * q, z = Math.sin(a) * q;
      if (inside(x, y, z, ci)) continue;
      const edge = Math.pow(Math.abs(Math.cos(a)), 3);
      c.add(x * 0.94, y * 0.82, z * 0.9, G.solid, z < 0 ? 0.1 : 0.2 + 0.5 * edge + 0.25 * clamp(Math.cos(a) * px + 0.2));
    }
  });
  ribbon(c, r, 3000, -1.62, 0.8);
  dust(c, r, c.left);
  return c.d;
}

/* ───────── Logo : N en points ───────── */
function logo(): Float32Array {
  const r = rng(101), c = new Cloud();
  const P = [[-0.3, -0.26], [-0.17, 0.26], [0.13, -0.26], [0.26, 0.26]];
  const dots: [number, number][] = [];
  for (let s = 0; s < 3; s++) for (let i = 0; i < 9; i++) { if (s && !i) continue; const t = i / 8; dots.push([P[s][0] + (P[s + 1][0] - P[s][0]) * t, P[s][1] + (P[s + 1][1] - P[s][1]) * t]); }
  for (let i = 0; i < 13000; i++) { const d = dots[i % dots.length], a = r() * 6.283, q = Math.sqrt(r()) * 0.021; c.add(d[0] + Math.cos(a) * q, d[1] + Math.sin(a) * q, 0.3, G.terrain, 0.3 + 0.3 * r()); }
  dust(c, r, c.left);
  return c.d;
}

function calm(): Float32Array {
  const r = rng(103), c = new Cloud();
  for (let i = 0; i < 4800; i++) { const v = r(); c.add(r() * 2.3 - 1.15, 1.15, v, G.flat, 0.2 + 0.6 * Math.pow(1 - v, 2)); }
  ribbon(c, r, 6500, -1.62);
  dust(c, r, c.left);
  return c.d;
}

const GEN: Record<SceneName, () => Float32Array> = { logo, home, sport, drop, evo, echo, timer, moon, face, body, calm };
const cache = new Map<SceneName, Float32Array>();

/* Mélange commun : dessiner les k premiers points éclaircit la scène de façon uniforme (qualité adaptative). */
let perm: Uint32Array | null = null;
export function shape(name: SceneName): Float32Array {
  const hit = cache.get(name);
  if (hit) return hit;
  if (!perm) { const r = rng(7); perm = new Uint32Array(N); for (let i = 0; i < N; i++) perm[i] = i; for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; } }
  const src = GEN[name](), out = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { const a = perm[i] * 4, b = i * 4; out[b] = src[a]; out[b + 1] = src[a + 1]; out[b + 2] = src[a + 2]; out[b + 3] = src[a + 3]; }
  cache.set(name, out);
  return out;
}

let seedCache: Float32Array | null = null;
export function seeds(): Float32Array {
  if (seedCache) return seedCache;
  const r = rng(131), s = new Float32Array(N * 4);
  for (let i = 0; i < s.length; i++) s[i] = r();
  return (seedCache = s);
}
