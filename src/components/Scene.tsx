import React, { memo, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop, Ellipse } from 'react-native-svg';
import { LinearGradient as LG } from 'expo-linear-gradient';
import { C } from '../theme';
import { SceneName } from '../types';
import { useStore } from '../store';

/* Générateur pseudo-aléatoire déterministe : la scène est identique à chaque rendu. */
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const W = 400;
const H = 600;

function CommonDefs() {
  return (
    <>
      <RadialGradient id="bokehWarm" cx="50%" cy="50%" r="50%">
        <Stop offset="0" stopColor="#FFD9A8" stopOpacity="0.95" />
        <Stop offset="0.35" stopColor="#E59A55" stopOpacity="0.55" />
        <Stop offset="1" stopColor="#E59A55" stopOpacity="0" />
      </RadialGradient>
      <RadialGradient id="bokehGold" cx="50%" cy="50%" r="50%">
        <Stop offset="0" stopColor="#FFF4DC" stopOpacity="1" />
        <Stop offset="0.3" stopColor="#D2BC90" stopOpacity="0.6" />
        <Stop offset="1" stopColor="#D2BC90" stopOpacity="0" />
      </RadialGradient>
      <RadialGradient id="bokehSoft" cx="50%" cy="50%" r="50%">
        <Stop offset="0" stopColor="#F4EEE1" stopOpacity="0.35" />
        <Stop offset="0.7" stopColor="#D2BC90" stopOpacity="0.12" />
        <Stop offset="1" stopColor="#D2BC90" stopOpacity="0" />
      </RadialGradient>
      <RadialGradient id="bokehRed" cx="50%" cy="50%" r="50%">
        <Stop offset="0" stopColor="#FFC2C2" stopOpacity="0.95" />
        <Stop offset="0.3" stopColor="#D9545F" stopOpacity="0.6" />
        <Stop offset="1" stopColor="#8E2433" stopOpacity="0" />
      </RadialGradient>
      <LinearGradient id="streak" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#F2B878" stopOpacity="0.55" />
        <Stop offset="1" stopColor="#F2B878" stopOpacity="0" />
      </LinearGradient>
      <RadialGradient id="vignette" cx="50%" cy="45%" r="75%">
        <Stop offset="0.55" stopColor="#000" stopOpacity="0" />
        <Stop offset="1" stopColor="#000" stopOpacity="0.55" />
      </RadialGradient>
    </>
  );
}

/* ───────────── Gran Vía, le soir ───────────── */
function Evening() {
  const els = useMemo(() => {
    const r = rng(11);
    const HZ = 330;
    const VP = 200;
    const out: React.ReactNode[] = [];
    const reflections: React.ReactNode[] = [];
    // façades en perspective
    const side = (dir: -1 | 1) => {
      const cuts = [0, 46, 92, 128, 156, 176];
      const heights = [430, 380, 450, 360, 400];
      for (let i = 0; i < cuts.length - 1; i++) {
        const d0 = 200 - cuts[i];
        const d1 = 200 - cuts[i + 1];
        const x0 = VP + dir * d0;
        const x1 = VP + dir * d1;
        const Hb = heights[i];
        const top = (d: number) => HZ - (Hb * d) / 200;
        const bot = (d: number) => HZ + (150 * d) / 200;
        const shade = i % 2 ? '#0A1024' : '#0D142C';
        out.push(<Path key={`f${dir}${i}`} d={`M${x0} ${top(d0)} L${x1} ${top(d1)} L${x1} ${bot(d1)} L${x0} ${bot(d0)} Z`} fill={shade} />);
        // corniche dorée
        out.push(<Path key={`c${dir}${i}`} d={`M${x0} ${top(d0) + 6 * (d0 / 200)} L${x1} ${top(d1) + 6 * (d1 / 200)}`} stroke="#D2BC90" strokeOpacity={0.18} strokeWidth={1} />);
        // fenêtres
        const cols = 4;
        const rows = 7;
        for (let c = 0; c < cols; c++) {
          const u = (c + 0.5) / cols;
          const d = d0 + (d1 - d0) * u;
          const x = VP + dir * d;
          const sc = d / 200;
          for (let rr = 1; rr < rows; rr++) {
            const v = rr / rows;
            const y = top(d) + (bot(d) - top(d)) * v * 0.8;
            const lit = r() > 0.42;
            const ww = 7 * sc * (d1 < d0 ? 0.9 : 1);
            out.push(
              <Rect key={`w${dir}${i}${c}${rr}`} x={x - ww / 2} y={y} width={ww} height={11 * sc} fill={lit ? (r() > 0.25 ? '#F0B26E' : '#F4EEE1') : '#1A2340'} opacity={lit ? 0.35 + r() * 0.5 : 0.6} />,
            );
          }
        }
        // vitrines au niveau de la rue : fenêtres lumineuses séparées
        for (let k = 0; k < 3; k++) {
          const u = (k + 0.5) / 3;
          const d = d0 + (d1 - d0) * u;
          const x = VP + dir * d;
          const sc = d / 200;
          const w = Math.abs(d1 - d0) / 3.6;
          const yb = bot(d) - 6 * sc;
          out.push(<Rect key={`v${dir}${i}${k}`} x={x - w / 2} y={yb - 26 * sc} width={w} height={22 * sc} fill="#F2B878" opacity={0.28 + r() * 0.35} rx={1} />);
        }
        const mid = (x0 + x1) / 2;
        const midD = (d0 + d1) / 2;
        reflections.push(<Rect key={`rf${dir}${i}`} x={mid - 10 * (midD / 200)} y={HZ + (150 * midD) / 200} width={20 * (midD / 200)} height={140 * (midD / 200) + 20} fill="url(#streak)" opacity={0.45} />);
      }
    };
    side(-1);
    side(1);
    return { out, reflections };
  }, []);

  const garlands = useMemo(() => {
    const HZ = 330;
    const res: React.ReactNode[] = [];
    [36, 62, 98, 140, 190].forEach((D, gi) => {
      const y = HZ - (190 * D) / 200;
      const xl = 200 - D;
      const xr = 200 + D;
      const sag = 26 * (D / 200) + 4;
      const cx = 200;
      const cy = y + sag * 2;
      res.push(<Path key={`gl${gi}`} d={`M${xl} ${y} Q${cx} ${cy} ${xr} ${y}`} stroke="#D2BC90" strokeOpacity={0.35} strokeWidth={0.6 + D / 260} fill="none" />);
      const n = 7 + Math.round(D / 14);
      for (let k = 1; k < n; k++) {
        const t = k / n;
        const px = (1 - t) * (1 - t) * xl + 2 * (1 - t) * t * cx + t * t * xr;
        const py = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * cy + t * t * y;
        const rr = 1 + (3.2 * D) / 200;
        const red = (k + gi) % 3 === 0;
        res.push(<Circle key={`gb${gi}${k}`} cx={px} cy={py} r={rr * 4} fill={red ? 'url(#bokehRed)' : 'url(#bokehGold)'} opacity={0.6} />);
        res.push(<Circle key={`gd${gi}${k}`} cx={px} cy={py} r={rr * 0.75} fill={red ? '#FFD6D6' : '#FFF6E2'} />);
      }
    });
    return res;
  }, []);

  return (
    <>
      <Defs>
        <LinearGradient id="skyE" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#04060F" />
          <Stop offset="0.35" stopColor="#0C1533" />
          <Stop offset="0.52" stopColor="#2B2748" />
          <Stop offset="0.56" stopColor="#7A4537" />
        </LinearGradient>
        <LinearGradient id="roadE" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#2A1A1C" />
          <Stop offset="0.25" stopColor="#120D14" />
          <Stop offset="1" stopColor="#05060A" />
        </LinearGradient>
        <CommonDefs />
      </Defs>
      <Rect width={W} height={H} fill="url(#skyE)" />
      <Ellipse cx={200} cy={330} rx={150} ry={46} fill="url(#bokehWarm)" opacity={0.55} />
      {/* Metrópolis, au fond */}
      <G>
        <Rect x={176} y={262} width={48} height={70} fill="#0A0F22" />
        <Path d="M178 262 Q200 226 222 262 Z" fill="#0B1126" />
        <Path d="M190 236 Q200 226 210 236" stroke="#D2BC90" strokeOpacity={0.5} strokeWidth={0.8} fill="none" />
        <Rect x={197.5} y={218} width={5} height={12} fill="#0B1126" />
        <Path d="M200 206 l-3 8 h6 Z M196 212 l-4 -3 M204 212 l4 -3" stroke="#D2BC90" strokeWidth={0.8} strokeOpacity={0.8} fill="#D2BC90" fillOpacity={0.6} />
        {[0, 1, 2, 3].map((i) => (
          <Rect key={i} x={181 + i * 11} y={276} width={5} height={8} fill="#F0B26E" opacity={0.75} />
        ))}
        {[0, 1, 2, 3].map((i) => (
          <Rect key={`b${i}`} x={181 + i * 11} y={294} width={5} height={8} fill="#F0B26E" opacity={0.5} />
        ))}
      </G>
      <Path d={`M0 330 L${W} 330 L${W} ${H} L0 ${H} Z`} fill="url(#roadE)" />
      {els.reflections}
      {els.out}
      {/* reflets humides et feux */}
      <Path d="M200 330 L120 600 M200 330 L280 600" stroke="#D2BC90" strokeOpacity={0.08} strokeWidth={1} />
      <Rect x={190} y={332} width={20} height={200} fill="url(#streak)" opacity={0.5} />
      {garlands}
      <Circle cx={60} cy={520} r={44} fill="url(#bokehRed)" opacity={0.35} />
      <Circle cx={350} cy={470} r={34} fill="url(#bokehGold)" opacity={0.25} />
      <Circle cx={330} cy={560} r={52} fill="url(#bokehRed)" opacity={0.22} />
      <Circle cx={320} cy={90} r={26} fill="url(#bokehSoft)" opacity={0.6} />
      <Rect width={W} height={H} fill="url(#vignette)" />
    </>
  );
}

/* ───────────── Toits de Madrid (aube / après-midi) ───────────── */
function Rooftops({ seed, far, near, lit, litOpacity }: { seed: number; far: string; near: string; lit: string; litOpacity: number }) {
  const shapes = useMemo(() => {
    const r = rng(seed);
    const back: string[] = [];
    let x = -10;
    while (x < W + 10) {
      const w = 30 + r() * 50;
      const h = 60 + r() * 70;
      back.push(`M${x} 430 L${x} ${430 - h} L${x + w} ${430 - h} L${x + w} 430 Z`);
      if (r() > 0.5) back.push(`M${x + w * 0.3} ${430 - h} v-10 h6 v10 Z`);
      x += w;
    }
    const front: { d: string; windows: { x: number; y: number }[] }[] = [];
    x = -10;
    while (x < W + 10) {
      const w = 50 + r() * 60;
      const h = 30 + r() * 60;
      const top = 470 - h;
      const roof = r() > 0.5 ? `L${x + w / 2} ${top - 18}` : '';
      const windows: { x: number; y: number }[] = [];
      for (let i = 0; i < Math.floor(w / 16); i++) for (let j = 0; j < Math.floor(h / 18); j++) if (r() > 0.5) windows.push({ x: x + 6 + i * 16, y: top + 8 + j * 18 });
      front.push({ d: `M${x} 600 L${x} ${top} ${roof} L${x + w} ${top} L${x + w} 600 Z`, windows });
      x += w - 2;
    }
    return { back, front };
  }, [seed]);
  return (
    <>
      <G>
        {/* dôme (Almudena) et clocher */}
        <Path d="M250 360 Q272 318 294 360 Z" fill={far} />
        <Rect x={248} y={360} width={48} height={70} fill={far} />
        <Rect x={269} y={300} width={6} height={22} fill={far} />
        <Rect x={92} y={318} width={16} height={112} fill={far} />
        <Path d="M90 318 L100 296 L110 318 Z" fill={far} />
        {shapes.back.map((d, i) => (
          <Path key={i} d={d} fill={far} />
        ))}
      </G>
      {shapes.front.map((f, i) => (
        <G key={i}>
          <Path d={f.d} fill={near} />
          {f.windows.map((w, j) => (
            <Rect key={j} x={w.x} y={w.y} width={6} height={9} fill={lit} opacity={litOpacity} />
          ))}
        </G>
      ))}
    </>
  );
}

function Balcony() {
  const bars = Array.from({ length: 24 }, (_, i) => i * 18 + 4);
  return (
    <G>
      <Rect x={0} y={540} width={W} height={60} fill="#04050A" />
      <Rect x={0} y={448} width={W} height={7} fill="#05060C" rx={2} />
      <Rect x={0} y={520} width={W} height={5} fill="#05060C" />
      {bars.map((x) => (
        <Rect key={x} x={x} y={455} width={2.4} height={86} fill="#05060C" />
      ))}
      {bars.slice(0, -1).map((x) => (
        <G key={`o${x}`}>
          <Circle cx={x + 10} cy={486} r={5.5} stroke="#05060C" strokeWidth={2} fill="none" />
          <Circle cx={x + 10} cy={500} r={3} stroke="#05060C" strokeWidth={1.6} fill="none" />
        </G>
      ))}
      {bars.filter((_, i) => i % 2 === 0).map((x, i) => (
        <G key={`bl${x}`}>
          <Circle cx={x + 1} cy={446} r={9} fill={i % 2 ? 'url(#bokehGold)' : 'url(#bokehRed)'} opacity={0.75} />
          <Circle cx={x + 1} cy={446} r={1.8} fill={i % 2 ? '#FFF4DC' : '#FFD0D0'} />
        </G>
      ))}
      {/* verre d’eau posé sur la rambarde */}
      <Path d="M318 448 L321 424 L335 424 L338 448 Z" fill="#F4EEE1" fillOpacity={0.12} stroke="#F4EEE1" strokeOpacity={0.45} strokeWidth={0.8} />
      <Path d="M319.5 438 L336.5 438 L338 448 L318 448 Z" fill="#9CC3E6" fillOpacity={0.25} />
      <Path d="M323 427 L324 445" stroke="#FFF" strokeOpacity={0.5} strokeWidth={0.8} />
      {/* plante */}
      <Path d="M40 448 L36 418 L66 418 L62 448 Z" fill="#06070D" />
      <Path d="M51 418 C40 396 30 392 22 394 M51 418 C52 392 60 382 70 380 M51 418 C62 404 74 404 82 408" stroke="#06070D" strokeWidth={3} fill="none" strokeLinecap="round" />
    </G>
  );
}

function Dawn() {
  return (
    <>
      <Defs>
        <LinearGradient id="skyD" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#070C22" />
          <Stop offset="0.3" stopColor="#1D2552" />
          <Stop offset="0.52" stopColor="#5E4A6E" />
          <Stop offset="0.64" stopColor="#C77F64" />
          <Stop offset="0.74" stopColor="#F0B27A" />
        </LinearGradient>
        <CommonDefs />
      </Defs>
      <Rect width={W} height={H} fill="url(#skyD)" />
      <Circle cx={300} cy={430} r={150} fill="url(#bokehWarm)" opacity={0.6} />
      <Circle cx={300} cy={428} r={18} fill="#FFE4BF" opacity={0.9} />
      {[0.16, 0.22, 0.28].map((o, i) => (
        <Path key={i} d={`M${-20 + i * 60} ${120 + i * 40} Q${180 + i * 30} ${100 + i * 30} ${420} ${150 + i * 34}`} stroke="#F4EEE1" strokeOpacity={o * 0.4} strokeWidth={10 - i * 2} fill="none" strokeLinecap="round" />
      ))}
      <Rooftops seed={7} far="#2A2442" near="#130F22" lit="#F2B878" litOpacity={0.55} />
      <Balcony />
      <Rect width={W} height={H} fill="url(#vignette)" />
    </>
  );
}

function Day() {
  return (
    <>
      <Defs>
        <LinearGradient id="skyY" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#0E1A3A" />
          <Stop offset="0.35" stopColor="#2C3B66" />
          <Stop offset="0.58" stopColor="#8E6F78" />
          <Stop offset="0.72" stopColor="#E3AE7C" />
        </LinearGradient>
        <CommonDefs />
      </Defs>
      <Rect width={W} height={H} fill="url(#skyY)" />
      <Circle cx={90} cy={380} r={180} fill="url(#bokehWarm)" opacity={0.4} />
      <Rooftops seed={21} far="#4A3E5A" near="#1A1630" lit="#D2BC90" litOpacity={0.4} />
      <Rect width={W} height={H} fill="url(#vignette)" />
    </>
  );
}

/* ───────────── Bureau, vue sur Madrid la nuit ───────────── */
function Night() {
  const lights = useMemo(() => {
    const r = rng(5);
    const res: React.ReactNode[] = [];
    for (let i = 0; i < 160; i++) {
      const x = 40 + r() * 320;
      const y = 250 + Math.pow(r(), 0.7) * 150;
      const warm = r() > 0.3;
      res.push(<Rect key={i} x={x} y={y} width={1.6 + r() * 1.6} height={1.6 + r() * 1.6} fill={warm ? '#F2B878' : '#F4EEE1'} opacity={0.35 + r() * 0.6} />);
    }
    for (let i = 0; i < 9; i++) res.push(<Circle key={`b${i}`} cx={50 + r() * 300} cy={260 + r() * 130} r={8 + r() * 14} fill="url(#bokehWarm)" opacity={0.35} />);
    return res;
  }, []);
  return (
    <>
      <Defs>
        <LinearGradient id="skyN" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#050818" />
          <Stop offset="0.7" stopColor="#141D44" />
          <Stop offset="1" stopColor="#3A2B44" />
        </LinearGradient>
        <LinearGradient id="desk" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#2A1C16" />
          <Stop offset="0.08" stopColor="#120C0B" />
          <Stop offset="1" stopColor="#050405" />
        </LinearGradient>
        <LinearGradient id="glassRef" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#F4EEE1" stopOpacity="0.07" />
          <Stop offset="0.4" stopColor="#F4EEE1" stopOpacity="0" />
        </LinearGradient>
        <CommonDefs />
      </Defs>
      <Rect width={W} height={H} fill="#04050B" />
      <Rect x={28} y={36} width={344} height={400} fill="url(#skyN)" />
      <Path d="M28 300 L60 300 L60 262 L96 262 L96 286 L130 286 L130 240 L150 240 L150 228 L162 228 L162 300 L210 300 L210 270 L246 270 L246 250 L280 250 L280 290 L320 290 L320 266 L372 266 L372 436 L28 436 Z" fill="#090C1C" />
      {lights}
      <Rect x={28} y={404} width={344} height={32} fill="url(#bokehWarm)" opacity={0.25} />
      <Circle cx={300} cy={96} r={14} fill="#F4EEE1" opacity={0.85} />
      <Circle cx={300} cy={96} r={44} fill="url(#bokehSoft)" />
      <Rect x={28} y={36} width={344} height={400} fill="url(#glassRef)" />
      <NightGarland />
      {/* menuiseries */}
      <Rect x={20} y={28} width={360} height={10} fill="#07080F" />
      <Rect x={20} y={432} width={360} height={12} fill="#07080F" />
      <Rect x={20} y={28} width={10} height={414} fill="#07080F" />
      <Rect x={370} y={28} width={10} height={414} fill="#07080F" />
      <Rect x={196} y={28} width={8} height={414} fill="#07080F" />
      <Rect x={20} y={200} width={360} height={6} fill="#07080F" />
      {/* bureau */}
      <Path d="M0 470 L400 470 L400 600 L0 600 Z" fill="url(#desk)" />
      <Circle cx={70} cy={470} r={120} fill="url(#bokehWarm)" opacity={0.6} />
      <Path d="M42 470 L54 470 L52 400 L96 360 L118 372" stroke="#0B0908" strokeWidth={5} fill="none" strokeLinecap="round" />
      <Path d="M104 360 L136 372 L126 392 L96 380 Z" fill="#0B0908" />
      <Path d="M190 470 L330 470 L322 400 L198 400 Z" fill="#0C0D16" />
      <Rect x={204} y={406} width={112} height={58} fill="#D2BC90" opacity={0.12} />
      <Path d="M176 474 L344 474 L352 482 L168 482 Z" fill="#0E0F18" />
      <Path d="M352 470 h22 v-26 h-22 Z" fill="#0B0908" />
      <Path d="M374 452 q8 0 8 6 q0 6 -8 6" stroke="#0B0908" strokeWidth={3} fill="none" />
      <Path d="M358 438 q-4 -8 2 -14 M366 438 q-4 -8 2 -14" stroke="#F4EEE1" strokeOpacity={0.18} strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <Rect width={W} height={H} fill="url(#vignette)" />
    </>
  );
}

function NightGarland() {
  const dots = Array.from({ length: 13 }, (_, k) => {
    const t = (k + 0.5) / 13;
    const x = 28 + 344 * t;
    const y = 52 + 34 * Math.sin(Math.PI * ((t * 2) % 1));
    return { x, y, red: k % 2 === 0 };
  });
  return (
    <G>
      <Path d="M28 52 Q114 92 200 52 Q286 92 372 52" stroke="#D2BC90" strokeOpacity={0.4} strokeWidth={1} fill="none" />
      {dots.map((d, i) => (
        <G key={i}>
          <Circle cx={d.x} cy={d.y} r={11} fill={d.red ? 'url(#bokehRed)' : 'url(#bokehGold)'} opacity={0.7} />
          <Circle cx={d.x} cy={d.y} r={2.2} fill={d.red ? '#FFD0D0' : '#FFF4DC'} />
        </G>
      ))}
    </G>
  );
}

/* ───────────── Café madrilène ───────────── */
function Cafe() {
  const bok = useMemo(() => {
    const r = rng(3);
    return Array.from({ length: 22 }, (_, i) => ({ x: r() * W, y: 120 + r() * 260, s: 6 + r() * 20, k: i }));
  }, []);
  const arch = (x: number) => `M${x} 420 L${x} 200 Q${x + 50} 120 ${x + 100} 200 L${x + 100} 420 Z`;
  return (
    <>
      <Defs>
        <LinearGradient id="cafeBg" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#140B09" />
          <Stop offset="1" stopColor="#2A170F" />
        </LinearGradient>
        <LinearGradient id="street" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#0A1330" />
          <Stop offset="1" stopColor="#24203A" />
        </LinearGradient>
        <LinearGradient id="counter" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#5A3420" />
          <Stop offset="0.06" stopColor="#24140D" />
          <Stop offset="1" stopColor="#0B0706" />
        </LinearGradient>
        <CommonDefs />
      </Defs>
      <Rect width={W} height={H} fill="url(#cafeBg)" />
      {[20, 150, 280].map((x) => (
        <G key={x}>
          <Path d={arch(x)} fill="url(#street)" />
          <Path d={arch(x)} stroke="#3A2316" strokeWidth={8} fill="none" />
          <Rect x={x + 47} y={150} width={6} height={270} fill="#3A2316" />
        </G>
      ))}
      {bok.map((b) => (
        <Circle key={b.k} cx={b.x} cy={b.y} r={b.s} fill={b.k % 4 === 0 ? 'url(#bokehRed)' : b.k % 3 ? 'url(#bokehWarm)' : 'url(#bokehGold)'} opacity={0.45} />
      ))}
      {[80, 200, 320].map((x) => (
        <G key={`l${x}`}>
          <Path d={`M${x} 0 L${x} 70`} stroke="#0B0706" strokeWidth={1.5} />
          <Path d={`M${x - 16} 86 Q${x} 62 ${x + 16} 86 Z`} fill="#120B08" />
          <Circle cx={x} cy={92} r={70} fill="url(#bokehWarm)" opacity={0.55} />
          <Circle cx={x} cy={88} r={4} fill="#FFE8C4" />
        </G>
      ))}
      <Path d="M0 440 L400 440 L400 600 L0 600 Z" fill="url(#counter)" />
      <Path d="M150 440 h46 l-4 -30 h-38 Z" fill="#0E0907" />
      <Path d="M196 420 q12 0 12 9 q0 9 -12 9" stroke="#0E0907" strokeWidth={3} fill="none" />
      <Ellipse cx={173} cy={441} rx={34} ry={4} fill="#0E0907" />
      <Path d="M162 404 q-5 -10 2 -18 M176 404 q-5 -10 2 -18" stroke="#F4EEE1" strokeOpacity={0.22} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <Rect width={W} height={H} fill="url(#vignette)" />
    </>
  );
}

/* ───────────── Plaza Mayor, marché de Noël ───────────── */
function Plaza() {
  const els = useMemo(() => {
    const r = rng(17);
    const res: React.ReactNode[] = [];
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 16; i++) {
        const lit = r() > 0.35;
        res.push(<Rect key={`w${row}${i}`} x={8 + i * 25} y={250 + row * 44} width={9} height={22} fill={lit ? '#F2B878' : '#120F1E'} opacity={lit ? 0.4 + r() * 0.5 : 0.9} />);
        res.push(<Rect key={`b${row}${i}`} x={5 + i * 25} y={273 + row * 44} width={15} height={2} fill="#05060C" />);
      }
    // sapin de lumières
    for (let k = 0; k < 70; k++) {
      const t = r();
      const y = 230 + t * 220;
      const half = t * 46;
      const x = 200 + (r() * 2 - 1) * half;
      const red = k % 5 === 0;
      res.push(<Circle key={`t${k}`} cx={x} cy={y} r={red ? 1.8 : 1.3} fill={red ? '#FF9A9A' : '#FFF3D8'} opacity={0.95} />);
      if (k % 4 === 0) res.push(<Circle key={`tg${k}`} cx={x} cy={y} r={7} fill={red ? 'url(#bokehRed)' : 'url(#bokehGold)'} opacity={0.55} />);
    }
    return res;
  }, []);
  return (
    <>
      <Defs>
        <LinearGradient id="skyP" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#04060F" />
          <Stop offset="1" stopColor="#1B1C3C" />
        </LinearGradient>
        <LinearGradient id="facadeP" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#1A1528" />
          <Stop offset="1" stopColor="#2B1B22" />
        </LinearGradient>
        <LinearGradient id="groundP" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#2A1B18" />
          <Stop offset="1" stopColor="#06060A" />
        </LinearGradient>
        <CommonDefs />
      </Defs>
      <Rect width={W} height={H} fill="url(#skyP)" />
      <Path d="M0 220 L400 220 L400 470 L0 470 Z" fill="url(#facadeP)" />
      <Path d="M0 220 L400 220" stroke="#D2BC90" strokeOpacity={0.25} />
      {[30, 370].map((x) => (
        <G key={x}>
          <Rect x={x - 18} y={150} width={36} height={70} fill="#151226" />
          <Path d={`M${x - 20} 150 L${x} 112 L${x + 20} 150 Z`} fill="#121022" />
          <Rect x={x - 1} y={96} width={2} height={18} fill="#121022" />
        </G>
      ))}
      {els}
      {Array.from({ length: 9 }, (_, i) => (
        <G key={`a${i}`}>
          <Path d={`M${i * 46 - 4} 470 L${i * 46 - 4} 412 Q${i * 46 + 16} 386 ${i * 46 + 36} 412 L${i * 46 + 36} 470 Z`} fill="#F2B878" opacity={0.5} />
        </G>
      ))}
      <Path d="M0 470 L400 470 L400 600 L0 600 Z" fill="url(#groundP)" />
      {[40, 110, 290, 360].map((x, i) => (
        <G key={`s${x}`}>
          <Rect x={x - 26} y={492} width={52} height={34} fill="#0D0A10" />
          <Path d={`M${x - 32} 494 L${x} 474 L${x + 32} 494 Z`} fill="#D2BC90" opacity={0.75} />
          <Rect x={x - 22} y={500} width={44} height={10} fill="#F2B878" opacity={0.6 + (i % 2) * 0.2} />
          <Circle cx={x} cy={500} r={40} fill="url(#bokehWarm)" opacity={0.3} />
        </G>
      ))}
      <Rect x={190} y={450} width={20} height={40} fill="#07070D" />
      <Path d="M184 450 L186 438 Q190 420 204 424 L214 420 L218 410 L224 414 L220 428 Q222 440 216 450 Z" fill="#07070D" />
      <Rect width={W} height={H} fill="url(#vignette)" />
    </>
  );
}

const SCENES: Record<SceneName | 'plaza', () => React.ReactElement> = {
  evening: Evening,
  dawn: Dawn,
  day: Day,
  night: Night,
  cafe: Cafe,
  plaza: Plaza,
};

const ALIGN: Partial<Record<string, string>> = { dawn: 'xMidYMax slice', cafe: 'xMidYMax slice', night: 'xMidYMax slice' };

/* Petites lueurs qui scintillent doucement par-dessus la scène. */
function Twinkle({ seed }: { seed: number }) {
  const dots = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: 7 }, () => ({ x: r() * 100, y: 15 + r() * 55, s: 3 + r() * 4, d: 1800 + r() * 2600 }));
  }, [seed]);
  return (
    <>
      {dots.map((d, i) => (
        <Glimmer key={i} {...d} />
      ))}
    </>
  );
}

function Glimmer({ x, y, s, d }: { x: number; y: number; s: number; d: number }) {
  const v = useRef(new Animated.Value(0.15)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 0.9, duration: d, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.15, duration: d, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, d]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: s, height: s, borderRadius: s, backgroundColor: '#FFF1D6', opacity: v, shadowColor: '#F2B878', shadowRadius: 8, shadowOpacity: 1 }}
    />
  );
}

export const Scene = memo(function Scene({ name, height, fade = true, twinkle = true }: { name: SceneName | 'plaza'; height: number; fade?: boolean; twinkle?: boolean }) {
  const photo = useStore((s) => (name === 'plaza' ? undefined : s.settings.photos[name as SceneName]));
  const Comp = SCENES[name];
  return (
    <View style={{ height, width: '100%', overflow: 'hidden', backgroundColor: C.night }}>
      {photo ? (
        <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio={ALIGN[name] ?? 'xMidYMid slice'}>
          <Comp />
        </Svg>
      )}
      {twinkle && !photo && <Twinkle seed={name.length * 13} />}
      {fade && (
        <LG colors={['rgba(6,9,19,0.55)', 'rgba(6,9,19,0)', 'rgba(30,10,18,0.40)', C.night]} locations={[0, 0.22, 0.62, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
      )}
    </View>
  );
});
