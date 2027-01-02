/* Briques communes : textes, pression, boutons, pastilles, lignes. */
import React, { useEffect, useState } from 'react';
import { GestureResponderEvent, Pressable, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextProps, TextStyle, View, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing, cancelAnimation } from 'react-native-reanimated';
import { C, F, R, S, SHADOW, SIZE } from '../theme';
import { MS, ease, reduced } from '../motion';
import { haptic } from '../lib/haptics';
import { Icon } from './Icon';

/* ───────── Textes ───────── */
const V: Record<string, TextStyle> = {
  title: { fontFamily: F.title, fontSize: 29, lineHeight: 36, color: C.ink, letterSpacing: -0.5 },
  sub: { fontFamily: F.text, fontSize: 17, lineHeight: 23, color: C.second },
  head: { fontFamily: F.title, fontSize: 17, lineHeight: 23, color: C.ink },
  day: { fontFamily: F.title, fontSize: 16, lineHeight: 22, color: C.second },
  body: { fontFamily: F.text, fontSize: 16, lineHeight: 23, color: C.ink },
  strong: { fontFamily: F.medium, fontSize: 16, lineHeight: 22, color: C.ink },
  small: { fontFamily: F.text, fontSize: 14, lineHeight: 20, color: C.second },
  caps: { fontFamily: F.title, fontSize: 11.5, lineHeight: 16, color: C.second, letterSpacing: 1.9, textTransform: 'uppercase' },
  num: { fontFamily: F.num, fontSize: 30, lineHeight: 38, color: C.ink, includeFontPadding: false },
};
export function T({ v = 'body', style, ...p }: TextProps & { v?: keyof typeof V }) { return <Text maxFontSizeMultiplier={1.25} {...p} style={[V[v], style]} />; }

/* ───────── Pression : 97 %, lumière au point de contact, retour progressif ───────── */
const OUTER = ['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical', 'position', 'top', 'left', 'right', 'bottom', 'zIndex', 'width'] as const;
export interface PressProps { onPress?: (e: GestureResponderEvent) => void; onLongPress?: () => void; disabled?: boolean; style?: StyleProp<ViewStyle>; children?: React.ReactNode; label?: string; role?: 'button' | 'checkbox' | 'radio' | 'link' | 'tab'; state?: { checked?: boolean; selected?: boolean; busy?: boolean }; glow?: string | null; scale?: number; hitSlop?: number; hint?: string }
export function Press({ onPress, onLongPress, disabled, style, children, label, role = 'button', state, glow = 'rgba(22, 106, 220, 0.10)', scale = 0.97, hitSlop = 0, hint }: PressProps) {
  const down = useSharedValue(0), wave = useSharedValue(1), x = useSharedValue(0), y = useSharedValue(0), w = useSharedValue(0);
  const flat = StyleSheet.flatten(style) ?? {}, outer: Record<string, unknown> = {}, inner: Record<string, unknown> = { ...flat };
  for (const k of OUTER) if (k in inner) { outer[k] = inner[k]; delete inner[k]; }
  const a = useAnimatedStyle(() => ({ transform: [{ scale: 1 - (1 - scale) * down.value }] }));
  const g = useAnimatedStyle(() => ({ opacity: (1 - wave.value) * 0.95, transform: [{ translateX: x.value - w.value }, { translateY: y.value - w.value }, { scale: 0.15 + 0.85 * wave.value }], width: w.value * 2, height: w.value * 2, borderRadius: w.value }));
  return (
    <Animated.View style={[outer as ViewStyle, a]}>
      <Pressable onPress={onPress} onLongPress={onLongPress} disabled={disabled} hitSlop={hitSlop} delayLongPress={380}
        accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled, ...state }}
        onLayout={(e) => { w.value = Math.max(e.nativeEvent.layout.width, e.nativeEvent.layout.height); }}
        onPressIn={(e) => { down.value = ease(1, MS.press); if (glow && !reduced.value) { x.value = e.nativeEvent.locationX ?? 0; y.value = e.nativeEvent.locationY ?? 0; wave.value = 0; wave.value = withTiming(1, { duration: MS.wave, easing: Easing.out(Easing.quad) }); } }}
        onPressOut={() => { down.value = ease(0, MS.release); }}
        style={[inner as ViewStyle, glow ? { overflow: 'hidden' } : null]}>
        {glow ? <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, backgroundColor: glow }, g]} /> : null}
        {children}
      </Pressable>
    </Animated.View>
  );
}

/* ───────── Boutons ───────── */
export type BtnState = 'idle' | 'loading' | 'success' | 'error';
export function Button({ label, onPress, icon, kind = 'dark', state = 'idle', disabled, style, height = SIZE.button, hint }: { label: string; onPress?: () => void; icon?: string; kind?: 'dark' | 'soft' | 'plain' | 'danger'; state?: BtnState; disabled?: boolean; style?: StyleProp<ViewStyle>; height?: number; hint?: string }) {
  const dark = kind === 'dark' || state === 'success', fg = dark ? C.white : kind === 'plain' ? C.second : C.deep;
  const bg = state === 'success' ? C.blue : state === 'error' ? C.second : kind === 'dark' ? C.night : kind === 'plain' ? 'transparent' : C.ice;
  return (
    <Press onPress={state === 'loading' || state === 'success' ? undefined : onPress} disabled={disabled} label={state === 'error' ? `Réessayer. ${label}` : label} hint={hint} state={{ busy: state === 'loading' }}
      glow={dark ? 'rgba(120, 180, 255, 0.34)' : undefined}
      style={[{ height, borderRadius: R.pill, backgroundColor: bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: height < 50 ? 6 : 10, paddingHorizontal: height < 50 ? 8 : 20, opacity: disabled ? 0.38 : 1, boxShadow: dark && !disabled ? SHADOW.button : undefined }, style]}>
      {state === 'loading' ? <Spinner color={fg} /> : state === 'success' ? <Icon name="check" size={24} color={fg} stroke={2.2} /> : (
        <>
          {(icon || state === 'error') && <Icon name={state === 'error' ? 'alert' : icon!} size={20} color={state === 'error' ? C.white : fg} stroke={1.9} />}
          <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: F.title, fontSize: height < 50 ? 15 : 17, color: state === 'error' ? C.white : fg }} numberOfLines={1}>{state === 'error' ? 'Réessayer' : label}</Text>
        </>
      )}
    </Press>
  );
}
export function Spinner({ color = C.blue, size = 22 }: { color?: string; size?: number }) {
  const t = useSharedValue(0);
  useEffect(() => { t.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.linear }), -1); return () => cancelAnimation(t); }, [t]);
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${t.value * 360}deg` }] }));
  return <Animated.View style={[{ width: size, height: size }, a]}>{Array.from({ length: 10 }, (_, i) => { const k = (i / 10) * Math.PI * 2, r = size / 2 - 2; return <View key={i} style={{ position: 'absolute', width: 3, height: 3, borderRadius: 2, backgroundColor: color, opacity: 0.15 + (i / 10) * 0.85, left: size / 2 - 1.5 + Math.sin(k) * r, top: size / 2 - 1.5 - Math.cos(k) * r }} />; })}</Animated.View>;
}
export function IconButton({ name, onPress, label, size = 44, color = C.ink, bg = C.ice, icon = 21 }: { name: string; onPress?: () => void; label: string; size?: number; color?: string; bg?: string; icon?: number }) {
  return <Press onPress={onPress} label={label} scale={0.94} hitSlop={Math.max(0, (48 - size) / 2)} style={{ width: size, height: size, borderRadius: size, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={name} size={icon} color={color} stroke={1.7} /></Press>;
}
/** Deux flèches dans une même capsule : navigation dans le temps, distincte du bouton Retour. */
export function Arrows({ back, next, onBack, onNext }: { back: string; next: string; onBack: () => void; onNext?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', height: 44, borderRadius: 44, backgroundColor: C.ice, alignItems: 'center' }}>
      <Press onPress={() => { haptic.tick(); onBack(); }} label={back} scale={0.92} style={{ width: 47, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}><Icon name="back" size={18} stroke={2} /></Press>
      <View style={{ width: 1, height: 18, backgroundColor: C.mist }} />
      <Press onPress={() => { haptic.tick(); onNext?.(); }} disabled={!onNext} label={next} scale={0.92} style={{ width: 47, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', opacity: onNext ? 1 : 0.3 }}><Icon name="chevron" size={18} stroke={2} /></Press>
    </View>
  );
}
export function Chip({ label, on, onPress, onLongPress, style, icon, small }: { label: string; on?: boolean; onPress?: () => void; onLongPress?: () => void; style?: StyleProp<ViewStyle>; icon?: string; small?: boolean }) {
  return (
    <Press onPress={() => { haptic.light(); onPress?.(); }} onLongPress={onLongPress} label={label} state={{ selected: !!on }} glow={on ? 'rgba(120,180,255,0.3)' : undefined} hitSlop={4}
      style={[{ height: small ? 38 : 44, paddingHorizontal: 16, borderRadius: R.pill, backgroundColor: on ? C.night : C.ice, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7 }, style]}>
      {icon && <Icon name={icon} size={18} color={on ? C.white : C.ink} />}
      <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ fontFamily: F.text, fontSize: small ? 14.5 : 15.5, color: on ? C.white : C.ink }}>{label}</Text>
    </Press>
  );
}
/** Choix exclusif, glissement du fond sous le doigt. */
export function Segmented<K extends string | number>({ value, options, onChange, style }: { value: K; options: { key: K; label: string }[]; onChange: (k: K) => void; style?: StyleProp<ViewStyle> }) {
  const [w, setW] = useState(0), i = Math.max(0, options.findIndex((o) => o.key === value)), cell = w ? (w - 8) / options.length : 0;
  const x = useSharedValue(i * cell);
  useEffect(() => { x.value = cell ? (x.value === 0 && i ? i * cell : ease(i * cell, MS.tab)) : 0; }, [i, cell, x]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ height: 48, borderRadius: R.pill, backgroundColor: C.ice, padding: 4, flexDirection: 'row' }, style]}>
      {cell > 0 && <Animated.View style={[{ position: 'absolute', left: 4, top: 4, bottom: 4, width: cell, borderRadius: R.pill, backgroundColor: C.white, boxShadow: '0px 1px 3px rgba(9,28,51,0.08), 0px 4px 12px rgba(17,98,191,0.10)' }, a]} />}
      {options.map((o) => <Pressable key={o.key} accessibilityRole="tab" accessibilityState={{ selected: o.key === value }} accessibilityLabel={o.label} onPress={() => { if (o.key !== value) { haptic.light(); onChange(o.key); } }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Text numberOfLines={1} style={{ fontFamily: o.key === value ? F.title : F.text, fontSize: 14.5, color: o.key === value ? C.deep : C.second }}>{o.label}</Text></Pressable>)}
    </View>
  );
}
export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const x = useSharedValue(value ? 1 : 0);
  useEffect(() => { x.value = ease(value ? 1 : 0, MS.release); }, [value, x]);
  const k = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * 20 }] })), on = useAnimatedStyle(() => ({ opacity: x.value }));
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label} hitSlop={10} onPress={() => { haptic.light(); onChange(!value); }} style={{ width: 50, height: 30, borderRadius: 30, backgroundColor: C.mist, overflow: 'hidden', justifyContent: 'center' }}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.blue }, on]} />
      <Animated.View style={[{ width: 24, height: 24, borderRadius: 24, marginLeft: 3, backgroundColor: C.white, boxShadow: '0px 1px 4px rgba(9,28,51,0.25)' }, k]} />
    </Pressable>
  );
}
/** Case ronde qui se remplit. */
export function Check({ on, size = 24 }: { on: boolean; size?: number }) {
  const t = useSharedValue(on ? 1 : 0);
  useEffect(() => { t.value = ease(on ? 1 : 0, MS.step); }, [on, t]);
  const a = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ scale: 0.4 + 0.6 * t.value }] }));
  return <View style={{ width: size, height: size, borderRadius: size, borderWidth: 1.5, borderColor: on ? C.blue : C.steel, alignItems: 'center', justifyContent: 'center' }}><Animated.View style={[{ width: size, height: size, borderRadius: size, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center' }, a]}><Icon name="check" size={size * 0.66} color={C.white} stroke={2.4} /></Animated.View></View>;
}

/* ───────── Mise en page ───────── */
export const Line = ({ style }: { style?: StyleProp<ViewStyle> }) => <View style={[{ height: 1, backgroundColor: C.line }, style]} />;
export const Row = ({ style, children }: { style?: StyleProp<ViewStyle>; children: React.ReactNode }) => <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>;
export function Section({ title, right, children, style }: { title?: string; right?: React.ReactNode; children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ marginTop: S.xl + 4 }, style]}>{title && <Row style={{ justifyContent: 'space-between', marginBottom: 6, minHeight: 28 }}><T v="day" accessibilityRole="header">{title}</T>{right}</Row>}{children}</View>;
}
/** Ligne de liste : séparateur fin, chevron si elle mène quelque part. */
export function Item({ title, sub, value, icon, right, onPress, last, tall, label }: { title: string; sub?: string; value?: string; icon?: string; right?: React.ReactNode; onPress?: () => void; last?: boolean; tall?: boolean; label?: string }) {
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: tall ? 66 : 56, paddingVertical: 8, gap: 14, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }}>
      {icon && <View style={{ width: 34, alignItems: 'center' }}><Icon name={icon} size={30} /></View>}
      <View style={{ flex: 1 }}><T style={{ fontSize: 16.5 }}>{title}</T>{sub ? <T v="small" style={{ marginTop: 1 }}>{sub}</T> : null}</View>
      {value ? <T v="small" style={{ fontSize: 15.5, maxWidth: 170, textAlign: 'right' }}>{value}</T> : null}
      {right}
      {onPress && !right ? <Icon name="chevron" size={18} color={C.second} /> : null}
    </View>
  );
  return onPress ? <Press onPress={onPress} label={label ?? [title, value, sub].filter(Boolean).join(', ')} scale={0.985}>{body}</Press> : body;
}
export function Field({ style, ...p }: TextInputProps) {
  const [f, setF] = useState(false);
  return <TextInput placeholderTextColor={C.steel} selectionColor={C.blue} {...p} onFocus={(e) => { setF(true); p.onFocus?.(e); }} onBlur={(e) => { setF(false); p.onBlur?.(e); }} style={[{ minHeight: 52, borderRadius: R.md, backgroundColor: C.bg2, borderWidth: 1.2, borderColor: f ? C.steel : C.line, paddingHorizontal: 16, fontFamily: F.text, fontSize: 16.5, color: C.ink }, style]} />;
}
export function Empty({ title, text }: { title: string; text?: string }) { return <View style={{ paddingVertical: 22 }}><T v="strong">{title}</T>{text ? <T v="small" style={{ marginTop: 4 }}>{text}</T> : null}</View>; }
