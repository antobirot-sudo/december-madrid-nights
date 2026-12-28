import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, KeyboardAvoidingView, Modal, PanResponder, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput, TextProps, TextStyle, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { haptic } from '../lib/haptics';
import { useTone } from '../signal/tone';
import Svg, { Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, R, S } from '../theme';
import { Icon } from './Icon';
import { Press, GlideSegmented, Rise } from './anim';
import { DAY_SHORT, pad } from '../lib/time';
import { Weekday } from '../types';

export const tap = () => haptic.value();
export const success = () => haptic.confirm();

/* ───────── Typographie ───────── */
type V = 'display' | 'title' | 'h2' | 'h3' | 'eyebrow' | 'body' | 'small' | 'time' | 'italic' | 'label';
const TS: Record<V, TextStyle> = {
  display: { fontFamily: F.display, fontSize: 34, lineHeight: 39, color: C.text, letterSpacing: -0.4 },
  italic: { fontFamily: F.displayItalic, fontSize: 19, lineHeight: 24, color: C.text2 },
  title: { fontFamily: F.display, fontSize: 28, lineHeight: 32, color: C.text, letterSpacing: -0.3 },
  h2: { fontFamily: F.display, fontSize: 23, lineHeight: 28, color: C.text, letterSpacing: -0.2 },
  h3: { fontFamily: F.semi, fontSize: 16, lineHeight: 21, color: C.ivory, letterSpacing: -0.25 },
  eyebrow: { fontFamily: F.semi, fontSize: 11.5, letterSpacing: 1.3, textTransform: 'uppercase', color: C.label2 },
  body: { fontFamily: F.body, fontSize: 15, lineHeight: 21, color: C.label2, letterSpacing: -0.15 },
  small: { fontFamily: F.body, fontSize: 13, lineHeight: 18, color: C.label2, letterSpacing: -0.05 },
  label: { fontFamily: F.semi, fontSize: 15, color: C.ivory, letterSpacing: -0.2 },
  time: { fontFamily: F.semi, fontSize: 14, color: C.champagne, fontVariant: ['tabular-nums'] },
};
export function T({ v = 'body', style, ...p }: TextProps & { v?: V; style?: StyleProp<TextStyle> }) {
  return <Text {...p} style={[TS[v], style]} />;
}

const OUTER = ['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'width', 'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical'];
/* ───────── Verre fumé ───────── */
export function Glass({ children, style, strong, onPress, onLongPress, label }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; strong?: boolean; blur?: boolean; onPress?: () => void; onLongPress?: () => void; label?: string }) {
  const tappable = !!onPress || !!onLongPress;
  // la place dans la mise en page va au bouton, l’apparence reste à la carte
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>, outer: Record<string, unknown> = {}, own: Record<string, unknown> = { ...flat };
  if (tappable) { for (const k of OUTER) if (flat[k] !== undefined) { outer[k] = flat[k]; delete own[k]; } if (Object.keys(outer).some((k) => !k.startsWith('margin'))) own.flexGrow = 1; }
  const inner = (
    <View style={[styles.glass, { backgroundColor: strong ? 'rgba(17,15,25,0.80)' : 'rgba(17,15,25,0.66)' }, own as ViewStyle]}>
      <LinearGradient colors={['rgba(255,255,255,0.075)', 'rgba(255,255,255,0.012)', 'rgba(255,255,255,0.03)']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
      {children}
    </View>
  );
  if (!tappable) return inner;
  return <Press scaleTo={0.975} style={outer as ViewStyle} accessibilityLabel={label} onLongPress={onLongPress && (() => { haptic.long(); onLongPress(); })} onPress={() => { tap(); onPress?.(); }}>{inner}</Press>;
}

/* ───────── Boutons : verre teinté par l’onglet, liseré lumineux ───────── */
export function Btn({ label, onPress, kind = 'primary', icon, small, style, disabled, trailing, busy }: { label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'soft' | 'danger'; icon?: string; small?: boolean; style?: StyleProp<ViewStyle>; disabled?: boolean; trailing?: string; busy?: boolean }) {
  const t = useTone(), prim = kind === 'primary';
  const fg = kind === 'danger' ? C.bad : C.text;
  return (
    <Press disabled={disabled || busy} accessibilityLabel={label} onPress={() => { tap(); onPress(); }}
      style={[styles.btn, { minHeight: small ? 42 : 56, paddingHorizontal: small ? 16 : 22, opacity: disabled ? 0.4 : 1, borderColor: prim ? t.rim : kind === 'soft' ? t.line : C.border, backgroundColor: kind === 'soft' ? t.soft : prim ? 'rgba(12,9,16,0.7)' : C.fill }, style]}>
      {prim && <LinearGradient colors={t.grad} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />}
      {prim && <LinearGradient colors={['rgba(255,255,255,0.20)', 'rgba(255,255,255,0)']} style={styles.btnSheen} pointerEvents="none" />}
      {busy ? <ActivityIndicator color={fg} /> : <>
        {icon && <Icon name={icon} size={small ? 15 : 18} color={fg} stroke={1.9} />}
        <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: small ? 14 : 17, color: fg, letterSpacing: -0.2, flexShrink: 1 }}>{label}</Text>
        {trailing && <View style={styles.trail}><Icon name={trailing} size={20} color={fg} stroke={1.8} /></View>}
      </>}
    </Press>
  );
}

export function IconBtn({ name, onPress, color = C.ivory, size = 20, style, label }: { name: string; onPress: () => void; color?: string; size?: number; style?: StyleProp<ViewStyle>; label?: string }) {
  return (
    <Press hitSlop={10} scaleTo={0.85} accessibilityLabel={label ?? name} onPress={() => { tap(); onPress(); }} style={[styles.iconBtn, style]}>
      <Icon name={name} size={size} color={color} />
    </Press>
  );
}

export function Chip({ label, active, onPress, icon, onLongPress }: { label: string; active?: boolean; onPress?: () => void; icon?: string; onLongPress?: () => void }) {
  const t = useTone();
  return (
    <Press scaleTo={0.94} selected={active} accessibilityLabel={label} onLongPress={onLongPress && (() => { haptic.long(); onLongPress(); })} onPress={() => { tap(); onPress?.(); }} style={[styles.chip, { borderColor: active ? t.rim : 'transparent', backgroundColor: active ? t.soft : C.fill }]}>
      {active && <LinearGradient colors={t.grad} style={StyleSheet.absoluteFill} pointerEvents="none" />}
      {icon && <Icon name={icon} size={14} color={active ? C.text : C.text2} stroke={1.8} />}
      <Text style={{ fontFamily: F.semi, fontSize: 13.5, color: active ? C.text : C.text2, letterSpacing: -0.1 }}>{label}</Text>
    </Press>
  );
}

export function Segmented<K extends string>(p: { value: K; options: { key: K; label: string }[]; onChange: (k: K) => void }) {
  return <GlideSegmented {...p} onChange={(k) => { tap(); p.onChange(k); }} />;
}

export function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const tn = useTone();
  const a = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: value ? 1 : 0, damping: 16, stiffness: 240, mass: 0.7, useNativeDriver: false }).start();
  }, [value, a]);
  return (
    <Pressable hitSlop={8} accessibilityRole="switch" accessibilityState={{ checked: value }} onPress={() => { tap(); onChange(!value); }}>
      <Animated.View style={[styles.toggle, { backgroundColor: a.interpolate({ inputRange: [0, 1], outputRange: ['rgba(214,205,245,0.15)', tn.b] }) }]}>
        <Animated.View style={[styles.knob, { transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [2, 22] }) }] }]} />
      </Animated.View>
    </Pressable>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>;
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: C.separator, marginVertical: S.sm }} />;
}

export function SectionTitle({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: React.ReactNode }) {
  return (
    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', marginTop: S.xl, marginBottom: S.md }}>
      <View style={{ flex: 1 }}>
        {eyebrow && <T v="eyebrow" style={{ marginBottom: 4 }}>{eyebrow}</T>}
        <T v="h2">{title}</T>
      </View>
      {action}
    </Row>
  );
}

export function SettingRow({ label, hint, right, onPress, icon }: { label: string; hint?: string; right?: React.ReactNode; onPress?: () => void; icon?: string }) {
  const body = (
    <Row style={{ paddingVertical: 12, gap: 12 }}>
      {icon && (
        <View style={styles.rowIcon}>
          <Icon name={icon} size={17} color={C.champagne} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <T v="label">{label}</T>
        {hint ? <T v="small" style={{ marginTop: 2 }}>{hint}</T> : null}
      </View>
      {right ?? (onPress ? <Icon name="chevron" size={16} color={C.ivory50} /> : null)}
    </Row>
  );
  return onPress ? <Pressable onPress={() => { tap(); onPress(); }}>{body}</Pressable> : body;
}

export function Ring({ ratio, size = 46, stroke = 4, label }: { ratio: number; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={C.ivory12} strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={C.champagne} strokeWidth={stroke} fill="none" strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, ratio)))} strokeLinecap="round" rotation={-90} origin={`${size / 2}, ${size / 2}`} />
      </Svg>
      {label ? <Text style={{ fontFamily: F.semi, fontSize: size > 50 ? 14 : 11.5, color: C.ivory }}>{label}</Text> : null}
    </View>
  );
}

export function DaysPicker({ value, onChange }: { value: Weekday[]; onChange: (d: Weekday[]) => void }) {
  return (
    <Row style={{ gap: 6 }}>
      {DAY_SHORT.map((l, i) => {
        const on = value.includes(i as Weekday);
        return (
          <Pressable key={i} onPress={() => { tap(); onChange(on ? value.filter((d) => d !== i) : ([...value, i].sort() as Weekday[])); }} style={[styles.day, on && styles.dayOn]}>
            <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: on ? C.ink : C.ivory50 }}>{l}</Text>
          </Pressable>
        );
      })}
    </Row>
  );
}

export function Field({ value, onChangeText, placeholder, multiline, style, autoFocus, keyboardType, secure }: { value: string; onChangeText: (t: string) => void; placeholder?: string; multiline?: boolean; style?: StyleProp<TextStyle>; autoFocus?: boolean; keyboardType?: 'default' | 'numeric' | 'decimal-pad' | 'url' | 'email-address'; secure?: boolean }) {
  return (
    <TextInput
      keyboardType={keyboardType}
      secureTextEntry={secure}
      autoCapitalize={secure || keyboardType === 'url' || keyboardType === 'email-address' ? 'none' : undefined}
      autoCorrect={secure || keyboardType === 'url' || keyboardType === 'email-address' ? false : undefined}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={C.ivory30}
      multiline={multiline}
      autoFocus={autoFocus}
      style={[styles.field, multiline && { minHeight: 76, textAlignVertical: 'top' }, style]}
    />
  );
}

export function Stepper({ value, onChange, step = 1, min = 0, max = 999, format }: { value: number; onChange: (n: number) => void; step?: number; min?: number; max?: number; format?: (n: number) => string }) {
  return (
    <Row style={styles.stepper}>
      <IconBtn name="minus" size={16} onPress={() => onChange(Math.max(min, +(value - step).toFixed(2)))} />
      <Text style={{ fontFamily: F.semi, color: C.ivory, minWidth: 54, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{format ? format(value) : value}</Text>
      <IconBtn name="plus" size={16} onPress={() => onChange(Math.min(max, +(value + step).toFixed(2)))} />
    </Row>
  );
}

/* ───────── Feuille modale : suit le doigt, se referme d’un glissement ───────── */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title?: string; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const t = useTone();
  const [shown, setShown] = useState(visible);
  const y = useRef(new Animated.Value(900)).current;
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    if (visible) { setShown(true); y.setValue(900); Animated.spring(y, { toValue: 0, damping: 26, stiffness: 240, mass: 0.85, useNativeDriver: true }).start(); }
    else Animated.timing(y, { toValue: 900, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(({ finished }) => finished && setShown(false));
  }, [visible, y]);
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
    onPanResponderMove: (_, g) => y.setValue(g.dy > 0 ? g.dy : g.dy * 0.12),
    onPanResponderRelease: (_, g) => { if (g.dy > 110 || g.vy > 0.9) close.current(); else Animated.spring(y, { toValue: 0, damping: 22, stiffness: 260, mass: 0.7, useNativeDriver: true }).start(); },
    onPanResponderTerminate: () => Animated.spring(y, { toValue: 0, damping: 22, stiffness: 260, mass: 0.7, useNativeDriver: true }).start(),
  })).current;
  if (!shown) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.overlay, opacity: y.interpolate({ inputRange: [0, 700], outputRange: [1, 0], extrapolate: 'clamp' }) }]}><Pressable accessibilityLabel="Fermer" style={{ flex: 1 }} onPress={onClose} /></Animated.View>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }} pointerEvents="box-none">
        <Animated.View style={[styles.sheet, { paddingBottom: insets.bottom + S.md, borderColor: t.line, transform: [{ translateY: y }] }]}>
          <LinearGradient colors={[t.soft, 'rgba(0,0,0,0)']} style={styles.sheetGlow} pointerEvents="none" />
          <View {...pan.panHandlers} style={styles.grabZone}>
            <View style={styles.grabber} />
            {title ? <Row style={{ justifyContent: 'space-between' }}><T v="h2" style={{ flex: 1 }}>{title}</T><IconBtn name="close" label="Fermer" onPress={onClose} color={C.text2} style={styles.round} size={16} /></Row> : null}
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: S.sm }}>{children}</ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/* ───────── Sélecteur d’heure (pensé pour le pouce) ───────── */
export function TimeSheet({ visible, value, onClose, onPick, title = 'Choisir l’heure' }: { visible: boolean; value: string; onClose: () => void; onPick: (t: string) => void; title?: string }) {
  const [h, setH] = useState(value.slice(0, 2));
  const [m, setM] = useState(value.slice(3, 5));
  useEffect(() => {
    if (visible) {
      setH(value.slice(0, 2));
      setM(value.slice(3, 5));
    }
  }, [visible, value]);
  const hours = Array.from({ length: 24 }, (_, i) => pad(i));
  const mins = Array.from({ length: 12 }, (_, i) => pad(i * 5));
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <Text style={{ fontFamily: F.display, fontSize: 56, color: C.ivory, textAlign: 'center', marginBottom: S.md, fontVariant: ['tabular-nums'] }}>
        {h}:{m}
      </Text>
      <T v="eyebrow" style={{ marginBottom: 8 }}>Heure</T>
      <View style={styles.grid}>
        {hours.map((x) => (
          <Pressable key={x} onPress={() => { tap(); setH(x); }} style={[styles.cell, x === h && styles.cellOn]}>
            <Text style={{ fontFamily: F.semi, color: x === h ? C.ink : C.ivory70 }}>{x}</Text>
          </Pressable>
        ))}
      </View>
      <T v="eyebrow" style={{ marginTop: S.md, marginBottom: 8 }}>Minutes</T>
      <View style={styles.grid}>
        {mins.map((x) => (
          <Pressable key={x} onPress={() => { tap(); setM(x); }} style={[styles.cell, x === m && styles.cellOn]}>
            <Text style={{ fontFamily: F.semi, color: x === m ? C.ink : C.ivory70 }}>{x}</Text>
          </Pressable>
        ))}
      </View>
      {!mins.includes(m) && <T v="small" style={{ marginTop: 6 }}>Minute actuelle : {m}</T>}
      <Btn label="Valider" icon="check" onPress={() => { onPick(`${h}:${m}`); onClose(); }} style={{ marginTop: S.lg }} />
    </Sheet>
  );
}

export function TimePill({ value, onPress, muted }: { value: string; onPress?: () => void; muted?: boolean }) {
  return (
    <Pressable disabled={!onPress} onPress={() => { tap(); onPress?.(); }} style={[styles.timePill, muted && { opacity: 0.5 }]}>
      <Text style={TS.time}>{value}</Text>
    </Pressable>
  );
}

/* ───────── Apparition douce ───────── */
export function FadeIn({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  return <Rise delay={delay} style={style}>{children}</Rise>;
}

/* Heure courante, rafraîchie toutes les 30 s */
export function useNow(ms = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

const styles = StyleSheet.create({
  glass: { borderRadius: R.lg, borderWidth: 1, borderColor: C.border, padding: S.md + 2, overflow: 'hidden' },
  btn: { borderRadius: 999, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, overflow: 'hidden' },
  btnSheen: { position: 'absolute', top: 0, left: 14, right: 14, height: 14, borderRadius: 14 },
  trail: { position: 'absolute', right: 20 },
  round: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill },
  sheetGlow: { position: 'absolute', left: 0, right: 0, top: 0, height: 150 },
  grabZone: { paddingTop: 8, paddingBottom: S.md },
  iconBtn: { padding: 7, borderRadius: 999 },
  chip: { alignSelf: 'flex-start', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, paddingHorizontal: 15, minHeight: 40, borderRadius: 999, borderWidth: 1, overflow: 'hidden' },
  seg: { flexDirection: 'row', backgroundColor: C.fill, borderRadius: 999, padding: 4, borderWidth: 1, borderColor: C.glassBorder },
  segItem: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  segOn: { backgroundColor: C.champagne },
  toggle: { width: 51, height: 31, borderRadius: 16, justifyContent: 'center' },
  knob: { width: 27, height: 27, borderRadius: 14, backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  rowIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.champagneSoft, alignItems: 'center', justifyContent: 'center' },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill },
  dayOn: { backgroundColor: C.champagne, borderColor: C.champagne },
  field: { fontFamily: F.body, fontSize: 16, color: C.ivory, backgroundColor: C.fill, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 13, borderWidth: 1, borderColor: C.sep },
  stepper: { backgroundColor: C.fill, borderRadius: 999, paddingHorizontal: 4 },
  backdrop: { flex: 1, backgroundColor: C.overlay },
  sheet: { backgroundColor: C.sheet, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, paddingHorizontal: S.lg, maxHeight: '90%', borderWidth: 1, borderBottomWidth: 0, overflow: 'hidden' },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.28)', marginBottom: S.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cell: { width: '14.6%', aspectRatio: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill },
  cellOn: { backgroundColor: C.champagne },
  timePill: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, backgroundColor: C.fill },
});
