/* Petit drapeau planté sur le sommet : il se hisse à l’arrivée d’un record, puis reste presque immobile. */
import React, { useEffect, useMemo } from 'react';
import { Canvas, LinearGradient, Path, Skia, vec } from '@shopify/react-native-skia';
import { useDerivedValue, useSharedValue, withDelay, withTiming, Easing } from 'react-native-reanimated';
import { ease, reduced } from '../motion';

export function Flag({ x, y, fresh }: { x: number; y: number; fresh: number }) {
  const up = useSharedValue(0), wave = useSharedValue(0);
  useEffect(() => { up.value = 0; up.value = reduced.value ? 1 : withDelay(fresh ? 320 : 240, ease(1, fresh ? 760 : 520)); if (!reduced.value) { wave.value = 0; wave.value = withTiming(fresh ? 26 : 14, { duration: fresh ? 5200 : 3400, easing: Easing.out(Easing.quad) }); } }, [fresh, up, wave]);
  const pole = useMemo(() => Skia.PathBuilder.Make().moveTo(8, 46).lineTo(8, 4).build(), []), end = useDerivedValue(() => Math.min(1, up.value * 1.8));
  const cloth = useDerivedValue(() => { const k = Math.max(0, up.value * 1.8 - 0.8), top = 30 - 25 * k, b = Skia.PathBuilder.Make(), L = 22 * k, at = (u: number) => Math.sin(u * 4.2 - wave.value) * 1.5 * u; b.moveTo(8.6, top); for (let i = 1; i <= 8; i++) { const u = i / 8; b.lineTo(8.6 + L * u, top + at(u) + 0.8 * u); } for (let i = 8; i >= 0; i--) { const u = i / 8; b.lineTo(8.6 + L * u, top + 12 + at(u) - 1.2 * u); } b.close(); return b.build(); });
  return (
    <Canvas pointerEvents="none" style={{ position: 'absolute', left: x - 8, top: y - 44, width: 36, height: 48 }}>
      <Path path={pole} style="stroke" strokeWidth={1.7} strokeCap="round" color="#0D0F12" start={0} end={end} />
      <Path path={cloth}><LinearGradient start={vec(8, 0)} end={vec(31, 0)} colors={['#17191D', '#3A4756']} /></Path>
    </Canvas>
  );
}
