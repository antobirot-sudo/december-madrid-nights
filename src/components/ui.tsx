import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput, TextProps, TextStyle, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import Svg, { Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, R, S } from '../theme';
import { Icon } from './Icon';
import { DAY_SHORT, pad } from '../lib/time';
import { Weekday } from '../types';

export const tap = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
};
export const success = () => {
  if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};

/* ───────── Typographie ───────── */
type V = 'display' | 'title' | 'h2' | 'h3' | 'eyebrow' | 'body' | 'small' | 'time' | 'italic' | 'label';
const TS: Record<V, TextStyle> = {
  display: { fontFamily: F.display, fontSize: 40, lineHeight: 44, color: C.ivory, letterSpacing: -0.3 },
  italic: { fontFamily: F.displayItalic, fontSize: 22, lineHeight: 28, color: C.ivory70 },
  title: { fontFamily: F.display, fontSize: 30, lineHeight: 34, color: C.ivory },
  h2: { fontFamily: F.display, fontSize: 23, lineHeight: 28, color: C.ivory },
  h3: { fontFamily: F.semi, fontSize: 15.5, lineHeight: 21, color: C.ivory },
  eyebrow: { fontFamily: F.semi, fontSize: 10.5, letterSpacing: 2.2, textTransform: 'uppercase', color: C.champagne },
  body: { fontFamily: F.body, fontSize: 14.5, lineHeight: 21, color: C.ivory70 },
  small: { fontFamily: F.medium, fontSize: 12, lineHeight: 17, color: C.ivory50 },
  label: { fontFamily: F.semi, fontSize: 13, color: C.ivory },
  time: { fontFamily: F.semi, fontSize: 13.5, color: C.champagne, fontVariant: ['tabular-nums'], letterSpacing: 0.5 },
};
export function T({ v = 'body', style, ...p }: TextProps & { v?: V; style?: StyleProp<TextStyle> }) {
  return <Text {...p} style={[TS[v], style]} />;
}

/* ───────── Verre fumé ───────── */
export function Glass({ children, style, strong, blur, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; strong?: boolean; blur?: boolean; onPress?: () => void }) {
  const useBlur = blur && Platform.OS !== 'android';
  const inner = (
    <View style={[styles.glass, { backgroundColor: useBlur ? 'rgba(9,13,28,0.42)' : strong ? C.glassStrong : C.glass }, style]}>
      {useBlur && <BlurView intensity={28} tint="dark" style={StyleSheet.absoluteFill} />}
      <View style={styles.glassSheen} pointerEvents="none" />
      {children}
    </View>
  );
  if (!onPress) return inner;
  return (
    <Pressable onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.985 : 1 }] })}>
      {inner}
    </Pressable>
  );
}

/* ───────── Boutons ───────── */
export function Btn({ label, onPress, kind = 'primary', icon, small, style, disabled }: { label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'soft' | 'danger'; icon?: string; small?: boolean; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  const bg = kind === 'primary' ? C.champagne : kind === 'soft' ? C.champagneSoft : kind === 'danger' ? 'rgba(217,154,142,0.14)' : 'transparent';
  const fg = kind === 'primary' ? C.ink : kind === 'danger' ? C.rose : C.ivory;
  return (
    <Pressable
      disabled={disabled}
      onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, borderColor: kind === 'ghost' ? C.champagneLine : 'transparent', paddingVertical: small ? 9 : 13, paddingHorizontal: small ? 14 : 20, opacity: disabled ? 0.4 : pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
        style,
      ]}
    >
      {icon && <Icon name={icon} size={small ? 15 : 17} color={fg} stroke={1.9} />}
      <Text style={{ fontFamily: F.semi, fontSize: small ? 12.5 : 14, color: fg, letterSpacing: 0.3 }}>{label}</Text>
    </Pressable>
  );
}

export function IconBtn({ name, onPress, color = C.ivory, size = 20, style, label }: { name: string; onPress: () => void; color?: string; size?: number; style?: StyleProp<ViewStyle>; label?: string }) {
  return (
    <Pressable hitSlop={10} accessibilityRole="button" accessibilityLabel={label ?? name} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.6 : 1 }, style]}>
      <Icon name={name} size={size} color={color} />
    </Pressable>
  );
}

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: string }) {
  return (
    <Pressable onPress={() => { tap(); onPress?.(); }} style={[styles.chip, active && styles.chipOn]}>
      {icon && <Icon name={icon} size={14} color={active ? C.ink : C.ivory70} stroke={1.8} />}
      <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: active ? C.ink : C.ivory70 }}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<K extends string>({ value, options, onChange }: { value: K; options: { key: K; label: string }[]; onChange: (k: K) => void }) {
  return (
    <View style={styles.seg}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable key={o.key} onPress={() => { tap(); onChange(o.key); }} style={[styles.segItem, on && styles.segOn]}>
            <Text style={{ fontFamily: F.semi, fontSize: 13, color: on ? C.ink : C.ivory70 }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const a = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: value ? 1 : 0, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [value, a]);
  return (
    <Pressable hitSlop={8} onPress={() => { tap(); onChange(!value); }}>
      <Animated.View style={[styles.toggle, { backgroundColor: a.interpolate({ inputRange: [0, 1], outputRange: [C.ivory12, C.champagne] }) }]}>
        <Animated.View style={[styles.knob, { transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [2, 20] }) }], backgroundColor: a.interpolate({ inputRange: [0, 1], outputRange: [C.ivory50, C.ink] }) }]} />
      </Animated.View>
    </Pressable>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>;
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: C.ivory12, marginVertical: S.sm }} />;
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

export function Field({ value, onChangeText, placeholder, multiline, style, autoFocus }: { value: string; onChangeText: (t: string) => void; placeholder?: string; multiline?: boolean; style?: StyleProp<TextStyle>; autoFocus?: boolean }) {
  return (
    <TextInput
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

/* ───────── Feuille modale ───────── */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title?: string; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + S.lg }]}>
          <View style={styles.grabber} />
          {title && (
            <Row style={{ justifyContent: 'space-between', marginBottom: S.md }}>
              <T v="h2" style={{ flex: 1 }}>{title}</T>
              <IconBtn name="close" onPress={onClose} color={C.ivory50} />
            </Row>
          )}
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
        </View>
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
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 520, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [a, delay]);
  return <Animated.View style={[style, { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>{children}</Animated.View>;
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
  glass: { borderRadius: R.lg, borderWidth: 1, borderColor: C.glassBorder, padding: S.lg, overflow: 'hidden' },
  glassSheen: { position: 'absolute', top: 0, left: 0, right: 0, height: 1, backgroundColor: 'rgba(244,238,225,0.16)' },
  btn: { borderRadius: 999, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  iconBtn: { padding: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: C.ivory12, backgroundColor: C.ivory06 },
  chipOn: { backgroundColor: C.champagne, borderColor: C.champagne },
  seg: { flexDirection: 'row', backgroundColor: 'rgba(7,10,22,0.7)', borderRadius: 999, padding: 4, borderWidth: 1, borderColor: C.glassBorder },
  segItem: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  segOn: { backgroundColor: C.champagne },
  toggle: { width: 44, height: 26, borderRadius: 13, justifyContent: 'center' },
  knob: { width: 22, height: 22, borderRadius: 11 },
  rowIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: C.champagneSoft, alignItems: 'center', justifyContent: 'center' },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.ivory12 },
  dayOn: { backgroundColor: C.champagne, borderColor: C.champagne },
  field: { fontFamily: F.medium, fontSize: 15, color: C.ivory, backgroundColor: C.ivory06, borderRadius: R.sm, borderWidth: 1, borderColor: C.ivory12, paddingHorizontal: 14, paddingVertical: 12 },
  stepper: { backgroundColor: C.ivory06, borderRadius: 999, borderWidth: 1, borderColor: C.ivory12, paddingHorizontal: 4 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: { backgroundColor: '#0B1022', borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, paddingHorizontal: S.lg, paddingTop: 10, maxHeight: '88%', borderTopWidth: 1, borderColor: C.glassBorder },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: C.ivory30, marginBottom: S.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cell: { width: '14.6%', aspectRatio: 1.3, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.ivory06 },
  cellOn: { backgroundColor: C.champagne },
  timePill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: C.champagneSoft },
});
