/* Widgets Android de l’écran d’accueil. Chaque widget adapte sa mise en page à sa taille (en dp). */
import React from 'react';
import { FlexWidget, ImageWidget, OverlapWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import type { ColorProp } from 'react-native-android-widget';
import { P } from '../components/Icon';
import { WidgetData } from './data';

const K = {
  ivory: '#F4EEE1',
  ivory2: 'rgba(235, 235, 245, 0.62)',
  ivory3: 'rgba(235, 235, 245, 0.32)',
  gold: '#D2BC90',
  amber: '#E59A55',
  berry: '#D9545F',
  sage: '#9DB8A0',
  ink: '#0A0E1C',
  fill: 'rgba(118, 118, 128, 0.26)',
  card: 'rgba(255, 255, 255, 0.07)',
} as const;

const FONT = { reg: 'Inter_400Regular', semi: 'Inter_600SemiBold', bold: 'Inter_700Bold', serif: 'CormorantGaramond_600SemiBold' };

const BG = { from: '#141A36' as ColorProp, to: '#05060B' as ColorProp, orientation: 'TL_BR' as const };
const BG_RED = { from: '#5A1726' as ColorProp, to: '#120A16' as ColorProp, orientation: 'TL_BR' as const };

type Props = { d: WidgetData; w: number; h: number };

const icon = (name: string, color: string, size = 24, stroke = 1.8) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"><path d="${P[name] ?? P.sparkle}" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* Anneaux concentriques (SVG) */
function ringsSvg(vals: { r: number; c1: string; c2: string }[], size: number) {
  const st = size * 0.1;
  const gap = size * 0.025;
  const arcs = vals
    .map((v, i) => {
      const rad = size / 2 - st / 2 - i * (st + gap);
      const C = 2 * Math.PI * rad;
      const f = Math.max(0.001, Math.min(1, v.r));
      return `<defs><linearGradient id="g${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${v.c1}"/><stop offset="1" stop-color="${v.c2}"/></linearGradient></defs>
      <circle cx="${size / 2}" cy="${size / 2}" r="${rad}" stroke="${v.c2}" stroke-opacity="0.22" stroke-width="${st}" fill="none"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${rad}" stroke="url(#g${i})" stroke-width="${st}" fill="none" stroke-linecap="round" stroke-dasharray="${C * f} ${C}" transform="rotate(-90 ${size / 2} ${size / 2})"/>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${arcs}</svg>`;
}

function Shell({ children, red, pad = 14 }: { children: React.ReactNode; red?: boolean; pad?: number }) {
  return (
    <FlexWidget clickAction="OPEN_APP" style={{ height: 'match_parent', width: 'match_parent', backgroundGradient: red ? BG_RED : BG, borderRadius: 26, padding: pad }}>
      {children}
    </FlexWidget>
  );
}

const Eyebrow = ({ text, color = K.ivory2 }: { text: string; color?: string }) => (
  <TextWidget text={text.toUpperCase()} style={{ fontSize: 10.5, fontFamily: FONT.semi, color: color as ColorProp, letterSpacing: 0.06 }} maxLines={1} truncate="END" />
);

/* ───────── 1. Noël ───────── */
export function NoelWidget({ d, w, h }: Props) {
  const small = w < 100 || h < 100;
  if (small) {
    return (
      <FlexWidget clickAction="OPEN_APP" style={{ height: 'match_parent', width: 'match_parent', backgroundGradient: BG_RED, borderRadius: 26, alignItems: 'center', justifyContent: 'center' }}>
        <TextWidget text={d.xmas === 0 ? '✦' : String(d.xmas)} style={{ fontSize: Math.min(w, h) * 0.42, fontFamily: FONT.serif, color: K.ivory }} />
        <TextWidget text={d.xmas === 0 ? 'Noël' : 'J · Noël'} style={{ fontSize: 10, fontFamily: FONT.semi, color: '#F3B4B9' }} />
      </FlexWidget>
    );
  }
  return (
    <Shell red pad={16}>
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 6, width: 'match_parent' }}>
        <SvgWidget svg={icon('star', K.gold, 16, 2)} style={{ width: 16, height: 16 }} />
        <Eyebrow text="Avant Noël" color="#F3B4B9" />
      </FlexWidget>
      <FlexWidget style={{ flex: 1, justifyContent: 'center' }}>
        <TextWidget text={d.xmas === 0 ? 'Joyeux Noël' : `J-${d.xmas}`} style={{ fontSize: Math.min(64, h * 0.38), fontFamily: FONT.serif, color: K.ivory }} />
        {h >= 160 && <TextWidget text={d.hello} style={{ fontSize: 14, fontFamily: FONT.semi, color: K.ivory, marginTop: 4 }} maxLines={1} />}
      </FlexWidget>
      <TextWidget text={d.dateLabel} style={{ fontSize: 12, fontFamily: FONT.reg, color: K.ivory2 }} maxLines={1} />
    </Shell>
  );
}

/* ───────── 2. Maintenant ───────── */
export function NowWidget({ d, w, h }: Props) {
  const n = d.next;
  if (h < 100) {
    return (
      <Shell pad={12}>
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 10, height: 'match_parent', width: 'match_parent' }}>
          <TextWidget text={n ? n.time : '✓'} style={{ fontSize: 22, fontFamily: FONT.bold, color: K.gold }} />
          <TextWidget text={n ? n.title : 'Journée bouclée'} style={{ fontSize: 14, fontFamily: FONT.semi, color: K.ivory }} maxLines={2} truncate="END" />
        </FlexWidget>
      </Shell>
    );
  }
  const wide = w >= 230;
  return (
    <Shell pad={16}>
      <Eyebrow text="Maintenant" />
      <FlexWidget style={{ flexDirection: 'row', flex: 1, width: 'match_parent', flexGap: 14 }}>
        <FlexWidget style={{ flex: 1, justifyContent: 'center' }}>
          <TextWidget text={n ? n.time : '✓'} style={{ fontSize: 34, fontFamily: FONT.bold, color: K.ivory }} />
          <TextWidget text={n ? n.title : 'Journée bouclée'} style={{ fontSize: 15, fontFamily: FONT.semi, color: K.gold }} maxLines={2} truncate="END" />
          {n && !wide && h >= 150 && <TextWidget text={n.desc} style={{ fontSize: 12, fontFamily: FONT.reg, color: K.ivory2, marginTop: 4 }} maxLines={2} truncate="END" />}
        </FlexWidget>
        {wide && (
          <FlexWidget style={{ flex: 1, justifyContent: 'center', flexGap: 6 }}>
            {d.upcoming.slice(1, h >= 150 ? 4 : 3).map((s) => (
              <FlexWidget key={s.id} style={{ flexDirection: 'row', flexGap: 8, alignItems: 'center' }}>
                <TextWidget text={s.time} style={{ fontSize: 12, fontFamily: FONT.semi, color: K.ivory2 }} />
                <TextWidget text={s.title} style={{ fontSize: 12, fontFamily: FONT.reg, color: K.ivory }} maxLines={1} truncate="END" />
              </FlexWidget>
            ))}
          </FlexWidget>
        )}
      </FlexWidget>
    </Shell>
  );
}

/* ───────── 3. Ma journée (anneaux) ───────── */
export function DayWidget({ d, w, h }: Props) {
  const habitsDone = d.habits.filter((x) => x.done).length;
  const rings = [
    { r: d.steps.total ? d.steps.done / d.steps.total : 0, c1: '#FF8C96', c2: '#B8323F' },
    { r: d.habits.length ? habitsDone / d.habits.length : 0, c1: '#FFF1CF', c2: '#C9A86A' },
    { r: (d.score ?? 0) / 100, c1: '#D7EBD9', c2: '#7FA585' },
  ];
  const wide = w >= 230;
  const tall = h >= 230;
  const ringSize = Math.floor(Math.min(wide ? h - 32 : w - 32, tall ? 130 : 999, h - (wide ? 32 : 52)));
  const legend = (
    <FlexWidget style={{ flexGap: 6, justifyContent: 'center' }}>
      {[
        { l: 'Routine', v: `${d.steps.done}/${d.steps.total}`, c: K.berry },
        { l: 'Habitudes', v: `${habitsDone}/${d.habits.length}`, c: K.gold },
        { l: d.scoreLabel, v: d.score !== null ? `${d.score}%` : '—', c: K.sage },
      ].map((x) => (
        <FlexWidget key={x.l}>
          <TextWidget text={x.l} style={{ fontSize: 11, fontFamily: FONT.reg, color: K.ivory2 }} />
          <TextWidget text={x.v} style={{ fontSize: 18, fontFamily: FONT.bold, color: x.c as ColorProp }} />
        </FlexWidget>
      ))}
    </FlexWidget>
  );
  return (
    <Shell pad={16}>
      <FlexWidget style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'center', justifyContent: wide ? 'flex-start' : 'center', flexGap: 16, width: 'match_parent', height: tall ? 'wrap_content' : 'match_parent' }}>
        <SvgWidget svg={ringsSvg(rings, Math.max(60, ringSize))} style={{ width: Math.max(60, ringSize), height: Math.max(60, ringSize) }} />
        {wide ? legend : <TextWidget text={`${d.steps.done}/${d.steps.total} · ${habitsDone}/${d.habits.length}`} style={{ fontSize: 12, fontFamily: FONT.semi, color: K.ivory2 }} />}
      </FlexWidget>
      {tall && (
        <FlexWidget style={{ marginTop: 14, flexGap: 6, width: 'match_parent' }}>
          <Eyebrow text="À venir" />
          {d.upcoming.slice(0, Math.floor((h - ringSize - 90) / 22)).map((s) => (
            <FlexWidget key={s.id} style={{ flexDirection: 'row', flexGap: 10, alignItems: 'center' }}>
              <TextWidget text={s.time} style={{ fontSize: 13, fontFamily: FONT.semi, color: K.gold }} />
              <TextWidget text={s.title} style={{ fontSize: 13, fontFamily: FONT.reg, color: K.ivory }} maxLines={1} truncate="END" />
            </FlexWidget>
          ))}
          <TextWidget text={d.sport} style={{ fontSize: 12, fontFamily: FONT.reg, color: K.ivory2, marginTop: 4 }} maxLines={1} truncate="END" />
        </FlexWidget>
      )}
    </Shell>
  );
}

/* ───────── 4. Avent ───────── */
export function AdventWidget({ d, w, h }: Props) {
  const a = d.advent;
  const ball = Math.min(64, Math.floor(Math.min(w, h) * 0.42));
  const Ball = (
    <FlexWidget style={{ width: ball, height: ball, borderRadius: ball / 2, backgroundColor: a?.done ? K.gold : '#8E2433', borderWidth: 2, borderColor: K.berry, alignItems: 'center', justifyContent: 'center' }}>
      {a?.done ? (
        <SvgWidget svg={icon('check', K.ink, ball * 0.5, 2.6)} style={{ width: ball * 0.5, height: ball * 0.5 }} />
      ) : a ? (
        <TextWidget text={String(a.day)} style={{ fontSize: ball * 0.45, fontFamily: FONT.serif, color: K.ivory }} />
      ) : (
        <SvgWidget svg={icon('gift', K.ivory, ball * 0.5)} style={{ width: ball * 0.5, height: ball * 0.5 }} />
      )}
    </FlexWidget>
  );
  const title = a ? a.title : d.daysToAdvent > 0 ? `Ouvre dans ${d.daysToAdvent} j` : `${d.balance} pts`;
  const sub = a ? `${a.diff} · ${a.points} pts${a.done ? ' · réussi' : ''}` : 'Calendrier de l’Avent';
  if (w < 230) {
    return (
      <Shell red pad={14}>
        {Ball}
        <FlexWidget style={{ flex: 1, justifyContent: 'flex-end' }}>
          <TextWidget text={title} style={{ fontSize: 15, fontFamily: FONT.bold, color: K.ivory }} maxLines={2} truncate="END" />
          <TextWidget text={sub} style={{ fontSize: 11, fontFamily: FONT.semi, color: '#F3B4B9', marginTop: 2 }} maxLines={1} />
        </FlexWidget>
      </Shell>
    );
  }
  return (
    <Shell red pad={16}>
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 14, height: 'match_parent', width: 'match_parent' }}>
        {Ball}
        <FlexWidget style={{ flex: 1 }}>
          <Eyebrow text={a ? `Défi du jour · ${a.points} pts` : 'Avent'} color="#F3B4B9" />
          <TextWidget text={title} style={{ fontSize: 18, fontFamily: FONT.bold, color: K.ivory, marginTop: 2 }} maxLines={2} truncate="END" />
          {a && <TextWidget text={a.desc} style={{ fontSize: 12, fontFamily: FONT.reg, color: K.ivory2, marginTop: 3 }} maxLines={h >= 150 ? 3 : 2} truncate="END" />}
          <TextWidget text={`Solde : ${d.balance} pts`} style={{ fontSize: 11, fontFamily: FONT.semi, color: K.gold, marginTop: 4 }} />
        </FlexWidget>
      </FlexWidget>
    </Shell>
  );
}

/* ───────── 5. Habitudes (cochables) ───────── */
export function HabitsWidget({ d, w, h }: Props) {
  const done = d.habits.filter((x) => x.done).length;
  const size = h < 100 ? Math.min(40, h - 20) : 44;
  const perRow = Math.max(3, Math.floor((w - 24) / (size + 10)));
  const rows = h < 100 ? 1 : Math.max(1, Math.floor((h - 50) / (size + 10)));
  const list = d.habits.slice(0, perRow * rows);
  const chunks: (typeof list)[] = [];
  for (let i = 0; i < list.length; i += perRow) chunks.push(list.slice(i, i + perRow));
  return (
    <Shell pad={12}>
      {h >= 100 && (
        <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', width: 'match_parent', marginBottom: 8 }}>
          <Eyebrow text="Habitudes" />
          <TextWidget text={`${done}/${d.habits.length}`} style={{ fontSize: 12, fontFamily: FONT.bold, color: K.gold }} />
        </FlexWidget>
      )}
      <FlexWidget style={{ flex: 1, justifyContent: 'center', flexGap: 10, width: 'match_parent' }}>
        {chunks.map((row, ri) => (
          <FlexWidget key={ri} style={{ flexDirection: 'row', justifyContent: 'space-between', width: 'match_parent' }}>
            {row.map((x) => (
              <FlexWidget
                key={x.id}
                clickAction="TOGGLE_HABIT"
                clickActionData={{ id: x.id, day: d.day }}
                accessibilityLabel={x.title}
                style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: x.done ? K.gold : K.fill, alignItems: 'center', justifyContent: 'center' }}
              >
                <SvgWidget svg={icon(x.done ? 'check' : x.icon, x.done ? K.ink : K.gold, size * 0.45, x.done ? 2.6 : 1.8)} style={{ width: size * 0.45, height: size * 0.45 }} />
              </FlexWidget>
            ))}
          </FlexWidget>
        ))}
      </FlexWidget>
    </Shell>
  );
}

/* ───────── 6. Planning ───────── */
export function PlanningWidget({ d, w, h }: Props) {
  const max = Math.max(2, Math.floor((h - 70) / 30));
  return (
    <Shell pad={16}>
      <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', width: 'match_parent' }}>
        <TextWidget text={d.dateLabel} style={{ fontSize: 13, fontFamily: FONT.bold, color: K.ivory }} maxLines={1} />
        <TextWidget text={`${d.steps.done}/${d.steps.total}`} style={{ fontSize: 13, fontFamily: FONT.bold, color: K.berry }} />
      </FlexWidget>
      <FlexWidget style={{ marginTop: 10, flexGap: 8, width: 'match_parent' }}>
        {d.upcoming.length === 0 && <TextWidget text="Journée bouclée. Repose-toi." style={{ fontSize: 13, fontFamily: FONT.reg, color: K.ivory2 }} />}
        {d.upcoming.slice(0, max).map((s, i) => (
          <FlexWidget key={s.id} style={{ flexDirection: 'row', alignItems: 'center', flexGap: 10, width: 'match_parent' }}>
            <FlexWidget style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: i === 0 ? '#8E2433' : K.fill, alignItems: 'center', justifyContent: 'center' }}>
              <FlexWidget style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: i === 0 ? K.ivory : K.ivory3 }} />
            </FlexWidget>
            <TextWidget text={s.time} style={{ fontSize: 13, fontFamily: FONT.semi, color: i === 0 ? K.berry : K.gold }} />
            <TextWidget text={s.title} style={{ fontSize: 13, fontFamily: i === 0 ? FONT.semi : FONT.reg, color: K.ivory }} maxLines={1} truncate="END" />
          </FlexWidget>
        ))}
      </FlexWidget>
    </Shell>
  );
}

/* ───────── 7. Madrid (photo du moment) ───────── */
const PHOTO = {
  dawn: require('../../assets/scenes/dawn.jpg'),
  plaza: require('../../assets/scenes/plaza.jpg'),
  evening: require('../../assets/scenes/evening.jpg'),
  night: require('../../assets/scenes/night.jpg'),
};

export function MadridWidget({ d, w, h }: Props) {
  return (
    <OverlapWidget clickAction="OPEN_APP" style={{ height: 'match_parent', width: 'match_parent', borderRadius: 26, overflow: 'hidden' }}>
      <ImageWidget image={PHOTO[d.scene]} imageWidth={Math.round(w)} imageHeight={Math.round(h)} resizeMode="cover" radius={26} />
      <FlexWidget style={{ height: 'match_parent', width: 'match_parent', backgroundGradient: { from: 'rgba(5, 6, 11, 0.05)', to: 'rgba(5, 6, 11, 0.85)', orientation: 'TOP_BOTTOM' }, borderRadius: 26, padding: 14, justifyContent: 'space-between' }}>
        <FlexWidget style={{ backgroundColor: '#8E2433', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 }}>
          <TextWidget text={d.xmas === 0 ? 'Joyeux Noël' : `J-${d.xmas}`} style={{ fontSize: 11, fontFamily: FONT.semi, color: K.ivory }} />
        </FlexWidget>
        <FlexWidget style={{ width: 'match_parent' }}>
          <TextWidget text={d.hello} style={{ fontSize: w >= 230 ? 24 : 18, fontFamily: FONT.serif, color: K.ivory }} maxLines={2} truncate="END" />
          {h >= 150 && <TextWidget text={d.next ? `${d.next.time} · ${d.next.title}` : d.line} style={{ fontSize: 12, fontFamily: FONT.semi, color: K.gold, marginTop: 2 }} maxLines={1} truncate="END" />}
        </FlexWidget>
      </FlexWidget>
    </OverlapWidget>
  );
}

export const WIDGETS = {
  Noel: NoelWidget,
  Maintenant: NowWidget,
  Journee: DayWidget,
  Avent: AdventWidget,
  Habitudes: HabitsWidget,
  Planning: PlanningWidget,
  Madrid: MadridWidget,
} as const;

export type WidgetName = keyof typeof WIDGETS;

export const WIDGET_META: Record<WidgetName, { label: string; desc: string; sizes: string; w: number; h: number }> = {
  Noel: { label: 'Noël', desc: 'Compte à rebours jusqu’au 25.', sizes: '1×1 → 4×4', w: 150, h: 150 },
  Maintenant: { label: 'Maintenant', desc: 'Ta prochaine étape et la suite.', sizes: '2×1 → 4×2', w: 320, h: 150 },
  Journee: { label: 'Ma journée', desc: 'Tes anneaux : routine, habitudes, note.', sizes: '2×2 → 4×4', w: 320, h: 320 },
  Avent: { label: 'Avent', desc: 'Le défi du jour et tes points.', sizes: '2×2 → 4×2', w: 320, h: 150 },
  Habitudes: { label: 'Habitudes', desc: 'Coche tes habitudes depuis l’écran d’accueil.', sizes: '4×1 → 4×2', w: 320, h: 150 },
  Planning: { label: 'Planning', desc: 'Les prochaines étapes de ta journée.', sizes: '3×3 → 4×4', w: 320, h: 260 },
  Madrid: { label: 'Madrid', desc: 'Ta photo du moment et ton message.', sizes: '2×2 → 4×4', w: 320, h: 320 },
};
