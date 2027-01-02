/* Chiffres qui défilent verticalement, colonne par colonne. Une colonne qui ne change pas ne bouge pas. */
import React, { useEffect } from 'react';
import { StyleProp, Text, View, ViewStyle } from 'react-native';
import Animated, { SharedValue, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { C, F } from '../theme';
import { MS, ease } from '../motion';
import { clockDigit, mod, rollTo } from '../lib/dial';

const STRIPS: Record<number, string[]> = {
  10: ['9', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  6: ['5', '0', '1', '2', '3', '4', '5', '0'],
};
const TALL = 1.14; // hauteur d’une case, en em
const WIDE = 0.64;

function Column({ pos, base, size, color, font }: { pos: SharedValue<number>; base: 6 | 10; size: number; color: string; font: string }) {
  const h = Math.round(size * TALL);
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: -(mod(pos.value, base) + 1) * h }] }), [h, base]);
  return (
    <View style={{ width: Math.round(size * WIDE), height: h, overflow: 'hidden' }}>
      <Animated.View style={st}>
        {STRIPS[base].map((d, i) => (
          <Text key={i} allowFontScaling={false} style={{ height: h, lineHeight: h, fontSize: size, fontFamily: font, color, textAlign: 'center', includeFontPadding: false }}>{d}</Text>
        ))}
      </Animated.View>
    </View>
  );
}

function useRoll(read: () => number, base: number, deps: unknown[]) {
  const pos = useSharedValue(0), first = useSharedValue(1);
  useAnimatedReaction(read, (d, prev) => {
    if (d === prev) return;
    if (first.value) { first.value = 0; pos.value = d; return; }
    pos.value = ease(rollTo(pos.value, d, base), MS.digits);
  }, deps);
  return pos;
}

function ClockColumn({ value, col, ...p }: { value: SharedValue<number>; col: 0 | 1 | 2 | 3; size: number; color: string; font: string }) {
  const base = col === 2 ? 6 : 10;
  const pos = useRoll(() => { 'worklet'; return clockDigit(value.value, col); }, base, [col]);
  return <Column pos={pos} base={base} {...p} />;
}

/** « 45 min », puis « 1 h 15 », piloté directement par le geste. Les heures s’effacent sous une heure, sans à-coup. */
export function Span({ value, size, color = C.ink, font = F.num }: { value: SharedValue<number>; size: number; color?: string; font?: string }) {
  const p = { size, color, font }, w = Math.round(size * WIDE), unit = size * 0.36, hours = w + unit * 0.72 + size * 0.36, box = Math.round(size * TALL);
  const h = useDerivedValue(() => (Math.round(value.value) >= 60 ? 1 : 0)), ten = useDerivedValue(() => (Math.round(value.value) >= 600 ? 1 : 0)), o = useSharedValue(h.value), d = useSharedValue(ten.value);
  useAnimatedReaction(() => h.value, (v, q) => { if (q !== null && v !== q) o.value = ease(v, MS.digits); });
  useAnimatedReaction(() => ten.value, (v, q) => { if (q !== null && v !== q) d.value = ease(v, MS.digits); });
  const hs = useAnimatedStyle(() => ({ width: (hours + d.value * w) * o.value, opacity: o.value })), ts = useAnimatedStyle(() => ({ width: w * d.value, opacity: d.value })), ms = useAnimatedStyle(() => ({ width: unit * 2.3 * (1 - o.value), opacity: 1 - o.value }));
  const Unit = ({ t }: { t: string }) => <Text allowFontScaling={false} style={{ fontFamily: F.text, fontSize: unit, lineHeight: box, color, includeFontPadding: false, marginLeft: size * 0.07, transform: [{ translateY: size * 0.215 }] }}>{t}</Text>;
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ flexDirection: 'row', height: box, alignItems: 'center' }}>
      <Animated.View style={[{ overflow: 'hidden', height: box }, hs]}><View style={{ flexDirection: 'row', width: hours + w }}><Animated.View style={[{ overflow: 'hidden' }, ts]}><ClockColumn value={value} col={0} {...p} /></Animated.View><ClockColumn value={value} col={1} {...p} /><Unit t="h" /></View></Animated.View>
      <ClockColumn value={value} col={2} {...p} /><ClockColumn value={value} col={3} {...p} /><Animated.View style={[{ overflow: 'hidden' }, ms]}><View style={{ width: unit * 2.3 }}><Unit t="min" /></View></Animated.View>
    </View>
  );
}

/** HH:MM piloté directement par le geste, sans passer par React. */
export function Clock({ value, size, color = C.ink, font = F.numReg, gap = 0 }: { value: SharedValue<number>; size: number; color?: string; font?: string; gap?: number }) {
  const p = { size, color, font }, dot = Math.max(4, size * 0.085);
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ flexDirection: 'row', alignItems: 'center' }}>
      <ClockColumn value={value} col={0} {...p} /><View style={{ width: size * gap }} /><ClockColumn value={value} col={1} {...p} />
      <View style={{ width: size * 0.3, alignItems: 'center', gap: size * 0.25 }}>
        <View style={{ width: dot, height: dot, borderRadius: dot, backgroundColor: color }} />
        <View style={{ width: dot, height: dot, borderRadius: dot, backgroundColor: color }} />
      </View>
      <ClockColumn value={value} col={2} {...p} /><View style={{ width: size * gap }} /><ClockColumn value={value} col={3} {...p} />
    </View>
  );
}

function TextColumn({ d, ...p }: { d: number; size: number; color: string; font: string }) {
  const target = useSharedValue(d);
  useEffect(() => { target.value = d; }, [d, target]);
  const pos = useRoll(() => { 'worklet'; return target.value; }, 10, []);
  return <Column pos={pos} base={10} {...p} />;
}

/** Valeur composée (« 1,50 L », « 8 h 30 ») : seuls les chiffres défilent. Les clés partent de la droite pour que les unités restent en place. */
export function Roll({ text, size, color = C.ink, font = F.num, unit = 0.52, style }: { text: string; size: number; color?: string; font?: string; unit?: number; style?: StyleProp<ViewStyle> }) {
  const h = Math.round(size * TALL), chars = [...text];
  return (
    <View accessible accessibilityLabel={text} style={[{ flexDirection: 'row', alignItems: 'center', height: h, marginLeft: chars[0] === '1' ? -size * 0.07 : 0 }, style]}>
      {chars.map((ch, i) => {
        const key = chars.length - i;
        if (/\d/.test(ch)) return <TextColumn key={`d${key}`} d={Number(ch)} size={size} color={color} font={font} />;
        if (ch === ' ') return <View key={`s${key}`} style={{ width: size * 0.15 }} />;
        const small = /[^\d,:–−+]/.test(ch);
        return <Text key={`t${key}`} allowFontScaling={false} style={{ height: h, lineHeight: h, fontSize: small ? size * unit : size, fontFamily: font, color, includeFontPadding: false, transform: small ? [{ translateY: size * (1 - unit) * 0.34 }] : undefined }}>{ch}</Text>;
      })}
    </View>
  );
}
