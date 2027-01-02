/* RELIEF : la routine visage en courbes de niveau. Chaque geste fait allume une tranche du massif ; quand tout est fait, la lumière monte jusqu’au sommet. */
import React, { useEffect, useMemo } from 'react';
import { BlurMask, Canvas, Circle, Group, Path, Skia, SkPath } from '@shopify/react-native-skia';
import { Easing, SharedValue, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { RELIEF, RELIEF_BOX, RELIEF_TOP } from '../art/relief';
import { ease, reduced } from '../motion';
import { useTone } from '../theme';

const PATHS = () => RELIEF.map((d) => Skia.Path.MakeFromSVGString(d)).filter((p): p is SkPath => !!p);
export function Relief({ width, done, total }: { width: number; done: number; total: number }) {
  const tone = useTone(), paths = useMemo(PATHS, []), n = paths.length, k = width / RELIEF_BOX[0], height = RELIEF_BOX[1] * k;
  const t = useSharedValue(0), sweep = useSharedValue(1), full = total > 0 && done >= total;
  useEffect(() => { t.value = ease(total ? done / total : 0, 700); if (full && !reduced.value) { sweep.value = 0; sweep.value = withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) }); } }, [done, total, full, t, sweep]);
  const peak = useDerivedValue(() => Math.max(0, t.value * 4 - 3)), glow = useDerivedValue(() => 10 + 12 * peak.value);
  return (
    <Canvas style={{ width, height }} pointerEvents="none">
      <Group transform={[{ scale: k }]}>
        {paths.map((p, i) => <Level key={i} path={p} at={i / n} t={t} sweep={sweep} lit={tone.accent} />)}
        <Circle cx={RELIEF_TOP[0]} cy={RELIEF_TOP[1]} r={glow} opacity={peak} color="rgba(255, 222, 190, 0.95)"><BlurMask blur={9} style="normal" /></Circle>
        <Circle cx={RELIEF_TOP[0]} cy={RELIEF_TOP[1]} r={2.6} color="#FFFFFF" opacity={0.95} />
      </Group>
    </Canvas>
  );
}
function Level({ path, at, t, sweep, lit }: { path: SkPath; at: number; t: SharedValue<number>; sweep: SharedValue<number>; lit: string }) {
  const on = useDerivedValue(() => Math.min(1, Math.max(0, (t.value - at) * 9))), wave = useDerivedValue(() => { const d = (sweep.value * 1.3 - 0.1 - at) / 0.11; return sweep.value >= 1 ? 0 : Math.exp(-d * d); });
  const w = useDerivedValue(() => 1 + 0.5 * on.value + 1.1 * wave.value), halo = useDerivedValue(() => wave.value * 0.9), base = useDerivedValue(() => 0.72 * (1 - on.value));
  return <>
    <Path path={path} style="stroke" strokeWidth={0.9} color="#FFFFFF" opacity={base} />
    <Path path={path} style="stroke" strokeWidth={w} color={lit} opacity={on} />
    <Path path={path} style="stroke" strokeWidth={3.4} color="#FFE3C8" opacity={halo}><BlurMask blur={2} style="normal" /></Path>
  </>;
}
