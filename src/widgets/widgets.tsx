/* Widgets Android NIVAL : verre givré, montagnes, serif. Thème sable ou glacier selon le jour. */
import React from 'react';
import { FlexWidget, ImageWidget, OverlapWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import type { ColorProp } from 'react-native-android-widget';
import { P } from '../components/Icon';
import { WidgetData, WTheme } from './data';

const ART = {
  A: { sq: require('../../assets/widgets/A_sq.png'), wide: require('../../assets/widgets/A_wide.png'), tall: require('../../assets/widgets/A_tall.png') },
  B: { sq: require('../../assets/widgets/B_sq.png'), wide: require('../../assets/widgets/B_wide.png'), tall: require('../../assets/widgets/B_tall.png') },
};

const PAL = {
  A: { text: '#2A1F17', text2: 'rgba(42,31,23,0.62)', accent: '#7B5A43', accent2: '#B08F73', pill: 'rgba(123,90,67,0.13)', glass: 'rgba(255,252,248,0.62)', track: 'rgba(123,90,67,0.16)', line: 'rgba(42,31,23,0.18)', btn: { from: '#A27A5E' as ColorProp, to: '#6E4E3A' as ColorProp }, onBtn: '#FBF7F2' },
  B: { text: '#16283A', text2: 'rgba(22,40,58,0.62)', accent: '#4A7092', accent2: '#8FB0CF', pill: 'rgba(255,255,255,0.5)', glass: 'rgba(255,255,255,0.5)', track: 'rgba(74,112,146,0.18)', line: 'rgba(22,40,58,0.2)', btn: { from: '#6F93B3' as ColorProp, to: '#456A8C' as ColorProp }, onBtn: '#F4F9FD' },
} as const;

const F = { serif: 'Newsreader_500Medium', italic: 'Newsreader_400Regular_Italic', reg: 'Inter_400Regular', semi: 'Inter_600SemiBold' };

type Props = { d: WidgetData; w: number; h: number };

const icon = (name: string, color: string, size: number, stroke = 1.7) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"><path d="${P[name] ?? P.sparkle}" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function ringSvg(size: number, stroke: number, ratio: number, c1: string, c2: string, track: string) {
  const r = size / 2 - stroke / 2;
  const C = 2 * Math.PI * r;
  const f = Math.max(0.004, Math.min(1, ratio));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="${track}" stroke-width="${stroke}" fill="none"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="url(#g)" stroke-width="${stroke}" fill="none" stroke-linecap="round" stroke-dasharray="${C * f} ${C}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
}

function Shell({ t, shape, w, h, children, pad }: { t: WTheme; shape: 'sq' | 'wide' | 'tall'; w: number; h: number; children: React.ReactNode; pad: number }) {
  return (
    <OverlapWidget clickAction="OPEN_APP" style={{ height: 'match_parent', width: 'match_parent', borderRadius: 28 }}>
      <ImageWidget image={ART[t][shape]} imageWidth={Math.round(w)} imageHeight={Math.round(h)} resizeMode="cover" />
      <FlexWidget style={{ height: 'match_parent', width: 'match_parent', padding: pad }}>{children}</FlexWidget>
    </OverlapWidget>
  );
}

const Txt = ({ text, size, font = F.reg, color, lines = 1, style }: { text: string; size: number; font?: string; color: string; lines?: number; style?: object }) => (
  <TextWidget text={text} maxLines={lines} truncate="END" style={{ fontSize: size, fontFamily: font, color: color as ColorProp, ...style }} />
);

const Bar = ({ c, h = 22 }: { c: string; h?: number }) => <FlexWidget style={{ width: 1, height: h, backgroundColor: c as ColorProp }} />;

/* ───────── Sommeil (carré) ───────── */
export function SleepWidget({ d, w, h }: Props) {
  const p = PAL[d.theme];
  const k = Math.max(0.75, Math.min(1.5, Math.min(w, h) / 160));
  const ring = Math.round(Math.min(w * 0.66, h * 0.6));
  const s = d.sleep;
  return (
    <Shell t={d.theme} shape="sq" w={w} h={h} pad={Math.round(14 * k)}>
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 8, width: 'match_parent' }}>
        <SvgWidget svg={icon('moon', p.accent, Math.round(20 * k))} style={{ width: Math.round(20 * k), height: Math.round(20 * k) }} />
        <Bar c={p.line} h={Math.round(20 * k)} />
        <Txt text="Sommeil" size={Math.round(19 * k)} font={F.serif} color={p.text} />
      </FlexWidget>
      <FlexWidget style={{ flex: 1, width: 'match_parent', alignItems: 'center', justifyContent: 'center' }}>
        <OverlapWidget style={{ width: ring, height: ring }}>
          <SvgWidget svg={ringSvg(ring, Math.round(ring * 0.1), s?.ratio ?? 0, p.accent2, p.accent, p.track)} style={{ width: ring, height: ring }} />
          <FlexWidget style={{ width: ring, height: ring, alignItems: 'center', justifyContent: 'center' }}>
            <Txt text={s ? s.text : '—'} size={Math.round(ring * 0.2)} font={F.serif} color={p.text} />
            <FlexWidget style={{ backgroundColor: p.pill as ColorProp, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 3, marginTop: 4 }}>
              <Txt text={s ? s.quality : 'À renseigner'} size={Math.round(10 * k)} font={F.reg} color={p.accent} />
            </FlexWidget>
          </FlexWidget>
        </OverlapWidget>
      </FlexWidget>
    </Shell>
  );
}

/* ───────── Séance du jour (large) ───────── */
export function SessionWidget({ d, w, h }: Props) {
  const p = PAL[d.theme];
  const k = Math.max(0.8, Math.min(1.4, h / 150));
  const se = d.session;
  return (
    <Shell t={d.theme} shape="wide" w={w} h={h} pad={Math.round(14 * k)}>
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 8, width: 'match_parent' }}>
        <SvgWidget svg={icon('dumbbell', p.accent, Math.round(22 * k))} style={{ width: Math.round(22 * k), height: Math.round(22 * k) }} />
        <Bar c={p.line} h={Math.round(18 * k)} />
        <Txt text={se.done ? 'AUJOURD’HUI · FAITE' : 'AUJOURD’HUI'} size={Math.round(10.5 * k)} font={F.semi} color={p.text2} style={{ letterSpacing: 0.18 }} />
      </FlexWidget>
      <FlexWidget style={{ flex: 1, width: 'match_parent', justifyContent: 'center' }}>
        <Txt text="Séance du jour" size={Math.round(14 * k)} font={F.italic} color={p.text2} />
        <Txt text={se.title} size={Math.round(25 * k)} font={F.serif} color={p.text} lines={2} style={{ width: Math.round(w * 0.72) }} />
        <FlexWidget style={{ flexDirection: 'row', marginTop: 4 }}>
          <FlexWidget style={{ backgroundColor: p.pill as ColorProp, borderRadius: 99, paddingHorizontal: 11, paddingVertical: 3 }}>
            <Txt text={se.chip} size={Math.round(12 * k)} font={F.reg} color={p.text} />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
      {!se.rest && (
        <FlexWidget style={{ width: 'match_parent', borderRadius: 99, backgroundGradient: { from: p.btn.from, to: p.btn.to, orientation: 'LEFT_RIGHT' }, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: Math.round(8 * k) }}>
          <Txt text="Voir ma séance" size={Math.round(16 * k)} font={F.serif} color={p.onBtn} />
          <SvgWidget svg={icon('arrow', p.onBtn, Math.round(20 * k), 1.8)} style={{ width: Math.round(20 * k), height: Math.round(20 * k) }} />
        </FlexWidget>
      )}
    </Shell>
  );
}

/* ───────── Hydratation (carré, bouton +250 ml) ───────── */
export function WaterWidget({ d, w, h }: Props) {
  const p = PAL[d.theme];
  const k = Math.max(0.75, Math.min(1.5, Math.min(w, h) / 160));
  const ring = Math.round(Math.min(w * 0.34, 84 * k));
  const barW = Math.max(40, Math.round(w - 28 * k - ring - 10));
  const fill = Math.max(4, Math.round(barW * Math.min(1, d.water.ml / d.water.goal)));
  return (
    <Shell t={d.theme} shape="sq" w={w} h={h} pad={Math.round(14 * k)}>
      <SvgWidget svg={icon('drop', p.accent, Math.round(22 * k))} style={{ width: Math.round(22 * k), height: Math.round(22 * k) }} />
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent', justifyContent: 'space-between', marginTop: 2 }}>
        <FlexWidget style={{ width: barW }}>
          <Txt text="Hydratation" size={Math.round(19 * k)} font={F.serif} color={p.text} />
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 4 }}>
            <Txt text={d.water.liters} size={Math.round(24 * k)} font={F.serif} color={p.text} />
            <Txt text={`/ ${d.water.goalLiters}`} size={Math.round(12 * k)} font={F.serif} color={p.text2} />
          </FlexWidget>
          <FlexWidget style={{ width: barW, height: 7, borderRadius: 4, backgroundColor: p.track as ColorProp, marginTop: 4 }}>
            <FlexWidget style={{ width: fill, height: 7, borderRadius: 4, backgroundColor: p.accent as ColorProp }} />
          </FlexWidget>
        </FlexWidget>
        <OverlapWidget style={{ width: ring, height: ring }}>
          <SvgWidget svg={ringSvg(ring, Math.round(ring * 0.13), d.water.ml / d.water.goal, p.accent2, p.accent, p.track)} style={{ width: ring, height: ring }} />
          <FlexWidget style={{ width: ring, height: ring, alignItems: 'center', justifyContent: 'center' }}>
            <Txt text={`${d.water.pct} %`} size={Math.round(ring * 0.24)} font={F.serif} color={p.text} />
          </FlexWidget>
        </OverlapWidget>
      </FlexWidget>
      <FlexWidget style={{ flex: 1 }} />
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent', backgroundColor: p.glass as ColorProp, borderRadius: 18, paddingHorizontal: 10, paddingVertical: 6, flexGap: 8 }}>
        <SvgWidget svg={icon('target', p.accent, Math.round(20 * k))} style={{ width: Math.round(20 * k), height: Math.round(20 * k) }} />
        <FlexWidget style={{ flex: 1 }}>
          <Txt text="Objectif du jour" size={Math.round(11.5 * k)} font={F.semi} color={p.text} />
          <Txt text={d.water.pct >= 100 ? 'Objectif atteint' : `${d.water.pct} % atteint`} size={Math.round(11.5 * k)} font={F.italic} color={p.text2} />
        </FlexWidget>
        <FlexWidget clickAction="ADD_WATER" style={{ backgroundColor: p.accent as ColorProp, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 5 }}>
          <Txt text="+ 250" size={Math.round(12 * k)} font={F.semi} color={p.onBtn} />
        </FlexWidget>
      </FlexWidget>
    </Shell>
  );
}

/* ───────── Bilan du mois (large) ───────── */
const laurel = (color: string, flip: boolean) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="64" viewBox="0 0 34 64" fill="none" ${flip ? 'transform="scale(-1,1)"' : ''}><g fill="${color}" fill-opacity="0.55"><ellipse cx="22" cy="8" rx="4" ry="8" transform="rotate(30 22 8)"/><ellipse cx="14" cy="20" rx="4" ry="8" transform="rotate(20 14 20)"/><ellipse cx="9" cy="33" rx="4" ry="8" transform="rotate(8 9 33)"/><ellipse cx="9" cy="46" rx="4" ry="8" transform="rotate(-6 9 46)"/><ellipse cx="14" cy="57" rx="4" ry="6" transform="rotate(-25 14 57)"/></g></svg>`;

export function MonthWidget({ d, w, h }: Props) {
  const p = PAL[d.theme];
  const k = Math.max(0.8, Math.min(1.4, h / 150));
  const m = d.month;
  const tile = (ic: string, top: string | null, bottom: string) => (
    <FlexWidget style={{ flex: 1, flexDirection: 'row', alignItems: 'center', flexGap: 6, backgroundColor: p.glass as ColorProp, borderRadius: 16, paddingHorizontal: 8, paddingVertical: 6 }}>
      <SvgWidget svg={icon(ic, p.accent, Math.round(20 * k))} style={{ width: Math.round(20 * k), height: Math.round(20 * k) }} />
      <FlexWidget style={{ flex: 1 }}>
        {top ? <Txt text={top} size={Math.round(9.5 * k)} font={F.reg} color={p.text2} /> : null}
        <Txt text={bottom} size={Math.round(14 * k)} font={F.serif} color={p.text} />
      </FlexWidget>
    </FlexWidget>
  );
  return (
    <Shell t={d.theme} shape="wide" w={w} h={h} pad={Math.round(12 * k)}>
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 8, width: 'match_parent' }}>
        <SvgWidget svg={icon('sparkle', p.accent, Math.round(18 * k), 1.5)} style={{ width: Math.round(18 * k), height: Math.round(18 * k) }} />
        <Txt text="Bilan du mois" size={Math.round(19 * k)} font={F.serif} color={p.text} />
      </FlexWidget>
      <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
        <SvgWidget svg={laurel(p.accent2, false)} style={{ width: Math.round(20 * k), height: Math.round(40 * k) }} />
        <FlexWidget style={{ alignItems: 'center', marginHorizontal: 4 }}>
          <Txt text={m.big} size={Math.round(34 * k)} font={F.serif} color={p.text} />
          <Txt text={m.label} size={Math.round(11 * k)} font={F.italic} color={p.text2} />
        </FlexWidget>
        <SvgWidget svg={laurel(p.accent2, true)} style={{ width: Math.round(20 * k), height: Math.round(40 * k) }} />
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', flexGap: 6 }}>
        {tile('dumbbell', null, `${m.sessions} séance${m.sessions > 1 ? 's' : ''}`)}
        {tile('moon', 'Sommeil moyen', m.sleep ?? '—')}
        {tile('drop', 'Hydratation', m.water ?? '—')}
      </FlexWidget>
    </Shell>
  );
}

/* ───────── Records corporels (haut) ───────── */
function chartSvg(points: number[], w: number, h: number, color: string, fillTop: string) {
  const mn = Math.min(...points) - 0.5;
  const mx = Math.max(...points) + 0.5;
  const pad = 8;
  const xy = points.map((v, i) => ({ x: pad + (i * (w - pad * 2 - 40)) / Math.max(1, points.length - 1), y: 22 + (1 - (v - mn) / (mx - mn)) * (h - 34) }));
  let line = `M${xy[0].x} ${xy[0].y}`;
  for (let i = 0; i < xy.length - 1; i++) {
    const a = xy[i - 1] ?? xy[i], b = xy[i], c = xy[i + 1], e = xy[i + 2] ?? c;
    line += ` C${b.x + (c.x - a.x) * 0.18} ${b.y + (c.y - a.y) * 0.18} ${c.x - (e.x - b.x) * 0.18} ${c.y - (e.y - b.y) * 0.18} ${c.x} ${c.y}`;
  }
  const last = xy[xy.length - 1];
  const area = `${line} L${last.x} ${h - 4} L${xy[0].x} ${h - 4} Z`;
  const dots = xy.map((p, i) => `<circle cx="${p.x}" cy="${p.y}" r="${i === xy.length - 1 ? 5 : 3}" fill="${i === xy.length - 1 ? color : '#FFFFFF'}" stroke="${color}" stroke-width="1.6"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${fillTop}" stop-opacity="0.35"/><stop offset="1" stop-color="${fillTop}" stop-opacity="0"/></linearGradient></defs><path d="${area}" fill="url(#a)"/><path d="${line}" stroke="${color}" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${dots}</svg>`;
}

export function RecordsWidget({ d, w, h }: Props) {
  const p = PAL[d.theme];
  const k = Math.max(0.8, Math.min(1.4, w / 170));
  const b = d.body;
  const rows = [['scale', 'Poids', b.weight], ['ruler', 'Taille', b.height], ['drop', 'Masse grasse', b.fat]];
  const chartW = Math.round(w - 28 * k - 20);
  const chartH = Math.max(60, Math.round(h * 0.2));
  return (
    <Shell t={d.theme} shape="tall" w={w} h={h} pad={Math.round(13 * k)}>
      <Txt text="NIVAL" size={Math.round(10 * k)} font={F.semi} color={p.text2} style={{ letterSpacing: 0.3 }} />
      <Txt text="Records" size={Math.round(34 * k)} font={F.serif} color={p.text} />
      <FlexWidget style={{ height: Math.round(h * 0.2) }} />
      <FlexWidget style={{ width: 'match_parent', flexGap: 6 }}>
        {rows.map(([ic, label, val]) => (
          <FlexWidget key={label} style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', flexGap: 8, backgroundColor: p.glass as ColorProp, borderRadius: 16, paddingHorizontal: 10, paddingVertical: Math.round(7 * k) }}>
            <SvgWidget svg={icon(ic, p.accent, Math.round(20 * k), 1.6)} style={{ width: Math.round(20 * k), height: Math.round(20 * k) }} />
            <Txt text={label} size={Math.round(13 * k)} font={F.serif} color={p.text} style={{ flex: 1 }} />
            <FlexWidget style={{ backgroundColor: p.pill as ColorProp, borderRadius: 99, paddingHorizontal: 11, paddingVertical: 3 }}>
              <Txt text={val} size={Math.round(14 * k)} font={F.serif} color={p.text} />
            </FlexWidget>
          </FlexWidget>
        ))}
      </FlexWidget>
      <FlexWidget style={{ flex: 1, width: 'match_parent', backgroundColor: p.glass as ColorProp, borderRadius: 18, padding: 10, marginTop: 8 }}>
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 6 }}>
          <SvgWidget svg={icon('progress', p.accent, Math.round(18 * k))} style={{ width: Math.round(18 * k), height: Math.round(18 * k) }} />
          <Txt text="Évolution" size={Math.round(15 * k)} font={F.serif} color={p.text} />
        </FlexWidget>
        {b.points.length >= 2 ? (
          <FlexWidget style={{ flex: 1, width: 'match_parent', justifyContent: 'flex-end' }}>
            <SvgWidget svg={chartSvg(b.points, chartW, chartH, p.accent, p.accent2)} style={{ width: chartW, height: chartH }} />
            <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', width: 'match_parent' }}>
              <Txt text={b.first} size={Math.round(9.5 * k)} color={p.text2} />
              <Txt text={b.last} size={Math.round(9.5 * k)} color={p.text2} />
            </FlexWidget>
          </FlexWidget>
        ) : (
          <FlexWidget style={{ flex: 1, justifyContent: 'center' }}>
            <Txt text="Ajoute deux pesées pour voir ta courbe." size={Math.round(11 * k)} color={p.text2} lines={2} />
          </FlexWidget>
        )}
      </FlexWidget>
    </Shell>
  );
}

export const WIDGETS = { Sommeil: SleepWidget, Seance: SessionWidget, Hydratation: WaterWidget, Bilan: MonthWidget, Records: RecordsWidget } as const;
export type WidgetName = keyof typeof WIDGETS;
