/* VISAGE : deux arcs complémentaires, matin à droite, soir à gauche. Un segment par geste, rempli point après point. */
import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, Picture, Skia, createPicture } from '@shopify/react-native-skia';
import { SharedValue, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { MS, ease } from '../motion';
import { Icon } from '../ui/Icon';
import { T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { C } from '../theme';

const ROWS = 4;
function Segment({ c, r, gap, from, to, on, n }: { c: number; r: number; gap: number; from: number; to: number; on: boolean; n: number }) {
  const t = useSharedValue(on ? 1 : 0);
  useEffect(() => { t.value = ease(on ? 1 : 0, MS.step + 160); }, [on, t]);
  const pic = useDerivedValue(() => createPicture((canvas) => {
    'worklet';
    const p = Skia.Paint(); p.setAntiAlias(true);
    const pale = Skia.Color('#B9D5F2'), dark = Skia.Color('#1162BF'), mid = Skia.Color('#5B9DEB');
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) : 0.5, a = from + (to - from) * u, k = Math.min(1, Math.max(0, t.value * (1 + 6 / n) * n / 6 - i / 6)), s = Math.sin(a), co = Math.cos(a), pop = Math.sin(k * Math.PI) * 0.35;
      for (let j = 0; j < ROWS; j++) {
        const q = j / (ROWS - 1), rr = r + j * gap * (1 + pop * 0.5);
        p.setColor(k > 0.5 ? (j < 2 ? dark : mid) : pale); p.setAlphaf((1 - q * 0.62) * (k > 0.5 ? 1 : 0.8));
        canvas.drawCircle(c + s * rr, c - co * rr, gap * (0.37 - q * 0.17) * (1 + k * 0.25 + pop), p);
      }
    }
  }, { x: 0, y: 0, width: c * 2, height: c * 2 }), [c, r, gap, from, to, n]);
  return <Picture picture={pic} />;
}
export interface FaceSlot { done: boolean[] }
export function FaceOrbit({ size, am, pm, compact, focus }: { size: number; am: boolean[]; pm: boolean[]; compact?: boolean; focus: 'am' | 'pm' }) {
  const c = size / 2, gap = size * (compact ? 0.021 : 0.0165), r = c - gap * (ROWS + 0.4), per = ((compact ? 3.1 : 2.15) * Math.PI) / 180;
  const arcs = useMemo(() => ([['am', am], ['pm', pm]] as const).flatMap(([slot, list]) => {
    const n = Math.max(1, list.length), start = slot === 'am' ? 0.11 : Math.PI + 0.11, len = Math.PI - 0.22, pad = n > 1 ? 0.075 : 0, each = (len - pad * (n - 1)) / n;
    return Array.from({ length: n }, (_, i) => ({ key: `${slot}${i}`, from: start + i * (each + pad), to: start + i * (each + pad) + each, on: !!list[i] }));
  }), [am, pm]);
  const list = focus === 'am' ? am : pm, done = list.filter(Boolean).length, full = list.length > 0 && done === list.length;
  const both = am.length + pm.length > 0 && am.every(Boolean) && pm.every(Boolean);
  return (
    <View style={{ width: size, height: size }}>
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">{arcs.map((x) => <Segment key={`${x.key}-${am.length}-${pm.length}`} c={c} r={r} gap={gap} from={x.from} to={x.to} on={x.on} n={Math.max(2, Math.round((x.to - x.from) / per))} />)}</Canvas>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        {compact ? <Icon name={both || full ? 'check' : focus === 'am' ? 'sun' : 'moon'} size={size * 0.3} color={C.blue} stroke={1.5} />
          : <><Icon name={focus === 'am' ? 'sun' : 'moon'} size={26} color={C.blue} stroke={1.6} /><T v="caps" style={{ marginTop: 8 }}>{focus === 'am' ? 'Matin' : 'Soir'}</T>{full ? <View style={{ height: size * 0.25, justifyContent: 'center' }}><Icon name="check" size={size * 0.2} color={C.blue} stroke={1.9} /></View> : <Roll text={`${done}/${list.length}`} size={size * 0.21} />}</>}
      </View>
    </View>
  );
}
export type { SharedValue };
