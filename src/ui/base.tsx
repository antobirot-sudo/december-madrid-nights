/* Briques communes : textes, pression, boutons, pastilles, lignes. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureResponderEvent, Pressable, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextProps, TextStyle, View, ViewStyle } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing, cancelAnimation } from 'react-native-reanimated';
import { C, F, GLASS, R, S, SHADOW, SIZE, useTone } from '../theme';
import { MS, SPRING, ease, reduced, spring } from '../motion';
import { haptic } from '../lib/haptics';
import { Icon } from './Icon';
import { FingerContext, Liquid } from './Liquid';

/* ───────── Textes ───────── */
const V: Record<string, TextStyle> = {
  title: { fontFamily: F.title, fontSize: 31, lineHeight: 38, color: C.ink, letterSpacing: -0.8 },
  sub: { fontFamily: F.text, fontSize: 17, lineHeight: 23, color: C.second },
  head: { fontFamily: F.title, fontSize: 17, lineHeight: 23, color: C.ink },
  day: { fontFamily: F.title, fontSize: 16, lineHeight: 22, color: C.second },
  body: { fontFamily: F.text, fontSize: 16, lineHeight: 23, color: C.ink },
  strong: { fontFamily: F.medium, fontSize: 16, lineHeight: 22, color: C.ink },
  small: { fontFamily: F.text, fontSize: 14, lineHeight: 20, color: C.second },
  caps: { fontFamily: F.medium, fontSize: 11, lineHeight: 16, color: C.second, letterSpacing: 2.1, textTransform: 'uppercase' },
  num: { fontFamily: F.num, fontSize: 30, lineHeight: 38, color: C.ink, includeFontPadding: false, letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
};
export function T({ v = 'body', style, ...p }: TextProps & { v?: keyof typeof V }) { return <Text maxFontSizeMultiplier={1.25} {...p} style={[V[v], style]} />; }

/** Dernier point touché : les pages s’ouvrent à partir de là. */
export const lastTouch = { x: 0, y: 0, at: 0 };

/* ───────── Pression : 97 %, lumière au point de contact, retour progressif ───────── */
const OUTER = ['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical', 'position', 'top', 'left', 'right', 'bottom', 'zIndex', 'width'] as const;
export interface PressProps { onPress?: (e: GestureResponderEvent) => void; onLongPress?: () => void; disabled?: boolean; style?: StyleProp<ViewStyle>; children?: React.ReactNode; label?: string; role?: 'button' | 'checkbox' | 'radio' | 'link' | 'tab'; state?: { checked?: boolean; selected?: boolean; busy?: boolean }; glow?: string | null; scale?: number; hitSlop?: number; hint?: string }
/** Rectangle du dernier élément touché : une fiche en sort, puis y retourne. */
export const lastRect = { x: 0, y: 0, w: 0, h: 0, at: 0 };
export function Press({ onPress, onLongPress, disabled, style, children, label, role = 'button', state, glow = 'rgba(112, 168, 223, 0.18)', scale = 0.97, hitSlop = 0, hint }: PressProps) {
  const down = useSharedValue(0), wave = useSharedValue(1), x = useSharedValue(0), y = useSharedValue(0), w = useSharedValue(0), on = useSharedValue(0), box = useRef<React.ComponentRef<typeof View>>(null), at = useRef({ x: 0, y: 0 }).current;
  const finger = useMemo(() => ({ x, y, on }), [x, y, on]);
  const flat = StyleSheet.flatten(style) ?? {}, outer: Record<string, unknown> = {}, inner: Record<string, unknown> = { ...flat };
  for (const k of OUTER) if (k in inner) { outer[k] = inner[k]; delete inner[k]; }
  const a = useAnimatedStyle(() => ({ transform: [{ scale: 1 - (1 - scale) * down.value }] }));
  const g = useAnimatedStyle(() => ({ opacity: (1 - wave.value) * 0.95, transform: [{ translateX: x.value - w.value }, { translateY: y.value - w.value }, { scale: 0.15 + 0.85 * wave.value }], width: w.value * 2, height: w.value * 2, borderRadius: w.value }));
  return (
    <Animated.View style={[outer as ViewStyle, a]}>
      <Pressable ref={box} onPress={onPress} onLongPress={onLongPress} disabled={disabled} hitSlop={hitSlop} delayLongPress={380}
        accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled, ...state }}
        onLayout={(e) => { w.value = Math.max(e.nativeEvent.layout.width, e.nativeEvent.layout.height); }}
        onPressIn={(e) => {
          lastTouch.x = e.nativeEvent.pageX ?? 0; lastTouch.y = e.nativeEvent.pageY ?? 0; lastTouch.at = Date.now();
          const px = lastTouch.x, py = lastTouch.y;
          // la position est calculée depuis l’élément entier : `locationX` partirait du texte touché
          box.current?.measureInWindow((rx, ry, rw, rh) => { if (!rw) return; at.x = rx; at.y = ry; x.value = px - rx; y.value = py - ry; Object.assign(lastRect, { x: rx, y: ry, w: rw, h: rh, at: Date.now() }); });
          down.value = ease(1, MS.press); on.value = spring(reduced.value ? 0 : 1, SPRING.jelly);
          if (glow && !reduced.value) { wave.value = 0; wave.value = withTiming(1, { duration: MS.wave, easing: Easing.out(Easing.quad) }); }
        }}
        onTouchMove={(e) => { x.value = e.nativeEvent.pageX - at.x; y.value = e.nativeEvent.pageY - at.y; }}
        onPressOut={() => { down.value = spring(0, SPRING.jelly); on.value = spring(0, SPRING.jelly); }}
        style={[inner as ViewStyle, glow ? { overflow: 'hidden' } : null]}>
        {glow ? <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, backgroundColor: glow }, g]} /> : null}
        <FingerContext.Provider value={finger}>{children}</FingerContext.Provider>
      </Pressable>
    </Animated.View>
  );
}

/* ───────── Boutons ───────── */
export type BtnState = 'idle' | 'loading' | 'success' | 'error';
/** Bouton principal en verre fumé, secondaires en verre clair. À l’enregistrement il se contracte, le texte s’efface et une coche se dessine. */
export function Button({ label, onPress, icon, kind = 'dark', state = 'idle', disabled, style, height = SIZE.button, hint }: { label: string; onPress?: () => void; icon?: string; kind?: 'dark' | 'soft' | 'plain' | 'danger'; state?: BtnState; disabled?: boolean; style?: StyleProp<ViewStyle>; height?: number; hint?: string }) {
  const tone = useTone(), off = !!disabled && state === 'idle', dark = (kind === 'dark' && !off) || state === 'success', fg = off ? tone.second : dark ? C.white : kind === 'plain' ? tone.second : C.ink, small = height < 50, busy = state === 'loading' || state === 'success';
  const [w, setW] = useState(0), tight = useSharedValue(0), draw = useSharedValue(0);
  useEffect(() => { tight.value = ease(busy ? 1 : 0, MS.tab); draw.value = state === 'success' ? ease(1, 320) : 0; }, [busy, state, tight, draw]);
  const shape = useAnimatedStyle(() => ({ left: (tight.value * (w - height)) / 2, right: (tight.value * (w - height)) / 2 }), [w, height]);
  const text = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, tight.value * 2.2), transform: [{ scale: 1 - 0.1 * tight.value }] }));
  const mark = useAnimatedStyle(() => ({ opacity: tight.value }));
  return (
    <Press onPress={busy ? undefined : onPress} disabled={disabled} label={state === 'error' ? `Réessayer. ${label}` : label} hint={hint} state={{ busy: state === 'loading' }} glow={null} scale={0.97}
      style={[{ height, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.72 : 1 }, style]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {kind !== 'plain' || busy ? <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, borderRadius: R.pill, overflow: 'visible', boxShadow: disabled ? undefined : dark ? SHADOW.button : SHADOW.glass }, shape]}>
          <Liquid radius={height / 2} dark={dark} bend={Math.min(28, height * 0.46)} milk={dark ? undefined : off ? 0.14 : 0.22} />
        </Animated.View> : null}
      </View>
      <Animated.View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: small ? 6 : 10, paddingHorizontal: small ? 10 : 20 }, text]}>
        {(icon || state === 'error') && <Icon name={state === 'error' ? 'alert' : icon!} size={small ? 18 : 20} color={fg} stroke={1.8} />}
        <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: F.medium, fontSize: small ? 15 : 17, letterSpacing: -0.2, color: fg }} numberOfLines={1}>{state === 'error' ? 'Réessayer' : label}</Text>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }, mark]}>{state === 'loading' ? <Spinner color={fg} /> : <DrawnCheck t={draw} size={26} color={fg} />}</Animated.View>
    </Press>
  );
}
/** Coche qui se trace : deux segments découverts l’un après l’autre. */
export function DrawnCheck({ t, size, color }: { t: SharedValue<number>; size: number; color: string }) {
  const a = useAnimatedStyle(() => ({ width: size * Math.min(1, t.value) }));
  return <Animated.View style={[{ height: size, overflow: 'hidden' }, a]}><Icon name="check" size={size} color={color} stroke={2} /></Animated.View>;
}
export function Spinner({ color = C.blue, size = 22 }: { color?: string; size?: number }) {
  const t = useSharedValue(0);
  useEffect(() => { t.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.linear }), -1); return () => cancelAnimation(t); }, [t]);
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${t.value * 360}deg` }] }));
  return <Animated.View style={[{ width: size, height: size }, a]}>{Array.from({ length: 10 }, (_, i) => { const k = (i / 10) * Math.PI * 2, r = size / 2 - 2; return <View key={i} style={{ position: 'absolute', width: 3, height: 3, borderRadius: 2, backgroundColor: color, opacity: 0.15 + (i / 10) * 0.85, left: size / 2 - 1.5 + Math.sin(k) * r, top: size / 2 - 1.5 - Math.cos(k) * r }} />; })}</Animated.View>;
}
export function IconButton({ name, onPress, label, size = 44, color = C.ink, bg = GLASS.fill, icon = 21 }: { name: string; onPress?: () => void; label: string; size?: number; color?: string; bg?: string; icon?: number }) {
  const bare = bg === 'transparent', dark = bg === C.night, liquid = bg === GLASS.fill || bg === C.white;
  return <Press onPress={onPress} label={label} scale={0.95} hitSlop={Math.max(0, (48 - size) / 2)} style={{ width: size, height: size, borderRadius: size, backgroundColor: liquid || dark ? undefined : bg, boxShadow: bare ? undefined : dark ? SHADOW.button : SHADOW.glass, alignItems: 'center', justifyContent: 'center' }} glow={null}>{(liquid || dark) && <Liquid radius={size / 2} dark={dark} blur={0.6} bend={size * 0.46} zoom={1.1} milk={dark ? undefined : 0.12} shine={1.1} swell={6} />}<Icon name={name} size={icon} color={dark ? C.white : color} stroke={1.6} /></Press>;
}
/** Surface en verre posée sur le paysage. */
export function Glass({ children, style, strong }: { children?: React.ReactNode; style?: StyleProp<ViewStyle>; strong?: boolean }) {
  return <View style={[{ borderRadius: R.lg, boxShadow: SHADOW.glass }, style]}><Liquid radius={(StyleSheet.flatten(style)?.borderRadius as number) ?? R.lg} blur={strong ? 5 : 2.2} bend={30} milk={strong ? 0.42 : 0.22} swell={5} />{children}</View>;
}
/** Deux flèches dans une même capsule : navigation dans le temps, distincte du bouton Retour. */
export function Arrows({ back, next, onBack, onNext }: { back: string; next: string; onBack: () => void; onNext?: () => void }) {
  return (
    <Glass style={{ flexDirection: 'row', height: 46, borderRadius: 46, alignItems: 'center' }}>
      <Press onPress={() => { haptic.tick(); onBack(); }} label={back} scale={0.92} style={{ width: 47, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}><Icon name="back" size={18} stroke={2} /></Press>
      <View style={{ width: 1, height: 18, backgroundColor: 'rgba(49,95,137,0.16)' }} />
      <Press onPress={() => { haptic.tick(); onNext?.(); }} disabled={!onNext} label={next} scale={0.92} style={{ width: 47, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', opacity: onNext ? 1 : 0.3 }}><Icon name="chevron" size={18} stroke={2} /></Press>
    </Glass>
  );
}
export function Chip({ label, on, onPress, onLongPress, style, icon, small }: { label: string; on?: boolean; onPress?: () => void; onLongPress?: () => void; style?: StyleProp<ViewStyle>; icon?: string; small?: boolean }) {
  return (
    <Press onPress={() => { haptic.light(); onPress?.(); }} onLongPress={onLongPress} label={label} state={{ selected: !!on }} glow={null} hitSlop={4}
      style={[{ height: small ? 38 : 44, paddingHorizontal: 16, borderRadius: R.pill, boxShadow: on ? SHADOW.button : SHADOW.glass, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7 }, style]}>
      <Liquid radius={small ? 19 : 22} dark={on} bend={small ? 16 : 20} milk={on ? undefined : 0.22} swell={6} />
      {icon && <Icon name={icon} size={18} color={on ? C.white : C.ink} />}
      <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ fontFamily: F.text, fontSize: small ? 14.5 : 15.5, color: on ? C.white : C.ink }}>{label}</Text>
    </Press>
  );
}
/** Choix exclusif, glissement du fond sous le doigt. */
export function Segmented<K extends string | number>({ value, options, onChange, style }: { value: K; options: { key: K; label: string }[]; onChange: (k: K) => void; style?: StyleProp<ViewStyle> }) {
  const tone = useTone(), [w, setW] = useState(0), i = Math.max(0, options.findIndex((o) => o.key === value)), cell = w ? (w - 8) / options.length : 0;
  const x = useSharedValue(i * cell);
  useEffect(() => { x.value = cell ? (x.value === 0 && i ? i * cell : ease(i * cell, MS.tab)) : 0; }, [i, cell, x]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ height: 48, borderRadius: R.pill, boxShadow: SHADOW.glass, padding: 3, flexDirection: 'row' }, style]}>
      <Liquid radius={24} blur={1.2} bend={22} milk={0.16} />
      {cell > 0 && <Animated.View style={[{ position: 'absolute', left: 3, top: 3, bottom: 3, width: cell, borderRadius: R.pill, boxShadow: '0px 1px 2px rgba(23,42,64,0.10), 0px 4px 12px rgba(23,42,64,0.16)' }, a]}><Liquid radius={21} blur={0.8} bend={18} zoom={1.1} milk={0.52} shine={1.2} /></Animated.View>}
      {options.map((o) => <Pressable key={o.key} accessibilityRole="tab" accessibilityState={{ selected: o.key === value }} accessibilityLabel={o.label} onPress={() => { if (o.key !== value) { haptic.light(); onChange(o.key); } }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Text numberOfLines={1} style={{ fontFamily: o.key === value ? F.medium : F.text, fontSize: 14.5, color: o.key === value ? C.ink : tone.second }}>{o.label}</Text></Pressable>)}
    </View>
  );
}
export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const tone = useTone(), x = useSharedValue(value ? 1 : 0);
  useEffect(() => { x.value = ease(value ? 1 : 0, MS.release); }, [value, x]);
  const k = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * 20 }] })), on = useAnimatedStyle(() => ({ opacity: x.value }));
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label} hitSlop={10} onPress={() => { haptic.light(); onChange(!value); }} style={{ width: 50, height: 30, borderRadius: 30, backgroundColor: C.mist, overflow: 'hidden', justifyContent: 'center' }}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: tone.key === 'aube' ? tone.accent : C.alpine }, on]} />
      <Animated.View style={[{ width: 24, height: 24, borderRadius: 24, marginLeft: 3, backgroundColor: C.white, boxShadow: '0px 1px 4px rgba(9,28,51,0.25)' }, k]} />
    </Pressable>
  );
}
/** Case ronde qui se remplit. */
export function Check({ on, size = 24 }: { on: boolean; size?: number }) {
  const tone = useTone(), t = useSharedValue(on ? 1 : 0);
  useEffect(() => { t.value = ease(on ? 1 : 0, MS.step); }, [on, t]);
  const a = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ scale: 0.4 + 0.6 * t.value }] }));
  return <View style={{ width: size, height: size, borderRadius: size, borderWidth: 1.5, borderColor: on ? C.night : tone.steel, alignItems: 'center', justifyContent: 'center' }}><Animated.View style={[{ width: size, height: size, borderRadius: size, backgroundColor: C.night, alignItems: 'center', justifyContent: 'center' }, a]}><Icon name="check" size={size * 0.66} color={C.white} stroke={2.4} /></Animated.View></View>;
}

/* ───────── Mise en page ───────── */
export const Line = ({ style }: { style?: StyleProp<ViewStyle> }) => <View style={[{ height: 1, backgroundColor: useTone().line }, style]} />;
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
  return <TextInput placeholderTextColor="rgba(62,76,91,0.62)" selectionColor={C.blue} {...p} onFocus={(e) => { setF(true); p.onFocus?.(e); }} onBlur={(e) => { setF(false); p.onBlur?.(e); }} style={[{ minHeight: 52, borderRadius: R.md, backgroundColor: 'rgba(255,255,255,0.72)', borderWidth: 1.2, borderColor: f ? C.alpine : C.line, paddingHorizontal: 16, fontFamily: F.text, fontSize: 16.5, color: C.ink }, style]} />;
}
export function Empty({ title, text }: { title: string; text?: string }) { return <View style={{ paddingVertical: 22 }}><T v="strong">{title}</T>{text ? <T v="small" style={{ marginTop: 4 }}>{text}</T> : null}</View>; }
