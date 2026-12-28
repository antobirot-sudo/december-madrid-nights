/* Moteur graphique de NIVAL · SIGNAL.
   Un seul contexte WebGL pour toute l’appli : lumière ambiante → nuage de points → verre de la navigation → points d’interface.
   Aucune valeur affichée ne vient d’ici : le moteur dessine ce que les écrans lui donnent. */
import { AMB_FS, DOT_FS, DOT_VS, NAV_FS, POINT_FS, POINT_VS, QUAD_VS } from './shaders';
import { N, SceneName, seeds, shape } from './shapes';
import { iconDots, textDots } from './dots';

type GL = any;
type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export interface Look { c1: RGB; c2: RGB; a1: RGB; a2: RGB; g1: number[]; g2: number[]; lens: RGB; lens2: RGB }
const look = (c1: string, c2: string, a1: string, a2: string, g1: number[], g2: number[], lens: string, lens2: string): Look => ({ c1: hex(c1), c2: hex(c2), a1: hex(a1), a2: hex(a2), g1, g2, lens: hex(lens), lens2: hex(lens2) });
const ROSE = look('#FFC4E2', '#C84A8C', '#611340', '#300A1E', [0.25, 0.75, 1.0, 0.62], [-0.5, -0.2, 0.9, 0.7], '#F58FC0', '#B8447F');
export const LOOKS: Record<SceneName, Look> = {
  home: ROSE,
  logo: ROSE,
  sport: look('#C4CEFF', '#4F63E6', '#0F1866', '#0A0D3A', [0.6, 0.35, 0.9, 0.8], [-0.7, -0.35, 0.9, 0.8], '#9CA8FF', '#4A55C8'),
  drop: look('#E9DDFF', '#8E6BE6', '#260F55', '#150A33', [0.15, 0.55, 0.9, 0.9], [-0.8, 0.1, 0.8, 0.6], '#C6A4FF', '#6A49BE'),
  moon: look('#EDE6FF', '#7D73D8', '#17104A', '#0C0A2A', [0.0, 0.6, 0.8, 0.8], [0.0, -0.4, 1.2, 0.5], '#C6A4FF', '#6A49BE'),
  face: look('#F0E4FF', '#9A78E8', '#260F55', '#150A33', [0.2, 0.5, 0.8, 0.9], [-0.8, 0.0, 0.8, 0.7], '#C6A4FF', '#6A49BE'),
  body: look('#EADFFF', '#8468DE', '#210F50', '#120A30', [0.0, 0.4, 0.8, 1.0], [0.8, -0.2, 0.7, 0.7], '#C6A4FF', '#6A49BE'),
  evo: look('#FFD7EA', '#D0508F', '#480C30', '#23071A', [0.55, 0.15, 1.0, 0.65], [-0.7, 0.55, 0.8, 0.6], '#F58FC0', '#B8447F'),
  echo: look('#E4DCFF', '#7F74F0', '#1E1254', '#2E0D35', [0.0, 0.4, 0.95, 0.85], [0.75, -0.1, 0.6, 0.6], '#C9B4FF', '#6A5BD6'),
  timer: look('#EBD3FF', '#9457E4', '#2C0C56', '#160A35', [0.35, 0.9, 1.0, 0.6], [0.0, -0.9, 1.3, 0.6], '#C6A4FF', '#6A49BE'),
  calm: look('#DCD4F5', '#6F64B8', '#140F33', '#0E0A22', [0.4, 1.2, 1.0, 0.6], [-0.5, -1.2, 1.0, 0.6], '#C6A4FF', '#6A49BE'),
};

/** Ancre de chaque scène : fraction de la hauteur d’écran (0 = haut). */
export const ANCHOR: Record<SceneName, number> = { home: 0.405, logo: 0.42, sport: 0.43, drop: 0.345, moon: 0.34, face: 0.36, body: 0.37, evo: 0.47, echo: 0.36, timer: 0.385, calm: 0.42 };

class Spring {
  v = 0;
  constructor(public x: number, public to = x, public k = 120, public c = 20) {}
  step(dt: number) { const n = dt > 0.02 ? 2 : 1, h = dt / n; for (let i = 0; i < n; i++) { this.v += (this.k * (this.to - this.x) - this.c * this.v) * h; this.x += this.v * h; } }
  snap(x: number) { this.x = this.to = x; this.v = 0; }
  get idle() { return Math.abs(this.to - this.x) < 0.0008 && Math.abs(this.v) < 0.002; }
}

interface DotItem {
  key: string; x: number; y: number; size: number; r: number; color: RGB; alpha: Spring;
  px: Float32Array; py: Float32Array; vx: Float32Array; vy: Float32Array; tx: Float32Array; ty: Float32Array; pa: Float32Array; ta: Float32Array; g: Int16Array; n: number; dead: boolean; k: number;
}
export interface TextSpec { str?: string; icon?: string; x: number; y: number; size: number; dot?: number; color?: string; alpha?: number }
export interface Dial { x: number; y: number; r: number; progress: number; alpha: number; urgent: number }

const CAP = 192; // points max par élément
const MAXDOT = 2400;

export class Engine {
  gl: GL = null; W = 390; H = 844; px = 1; ready = false; failed = false;
  private pr: Record<string, { p: any; u: Record<string, any> }> = {};
  private bufA: any; private bufB: any; private bufS: any; private vaoP: any; private vaoQ: any; private vaoD: any; private bufDP: any; private bufDC: any;
  private dp = new Float32Array(MAXDOT * 4); private dc = new Float32Array(MAXDOT * 4); private dn = 0;
  private A: SceneName = 'logo'; private B: SceneName = 'logo'; private baked: Float32Array | null = null; private bakedLook: Look | null = null; private bakedAnc = 0;
  private mix = new Spring(1, 1, 62, 15.5); private scrubbing = false;
  private t = 0; private last = 0; private raf: any = 0; private running = false; private lastTouch = 0; private skip = false;
  private slow = 16; private frames = 0; count = N;
  // réglages
  quality: 'auto' | 'high' | 'low' = 'auto'; eco = false; reduce = false;
  // paramètres animés
  private touchS = new Spring(0, 0, 90, 14); private tx = 0; private ty = 0;
  private tiltX = new Spring(0, 0, 30, 11); private tiltY = new Spring(0, 0, 30, 11);
  private scroll = 0; private fade = new Spring(1, 1, 90, 19); private level = new Spring(0, 0, 38, 9);
  private pulse = 0; private dropT = -1; private flow = 0; private flowV = 0;
  private orbit = new Spring(0, 0, 34, 11); private vol = new Spring(0, 0, 180, 22); private answer = new Spring(0, 0, 40, 12); private slowE = new Spring(1, 1, 20, 9);
  private zoomSun = 0.4; private zoom = new Spring(1, 1, 60, 14); private lift = new Spring(0, 0, 60, 14);
  // navigation
  private nav = { on: new Spring(0, 0, 120, 22), x: 0, y: 0, bottom: 0, w: 1, h: 1, ready: false };
  private head = new Spring(0, 0, 230, 27); private tail = new Spring(0, 0, 105, 18.5); private pressN = new Spring(0, 0, 420, 30); private rip = 2; private finger = false;
  navIcons: string[] = ['home', 'sport', 'health', 'evo', 'echo'];
  private items = new Map<string, DotItem>();
  private dial: Dial | null = null; private dialA = new Spring(0, 0, 90, 18); private dialP = new Spring(1, 1, 170, 24); private dialU = 0; private dialGeo = { x: 0, y: 0, r: 1 };
  private marks: { x: number; y: number; r: number; c: RGB; a: Spring }[] = [];

  /* ───────── cycle de vie ───────── */
  attach(gl: GL, W: number, H: number) {
    try {
      this.gl = gl; this.W = W; this.H = H; this.px = gl.drawingBufferWidth / W;
      this.build();
      this.ready = true; this.start();
    } catch (e) { this.failed = true; this.ready = false; console.warn('NIVAL · moteur graphique indisponible', String(e)); }
  }
  resize(W: number, H: number) { this.W = W; this.H = H; if (this.gl) this.px = this.gl.drawingBufferWidth / W; }
  detach() { this.stop(); this.ready = false; this.gl = null; }
  start() { if (this.running || !this.gl) return; this.running = true; this.last = 0; const f = (n: number) => { if (!this.running) return; this.raf = requestAnimationFrame(f); this.tick(n); }; this.raf = requestAnimationFrame(f); }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }

  private prog(name: string, vs: string, fs: string, us: string[]) {
    const gl = this.gl;
    const sh = (type: any, src: string) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`${name}: ${gl.getShaderInfoLog(s)}`); return s; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(p)}`);
    const u: Record<string, any> = {}; for (const k of us) u[k] = gl.getUniformLocation(p, k);
    this.pr[name] = { p, u };
  }
  private build() {
    const gl = this.gl;
    this.prog('pt', POINT_VS, POINT_FS, ['uT', 'uMix', 'uAsp', 'uPx', 'uScroll', 'uFlow', 'uLevel', 'uPulse', 'uOrbit', 'uVol', 'uAnswer', 'uFade', 'uDrop', 'uSlow', 'uAncA', 'uAncB', 'uTilt', 'uZoom', 'uTouch', 'uNav', 'uLens', 'uC1A', 'uC2A', 'uC1B', 'uC2B']);
    this.prog('amb', QUAD_VS, AMB_FS, ['uRect', 'uAsp', 'uT', 'uSun', 'uA1', 'uA2', 'uTouch', 'uG1', 'uG2']);
    this.prog('nav', QUAD_VS, NAV_FS, ['uRect', 'uAsp', 'uNav', 'uL', 'uT', 'uRip', 'uPx1', 'uA', 'uVel', 'uPress', 'uC', 'uC2']);
    this.prog('dot', DOT_VS, DOT_FS, ['uR', 'uPx']);
    const buf = (data: any, use: any) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); return b; };
    const attr = (i: number, n: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); };
    this.vaoP = gl.createVertexArray(); gl.bindVertexArray(this.vaoP);
    this.bufA = buf(this.baked ?? shape(this.A), gl.DYNAMIC_DRAW); attr(0, 4);
    this.bufB = buf(shape(this.B), gl.DYNAMIC_DRAW); attr(1, 4);
    this.bufS = buf(seeds(), gl.STATIC_DRAW); attr(2, 4);
    this.vaoQ = gl.createVertexArray(); gl.bindVertexArray(this.vaoQ); buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); attr(0, 2);
    this.vaoD = gl.createVertexArray(); gl.bindVertexArray(this.vaoD);
    this.bufDP = buf(this.dp, gl.DYNAMIC_DRAW); attr(0, 4); this.bufDC = buf(this.dc, gl.DYNAMIC_DRAW); attr(1, 4);
    gl.bindVertexArray(null);
  }
  private upload(which: 'A' | 'B', data: Float32Array) { const gl = this.gl; if (!gl || !this.ready) return; gl.bindBuffer(gl.ARRAY_BUFFER, which === 'A' ? this.bufA : this.bufB); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); }

  /* ───────── scènes ───────── */
  get scene() { return this.B; }
  private bake() {
    // état intermédiaire figé : la transition suivante repart exactement d’ici
    const a = this.baked ?? shape(this.A), b = shape(this.B), s = seeds(), out = new Float32Array(N * 4), M = clamp(this.mix.x);
    const ya = this.anchorY('A'), yb = this.yOf(this.B), keep = (ya + yb) / 2;
    for (let i = 0; i < N; i++) {
      const o = i * 4; let m = clamp(M * 1.55 - s[o] * 0.55); m = m * m * (3 - 2 * m);
      const w = m > 0.5 ? b[o + 3] : a[o + 3];
      out[o] = a[o] + (b[o] - a[o]) * m; out[o + 1] = a[o + 1] + ya + (b[o + 1] + yb - a[o + 1] - ya) * m - keep; out[o + 2] = a[o + 2] + (b[o + 2] - a[o + 2]) * m; out[o + 3] = w;
    }
    const la = this.lookA(), lb = LOOKS[this.B], mx = (p: number[], q: number[]) => p.map((v, i) => v + (q[i] - v) * M) as any;
    this.bakedLook = { c1: mx(la.c1, lb.c1), c2: mx(la.c2, lb.c2), a1: mx(la.a1, lb.a1), a2: mx(la.a2, lb.a2), g1: mx(la.g1, lb.g1), g2: mx(la.g2, lb.g2), lens: mx(la.lens, lb.lens), lens2: mx(la.lens2, lb.lens2) };
    this.baked = out; this.bakedAnc = keep;
  }
  private lookA() { return this.baked && this.bakedLook ? this.bakedLook : LOOKS[this.A]; }
  private yOf(s: SceneName) { return (this.H / 2 - ANCHOR[s] * this.H) / (this.W / 2); }
  private anchorY(w: 'A' | 'B') { return w === 'B' ? this.yOf(this.B) : this.baked ? this.bakedAnc : this.yOf(this.A); }

  setScene(name: SceneName, instant = false) {
    this.wake();
    if (this.B === name && !this.scrubbing) { this.mix.to = 1; return; }
    if (this.scrubbing && (this.A === name || this.B === name)) { this.scrubbing = false; this.mix.to = this.B === name ? 1 : 0; if (this.mix.to === 0) this.flip(); return; }
    this.scrubbing = false;
    if (instant || this.reduce) { this.A = this.B = name; this.baked = null; this.upload('A', shape(name)); this.upload('B', shape(name)); this.mix.snap(1); return; }
    if (this.mix.x < 0.96) { this.bake(); this.A = this.B; this.upload('A', this.baked!); } else { this.baked = null; this.A = this.B; this.upload('A', shape(this.A)); }
    this.B = name; this.upload('B', shape(name)); this.mix.x = 0; this.mix.v = 0; this.mix.to = 1;
  }
  /* A ↔ B échangés pour que la destination soit toujours B. */
  private flip() { const m = this.mix.x, v = this.mix.v, a = this.A; if (this.baked) return; this.A = this.B; this.B = a; this.upload('A', shape(this.A)); this.upload('B', shape(this.B)); this.mix.x = 1 - m; this.mix.v = -v; this.mix.to = 1; }
  /** Transformation liée au doigt : `f` entre deux onglets voisins. */
  scrub(a: SceneName, b: SceneName, f: number) {
    if (this.reduce) return;
    this.wake();
    if (this.A !== a || this.B !== b || this.baked) { this.baked = null; this.A = a; this.B = b; this.upload('A', shape(a)); this.upload('B', shape(b)); this.mix.snap(f); }
    this.scrubbing = true; this.mix.to = f;
  }
  preload(list: SceneName[]) { let i = 0; const next = () => { if (i < list.length) { shape(list[i++]); setTimeout(next, 60); } }; setTimeout(next, 400); }

  setAnchor(s: SceneName, f: number) { if (f > 0.1 && f < 0.9) ANCHOR[s] = f; }

  /* ───────── interactions ───────── */
  private wake() { this.lastTouch = this.t; }
  touch(x: number, y: number, on = true) { this.wake(); this.tx = (x - this.W / 2) / (this.W / 2); this.ty = (this.H / 2 - y) / (this.W / 2); this.touchS.to = on && !this.reduce ? 1 : 0; this.tiltX.to = on ? clamp(this.tx, -1, 1) * 0.7 : 0; this.tiltY.to = on ? clamp(this.ty, -1, 1) * 0.35 : 0; }
  release() { this.touchS.to = 0; this.tiltX.to = 0; this.tiltY.to = 0; }
  setScroll(dp: number) { this.scroll = dp / (this.W / 2); }
  setFade(v: number, instant = false) { if (instant) this.fade.snap(v); else this.fade.to = v; }
  setLevel(r: number, instant = false) { this.level.to = clamp(r); if (instant) this.level.snap(clamp(r)); }
  addDrop() { this.wake(); if (!this.reduce) this.dropT = 0; else this.pulse = 0; }
  setFlow(v: number) { this.flowV += v; this.wake(); }
  setHour(h: number) { this.zoomSun = h < 5 || h >= 23 ? 0.12 : h < 9 ? 0.75 + 0.1 * (h - 5) : h < 17 ? 0.5 : h < 21 ? 0.85 : 0.35; }
  echo(state: 'idle' | 'listen' | 'think' | 'answer' | 'error') { this.wake(); this.orbit.to = state === 'think' ? 1 : 0; this.answer.to = state === 'answer' ? 1 : 0; this.slowE.to = state === 'error' ? 0.25 : 1; if (state !== 'listen') this.vol.to = 0; }
  /** Taille de la sphère d’ECHO et décalage vertical (dp) */
  setSphere(scale: number, up = 0) { this.wake(); this.zoom.to = scale; this.lift.to = up / (this.W / 2); }
  setVolume(v: number) { this.vol.to = clamp(v); }

  /* ───────── navigation ───────── */
  navRect(x: number, bottom: number, w: number, h: number) { this.nav.x = x; this.nav.bottom = bottom; this.nav.w = w; this.nav.h = h; this.nav.ready = true; }
  navShow(on: boolean, instant = false) { if (instant) this.nav.on.snap(on ? 1 : 0); else this.nav.on.to = on ? 1 : 0; }
  navTo(i: number, instant = false) { this.finger = false; this.head.to = this.tail.to = i; if (instant || this.reduce) { this.head.snap(i); this.tail.snap(i); } this.wake(); }
  navFinger(p: number) { this.finger = true; this.head.to = this.tail.to = p; this.wake(); }
  navPress(on: boolean) { this.pressN.to = on ? 1 : 0; }
  navRipple(i: number) { this.wake(); if (this.reduce) return; this.rip = 0; const it = this.items.get(`nav${i}`); if (it) for (let k = 0; k < it.n; k++) { const dx = it.px[k] - it.x, dy = it.py[k] - it.y, l = Math.hypot(dx, dy) || 1; it.vx[k] += (dx / l) * 190; it.vy[k] += (dy / l) * 190; } }
  static slots(pos: number, n: number, w: number, pad: number) { // largeur des cinq places : l’active est plus large
    const inner = w - pad * 2, wide = 2.3, unit = inner / (n - 1 + wide); let x = pad; const c: number[] = [], ws: number[] = [];
    for (let i = 0; i < n; i++) { const a = Math.max(0, 1 - Math.abs(pos - i)); const sw = unit * (1 + (wide - 1) * a); c.push(x + sw / 2); ws.push(sw); x += sw; }
    return { c, ws, unit, wide: unit * wide };
  }
  static centerAt(pos: number, n: number, w: number, pad: number) { const s = Engine.slots(pos, n, w, pad); const i = clamp(Math.floor(pos), 0, n - 2), f = pos - i; return s.c[i] + (s.c[i + 1] - s.c[i]) * f; }

  /* ───────── points d’interface ───────── */
  setText(key: string, spec: TextSpec | null) {
    const cur = this.items.get(key);
    if (!spec) { if (cur) { cur.dead = true; cur.alpha.to = 0; } return; }
    const src = spec.icon ? iconDots(spec.icon) : textDots(spec.str ?? '');
    const st = spec.icon ? 2 : 3, n = Math.min(CAP, src.length / st);
    const X = (i: number) => spec.x + (spec.icon ? src[i * st] - 0.5 : src[i * st]) * spec.size, Y = (i: number) => spec.y + (spec.icon ? src[i * st + 1] - 0.5 : src[i * st + 1]) * spec.size;
    const color = hex(spec.color ?? '#FFFFFF');
    if (!cur || cur.dead) {
      const it: DotItem = { key, x: spec.x, y: spec.y, size: spec.size, r: spec.dot ?? spec.size * 0.03, color, alpha: new Spring(0, spec.alpha ?? 1, 80, 17), px: new Float32Array(CAP), py: new Float32Array(CAP), vx: new Float32Array(CAP), vy: new Float32Array(CAP), tx: new Float32Array(CAP), ty: new Float32Array(CAP), pa: new Float32Array(CAP), ta: new Float32Array(CAP), g: new Int16Array(CAP), n, dead: false, k: 210 };
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, q = this.reduce ? 0 : (0.25 + Math.random() * 0.5) * spec.size; it.tx[i] = X(i); it.ty[i] = Y(i); it.px[i] = it.tx[i] + Math.cos(a) * q; it.py[i] = it.ty[i] + Math.sin(a) * q; it.ta[i] = 1; it.g[i] = spec.icon ? 0 : src[i * st + 2]; }
      this.items.set(key, it); return;
    }
    cur.color = color; cur.alpha.to = spec.alpha ?? 1; cur.r = spec.dot ?? spec.size * 0.03; cur.x = spec.x; cur.y = spec.y; cur.size = spec.size;
    // chaque point rejoint la place libre la plus proche (d’abord au sein du même signe)
    const old = cur.n, used = new Uint8Array(CAP), nx = new Float32Array(CAP), ny = new Float32Array(CAP), na = new Float32Array(CAP), nvx = new Float32Array(CAP), nvy = new Float32Array(CAP), ng = new Int16Array(CAP), ntx = new Float32Array(CAP), nty = new Float32Array(CAP), nta = new Float32Array(CAP);
    for (let i = 0; i < n; i++) {
      const x = X(i), y = Y(i), g = spec.icon ? 0 : src[i * st + 2]; let best = -1, bd = 1e9;
      for (let j = 0; j < old; j++) { if (used[j] || cur.ta[j] === 0) continue; const d = (cur.tx[j] - x) ** 2 + (cur.ty[j] - y) ** 2 + (cur.g[j] === g ? 0 : spec.size * spec.size * 0.4); if (d < bd) { bd = d; best = j; } }
      if (best >= 0) { used[best] = 1; nx[i] = cur.px[best]; ny[i] = cur.py[best]; nvx[i] = cur.vx[best]; nvy[i] = cur.vy[best]; na[i] = cur.pa[best]; }
      else { nx[i] = x + (Math.random() - 0.5) * spec.size * 0.35; ny[i] = y + (Math.random() - 0.5) * spec.size * 0.35; na[i] = 0; }
      ng[i] = g; ntx[i] = x; nty[i] = y; nta[i] = 1;
    }
    let m = n;
    for (let j = 0; j < old && m < CAP; j++) if (!used[j] && cur.pa[j] > 0.05) { nx[m] = cur.px[j]; ny[m] = cur.py[j]; na[m] = cur.pa[j]; nvx[m] = (Math.random() - 0.5) * 40; nvy[m] = -20 - Math.random() * 30; ng[m] = cur.g[j]; ntx[m] = cur.px[j]; nty[m] = cur.py[j] - spec.size * 0.12; nta[m] = 0; m++; }
    cur.px = nx; cur.py = ny; cur.vx = nvx; cur.vy = nvy; cur.pa = na; cur.g = ng; cur.tx = ntx; cur.ty = nty; cur.ta = nta; cur.n = m;
  }
  setDial(d: Dial | null) { if (!d) { this.dialA.to = 0; return; } this.dial = d; this.dialGeo = d; this.dialA.to = d.alpha; this.dialP.to = clamp(d.progress); this.dialU = d.urgent; if (Math.abs(this.dialP.x - d.progress) > 0.6) this.dialP.snap(clamp(d.progress)); }
  setMarks(list: { x: number; y: number; r: number; color: string; a: number }[]) { this.marks = list.map((m, i) => { const o = this.marks[i]; const s = o?.a ?? new Spring(0, m.a, 90, 16); s.to = m.a; return { x: m.x, y: m.y, r: m.r, c: hex(m.color), a: s }; }); }

  private put(x: number, y: number, s: number, c: ArrayLike<number>, a: number) { if (this.dn >= MAXDOT || a <= 0.003) return; const o = this.dn * 4; this.dp[o] = x; this.dp[o + 1] = y; this.dp[o + 2] = s; this.dc[o] = c[0]; this.dc[o + 1] = c[1]; this.dc[o + 2] = c[2]; this.dc[o + 3] = a; this.dn++; }

  private dots(dt: number, L: { c1: number[]; c2: number[] }) {
    this.dn = 0;
    const s = this.dialA; s.step(dt); this.dialP.step(dt);
    if (this.dial && s.x > 0.01) {
      const { x, y, r } = this.dialGeo, p = clamp(this.dialP.x), M = 80, u = this.dialU, t = this.t;
      const head = -Math.PI / 2 + (1 - p) * Math.PI * 2; // la bille avance dans le sens horaire
      for (let i = 0; i < M; i++) {
        const q = i / M, a = -Math.PI / 2 + q * Math.PI * 2; const done = q < 1 - p - 0.0005;
        const pulse = u > 0 ? 0.5 + 0.5 * Math.sin(t * 6 - q * 12) : 0;
        this.put(x + Math.cos(a) * r, y + Math.sin(a) * r, (done ? 1.35 : 2.05) + u * pulse * 0.9, done ? L.c2 : [0.97, 0.95, 1], s.x * (done ? 0.42 : 0.95));
      }
      const span = Math.min(1.5, (1 - p) * Math.PI * 2 + 0.02);
      for (let i = 0; i < 330; i++) { // traînée : filaments qui s’ouvrent derrière la bille
        const f = (i % 66) / 66, k = Math.floor(i / 66) - 2, back = f * span; const a = head - back; const off = k * 3.4 * Math.pow(f, 0.8) + Math.sin(f * 9 + t * 1.6 + k) * 1.8 * f + Math.max(0, f) * 5;
        this.put(x + Math.cos(a) * (r + off), y + Math.sin(a) * (r + off), 1.5 * (1 - f * 0.55), i % 3 ? L.c2 : L.c1, s.x * 0.95 * Math.pow(1 - f, 1.3));
      }
      const bx = x + Math.cos(head) * r, by = y + Math.sin(head) * r;
      this.put(bx, by, 11 + u * 3, L.c2, s.x * 0.5); this.put(bx, by, 7.4, [0.93, 0.87, 1], s.x); this.put(bx - 2.1, by - 2.3, 2.5, [1, 1, 1], s.x * 0.95);
    }
    for (const m of this.marks) { m.a.step(dt); this.put(m.x, m.y, m.r * 0.92, m.c, m.a.x * (0.2 + 0.05 * Math.sin(this.t * 2.2))); const n = 30; for (let i = 0; i < n; i++) { const a = i * 2.399963 + this.t * 0.25, q = Math.sqrt((i + 0.5) / n) * m.r * (1 + 0.06 * Math.sin(this.t * 2.2)); this.put(m.x + Math.cos(a) * q, m.y + Math.sin(a) * q, 2.3, m.c, m.a.x * (1 - (q / m.r) * 0.45)); } }
    for (const [key, it] of this.items) {
      it.alpha.step(dt);
      if (it.dead && it.alpha.x < 0.02) { this.items.delete(key); continue; }
      const k = it.k, c = 2 * Math.sqrt(k) * 0.78, al = clamp(it.alpha.x);
      let w = 0;
      for (let i = 0; i < it.n; i++) {
        it.vx[i] += (k * (it.tx[i] - it.px[i]) - c * it.vx[i]) * dt; it.vy[i] += (k * (it.ty[i] - it.py[i]) - c * it.vy[i]) * dt; it.px[i] += it.vx[i] * dt; it.py[i] += it.vy[i] * dt;
        it.pa[i] += (it.ta[i] - it.pa[i]) * Math.min(1, dt * 11);
        if (it.ta[i] === 0 && it.pa[i] < 0.03) continue;
        this.put(it.px[i], it.py[i], it.r, it.color, al * it.pa[i]);
        if (w !== i) { it.px[w] = it.px[i]; it.py[w] = it.py[i]; it.vx[w] = it.vx[i]; it.vy[w] = it.vy[i]; it.tx[w] = it.tx[i]; it.ty[w] = it.ty[i]; it.pa[w] = it.pa[i]; it.ta[w] = it.ta[i]; it.g[w] = it.g[i]; }
        w++;
      }
      it.n = w;
    }
  }

  /* ───────── image ───────── */
  tick(now: number) {
    const gl = this.gl; if (!gl || !this.ready) return;
    const raw = this.last ? now - this.last : 16; 
    // au repos : une image sur deux (batterie), plein régime dès qu’on touche l’écran
    const calm = this.t - this.lastTouch > 6 && this.mix.idle;
    if ((calm || this.eco) && raw < 30 && this.last && !this.skip) { this.skip = true; return; }
    this.skip = false; this.last = now;
    const dt = Math.min(0.05, Math.max(0.001, raw / 1000)); this.t += this.reduce ? 0 : dt; if (this.reduce) this.lastTouch = this.t;
    if (this.quality === 'auto' && !calm && !this.eco && this.frames++ > 40) { this.slow += (raw - this.slow) * 0.04; if (this.slow > 23 && this.count > 6000) { this.count = Math.round(this.count * 0.8); this.slow = 17; this.frames = 0; } }
    const count = this.eco ? 7000 : this.quality === 'low' ? 6500 : this.quality === 'high' ? N : this.count;
    this.mix.step(dt); if (!this.scrubbing && this.mix.x > 1.002) { this.mix.x = 1; this.mix.v = 0; }
    for (const s of [this.touchS, this.tiltX, this.tiltY, this.fade, this.level, this.orbit, this.vol, this.answer, this.slowE, this.nav.on, this.pressN, this.zoom, this.lift]) s.step(dt);
    if (this.finger) { this.head.x += (this.head.to - this.head.x) * Math.min(1, dt * 34); this.head.v = 0; this.tail.k = 260; this.tail.c = 30; } else { this.head.step(dt); this.tail.k = 105; this.tail.c = 18.5; }
    this.tail.step(dt);
    if (this.dropT >= 0) { this.dropT += dt / 0.62; if (this.dropT >= 1) { this.dropT = -1; this.pulse = 1; } }
    this.pulse *= Math.exp(-dt * 1.7); this.flow += this.flowV * dt; this.flowV *= Math.exp(-dt * 3.2); if (!this.reduce) this.flow += dt * 0.004;
    this.rip += dt / 0.75;

    this.nav.y = this.H - this.nav.bottom - this.nav.h;
    const asp = this.H / this.W, M = clamp(this.mix.x), LA = this.lookA(), LB = LOOKS[this.B];
    const mx = (p: number[], q: number[]) => p.map((v, i) => v + (q[i] - v) * M);
    const L = { c1: mx(LA.c1, LB.c1), c2: mx(LA.c2, LB.c2) }, fade = clamp(this.fade.x);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
    // 1. lumière
    let P = this.pr.amb; gl.useProgram(P.p); gl.disable(gl.BLEND); gl.bindVertexArray(this.vaoQ);
    const af = 0.45 + 0.55 * fade, homeish = this.B === 'home' ? M : this.A === 'home' ? 1 - M : 0;
    const a1 = mx(LA.a1, LB.a1), a2 = mx(LA.a2, LB.a2), g1 = mx(LA.g1, LB.g1), g2 = mx(LA.g2, LB.g2);
    gl.uniform4f(P.u.uRect, 0, 0, 1, asp); gl.uniform1f(P.u.uAsp, asp); gl.uniform1f(P.u.uT, this.t); gl.uniform1f(P.u.uSun, homeish * (this.zoomSun - 0.35));
    gl.uniform3f(P.u.uA1, a1[0] * af, a1[1] * af, a1[2] * af); gl.uniform3f(P.u.uA2, a2[0] * af, a2[1] * af, a2[2] * af); gl.uniform3f(P.u.uTouch, this.tx, this.ty, this.touchS.x);
    gl.uniform4f(P.u.uG1, g1[0], g1[1] * asp * 0.5, g1[2], g1[3]); gl.uniform4f(P.u.uG2, g2[0], g2[1] * asp * 0.5, g2[2], g2[3]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // 2. points
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); P = this.pr.pt; gl.useProgram(P.p); gl.bindVertexArray(this.vaoP);
    const u = P.u, hw = this.W / 2, on = clamp(this.nav.on.x), nx = (this.nav.x + this.nav.w / 2 - hw) / hw, ny = (this.H / 2 - this.nav.y - this.nav.h / 2) / hw - (1 - on) * 0.4, nw = this.nav.w / 2 / hw, nh = this.nav.h / 2 / hw;
    const nI = this.navIcons.length, pad = 6, sl = Engine.slots(this.head.x, nI, this.nav.w, pad), xh = Engine.centerAt(this.head.x, nI, this.nav.w, pad), xt = Engine.centerAt(this.tail.x, nI, this.nav.w, pad);
    const toX = (dp: number) => (this.nav.x + dp - hw) / hw, lw = sl.wide / 2 / hw, lh = (this.nav.h / 2 - 5) / hw;
    gl.uniform1f(u.uT, this.t); gl.uniform1f(u.uMix, M); gl.uniform1f(u.uAsp, asp); gl.uniform1f(u.uPx, this.px); gl.uniform1f(u.uScroll, this.scroll); gl.uniform1f(u.uFlow, this.flow); gl.uniform1f(u.uLevel, clamp(this.level.x)); gl.uniform1f(u.uPulse, this.pulse);
    gl.uniform1f(u.uOrbit, clamp(this.orbit.x)); gl.uniform1f(u.uVol, clamp(this.vol.x)); gl.uniform1f(u.uAnswer, clamp(this.answer.x)); gl.uniform1f(u.uFade, fade); gl.uniform1f(u.uDrop, this.dropT < 0 ? 0 : this.dropT); gl.uniform1f(u.uSlow, this.slowE.x);
    gl.uniform2f(u.uAncA, 0, this.anchorY('A')); gl.uniform2f(u.uAncB, 0, this.anchorY('B')); gl.uniform2f(u.uZoom, this.zoom.x, this.lift.x); gl.uniform2f(u.uTilt, this.tiltX.x, this.tiltY.x); gl.uniform3f(u.uTouch, this.tx, this.ty, this.touchS.x);
    gl.uniform4f(u.uNav, nx, ny, nw, on > 0.02 && this.nav.ready ? nh : 0); gl.uniform4f(u.uLens, toX(xh), ny, lw, lh);
    gl.uniform3f(u.uC1A, LA.c1[0], LA.c1[1], LA.c1[2]); gl.uniform3f(u.uC2A, LA.c2[0], LA.c2[1], LA.c2[2]); gl.uniform3f(u.uC1B, LB.c1[0], LB.c1[1], LB.c1[2]); gl.uniform3f(u.uC2B, LB.c2[0], LB.c2[1], LB.c2[2]);
    gl.drawArrays(gl.POINTS, 0, count);
    // 3. verre
    if (on > 0.01 && this.nav.ready) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); P = this.pr.nav; gl.useProgram(P.p); gl.bindVertexArray(this.vaoQ);
      const l1 = mx(LA.lens, LB.lens), l2 = mx(LA.lens2, LB.lens2);
      gl.uniform4f(P.u.uRect, nx, ny, nw + 0.1, nh + 0.12); gl.uniform1f(P.u.uAsp, asp); gl.uniform4f(P.u.uNav, nx, ny, nw, nh); gl.uniform4f(P.u.uL, toX(xh), toX(xt), lw, lh);
      gl.uniform1f(P.u.uT, this.t); gl.uniform1f(P.u.uRip, Math.min(1, this.rip)); gl.uniform1f(P.u.uPx1, 0.75 / (this.px * hw)); gl.uniform1f(P.u.uA, on); gl.uniform1f(P.u.uVel, clamp((this.head.x - this.tail.x) * 1.4, -1, 1)); gl.uniform1f(P.u.uPress, this.pressN.x);
      gl.uniform3f(P.u.uC, l1[0], l1[1], l1[2]); gl.uniform3f(P.u.uC2, l2[0], l2[1], l2[2]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // icônes : elles suivent leur place
      const cy = this.nav.y + this.nav.h / 2 + (1 - on) * 0.4 * hw;
      for (let i = 0; i < nI; i++) { const a = Math.max(0, 1 - Math.abs(this.head.x - i)), ix = this.nav.x + sl.c[i] - a * (sl.wide / 2 - 27); this.placeIcon(`nav${i}`, this.navIcons[i], ix, cy, 24, 0.72 + 0.28 * a); }
    } else for (let i = 0; i < nI; i++) this.items.delete(`nav${i}`);
    // 4. points d’interface
    this.dots(dt, L);
    if (this.dn) {
      P = this.pr.dot; gl.useProgram(P.p); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(this.vaoD);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bufDP); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.dp.subarray(0, this.dn * 4)); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufDC); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.dc.subarray(0, this.dn * 4));
      gl.uniform2f(P.u.uR, this.W, this.H); gl.uniform1f(P.u.uPx, this.px); gl.drawArrays(gl.POINTS, 0, this.dn);
    }
    gl.bindVertexArray(null); gl.flush(); gl.endFrameEXP();
  }
  private placeIcon(key: string, icon: string, x: number, y: number, size: number, alpha: number) {
    const it = this.items.get(key); if (!it || it.dead) { this.setText(key, { icon, x, y, size, dot: 1.05, alpha }); const n = this.items.get(key); if (n) n.k = 420; return; }
    const dx = x - it.x, dy = y - it.y; if (dx || dy) { for (let i = 0; i < it.n; i++) { it.tx[i] += dx; it.ty[i] += dy; it.px[i] += dx; it.py[i] += dy; } it.x = x; it.y = y; }
    it.alpha.to = alpha;
  }
}

export const engine = new Engine();
if (typeof document !== 'undefined') (globalThis as { __nival?: Engine }).__nival = engine; // contrôle visuel dans le navigateur
