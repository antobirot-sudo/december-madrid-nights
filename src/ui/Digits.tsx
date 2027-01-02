/* Chiffres qui défilent verticalement, colonne par colonne. Une colonne qui ne change pas ne bouge pas. */
import React, { useEffect } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { SharedValue, useAnimatedReaction, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { C, F } from '../theme';
import { MS, ease } from '../motion';
import { clockDigit, mod, rollTo } from '../lib/dial';

const STRIPS: Record<number, string[]> = {
  10: ['9', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  6: ['5', '0', '1', '2', '3', '4', '5', '0'],
};
const TALL = 1.14; // hauteur d’une case, en em
const WIDE = 0.575;

function Column({ pos, base, size, color, font, bg }: { pos: SharedValue<number>; base: 6 | 10; size: number; color: string; font: string; bg: string }) {
  const h = Math.round(size * TALL);
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: -(mod(pos.value, base) + 1) * h }] }), [h, base]);
  return (
    <View style={{ width: Math.round(size * WIDE), height: h, overflow: 'hidden' }}>
      <Animated.View style={st}>
        {STRIPS[base].map((d, i) => (
          <Text key={i} allowFontScaling={false} style={{ height: h, lineHeight: h, fontSize: size, fontFamily: font, color, textAlign: 'center', includeFontPadding: false }}>{d}</Text>
        ))}
      </Animated.View>
      <LinearGradient pointerEvents="none" colors={[bg, `${bg}00`]} style={[s.fade, { top: 0, height: h * 0.13 }]} />
      <LinearGradient pointerEvents="none" colors={[`${bg}00`, bg]} style={[s.fade, { bottom: 0, height: h * 0.13 }]} />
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

function ClockColumn({ value, col, ...p }: { value: SharedValue<number>; col: 0 | 1 | 2 | 3; size: number; color: string; font: string; bg: string }) {
  const base = col === 2 ? 6 : 10;
  const pos = useRoll(() => { 'worklet'; return clockDigit(value.value, col); }, base, [col]);
  return <Column pos={pos} base={base} {...p} />;
}

/** HH:MM piloté directement par le geste, sans passer par React. */
export function Clock({ value, size, color = C.ink, font = F.numReg, bg = C.bg, gap = 0 }: { value: SharedValue<number>; size: number; color?: string; font?: string; bg?: string; gap?: number }) {
  const p = { size, color, font, bg }, dot = Math.max(4, size * 0.085);
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ flexDirection: 'row', alignItems: 'center' }}>
      <ClockColumn value={value} col={0} {...p} /><View style={{ width: size * gap }} /><ClockColumn value={value} col={1} {...p} />
      <View style={{ width: size * 0.3, alignItems: 'center', gap: size * 0.25 }}>
        <View style={{ width: dot, height: dot, borderRadius: dot, backgroundColor: C.blue }} />
        <View style={{ width: dot, height: dot, borderRadius: dot, backgroundColor: C.blue }} />
      </View>
      <ClockColumn value={value} col={2} {...p} /><View style={{ width: size * gap }} /><ClockColumn value={value} col={3} {...p} />
    </View>
  );
}

function TextColumn({ d, ...p }: { d: number; size: number; color: string; font: string; bg: string }) {
  const target = useSharedValue(d);
  useEffect(() => { target.value = d; }, [d, target]);
  const pos = useRoll(() => { 'worklet'; return target.value; }, 10, []);
  return <Column pos={pos} base={10} {...p} />;
}

/** Valeur composée (« 1,50 L », « 8 h 30 ») : seuls les chiffres défilent. Les clés partent de la droite pour que les unités restent en place. */
export function Roll({ text, size, color = C.ink, font = F.num, bg = C.bg, unit = 0.94, style }: { text: string; size: number; color?: string; font?: string; bg?: string; unit?: number; style?: StyleProp<ViewStyle> }) {
  const h = Math.round(size * TALL), chars = [...text];
  return (
    <View accessible accessibilityLabel={text} style={[{ flexDirection: 'row', alignItems: 'center', height: h, marginLeft: chars[0] === '1' ? -size * 0.07 : 0 }, style]}>
      {chars.map((ch, i) => {
        const key = chars.length - i;
        if (/\d/.test(ch)) return <TextColumn key={`d${key}`} d={Number(ch)} size={size} color={color} font={font} bg={bg} />;
        if (ch === ' ') return <View key={`s${key}`} style={{ width: size * 0.15 }} />;
        const small = /[a-zA-Z/%]/.test(ch);
        return <Text key={`t${key}`} allowFontScaling={false} style={{ height: h, lineHeight: h, fontSize: small ? size * unit : size, fontFamily: font, color, includeFontPadding: false, transform: small ? [{ translateY: size * (1 - unit) * 0.34 }] : undefined }}>{ch}</Text>;
      })}
    </View>
  );
}
const s = StyleSheet.create({ fade: { position: 'absolute', left: 0, right: 0 } });
