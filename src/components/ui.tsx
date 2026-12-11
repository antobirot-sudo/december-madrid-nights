import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput, TextProps, TextStyle, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import Svg, { Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, DISPLAY_SCALE, F, IS_DARK, R, S, THEME } from '../theme';
import { Icon } from './Icon';
import { Press, GlideSegmented, Rise } from './anim';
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
  display: { fontFamily: F.display, fontSize: 36 * DISPLAY_SCALE, lineHeight: 42 * DISPLAY_SCALE, color: C.text, letterSpacing: THEME === 'A' ? -0.2 : -0.9 },
  italic: { fontFamily: F.displayItalic, fontSize: THEME === 'A' ? 21 : 15, lineHeight: THEME === 'A' ? 26 : 20, color: C.text2 },
  title: { fontFamily: THEME === 'A' ? F.display : F.semi, fontSize: THEME === 'A' ? 29 : 24, lineHeight: THEME === 'A' ? 33 : 29, color: C.text, letterSpacing: THEME === 'A' ? -0.1 : -0.6 },
  h2: { fontFamily: THEME === 'A' ? F.display : F.semi, fontSize: THEME === 'A' ? 24 : 19, lineHeight: THEME === 'A' ? 28 : 24, color: C.text, letterSpacing: THEME === 'A' ? 0 : -0.4 },
  h3: { fontFamily: F.semi, fontSize: 16, lineHeight: 21, color: C.ivory, letterSpacing: -0.25 },
  eyebrow: { fontFamily: F.semi, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: C.label2 },
  body: { fontFamily: F.body, fontSize: 15, lineHeight: 21, color: C.label2, letterSpacing: -0.15 },
  small: { fontFamily: F.body, fontSize: 13, lineHeight: 18, color: C.label2, letterSpacing: -0.05 },
  label: { fontFamily: F.semi, fontSize: 15, color: C.ivory, letterSpacing: -0.2 },
  time: { fontFamily: F.semi, fontSize: 14, color: C.champagne, fontVariant: ['tabular-nums'] },
};
export function T({ v = 'body', style, ...p }: TextProps & { v?: V; style?: StyleProp<TextStyle> }) {
  return <Text {...p} style={[TS[v], style]} />;
}

/* ───────── Verre fumé ───────── */
export function Glass({ children, style, strong, blur, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; strong?: boolean; blur?: boolean; onPress?: () => void }) {
  const useBlur = blur && IS_DARK && Platform.OS === 'ios';
  const inner = (
    <View style={[styles.glass, { backgroundColor: strong ? C.cardStrong : C.card }, style]}>
      {useBlur && <BlurView intensity={28} tint="dark" style={StyleSheet.absoluteFill} />}
      <View style={styles.glassSheen} pointerEvents="none" />
      {children}
    </View>
  );
  if (!onPress) return inner;
  return (
    <Press scaleTo={0.975} onPress={() => { tap(); onPress(); }}>
      {inner}
    </Press>
  );
}

/* ───────── Boutons ───────── */
export function Btn({ label, onPress, kind = 'primary', icon, small, style, disabled }: { label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'soft' | 'danger'; icon?: string; small?: boolean; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  const bg = kind === 'primary' ? C.accent : kind === 'soft' ? C.accentSoft : kind === 'danger' ? C.fill : C.fill;
  const fg = kind === 'primary' ? C.onAccent : kind === 'danger' ? C.bad : kind === 'soft' ? C.accent : C.text;
  return (
    <Press
      disabled={disabled}
      onPress={() => { tap(); onPress(); }}
      style={[
        styles.btn,
        { backgroundColor: bg, borderColor: 'transparent', paddingVertical: small ? 10 : 14, paddingHorizontal: small ? 16 : 22, opacity: disabled ? 0.4 : 1 },
        style,
      ]}
    >
      {icon && <Icon name={icon} size={small ? 15 : 17} color={fg} stroke={1.9} />}
      <Text style={{ fontFamily: F.semi, fontSize: small ? 14 : 16, color: fg, letterSpacing: -0.2 }}>{label}</Text>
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

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: string }) {
  return (
    <Press scaleTo={0.92} onPress={() => { tap(); onPress?.(); }} style={[styles.chip, active && styles.chipOn]}>
      {icon && <Icon name={icon} size={14} color={active ? C.ink : C.ivory70} stroke={1.8} />}
      <Text style={{ fontFamily: F.semi, fontSize: 13.5, color: active ? C.ink : C.ivory, letterSpacing: -0.1 }}>{label}</Text>
    </Press>
  );
}

export function Segmented<K extends string>(p: { value: K; options: { key: K; label: string }[]; onChange: (k: K) => void }) {
  return <GlideSegmented {...p} onChange={(k) => { tap(); p.onChange(k); }} />;
}

export function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const a = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: value ? 1 : 0, damping: 16, stiffness: 240, mass: 0.7, useNativeDriver: false }).start();
  }, [value, a]);
  return (
    <Pressable hitSlop={8} onPress={() => { tap(); onChange(!value); }}>
      <Animated.View style={[styles.toggle, { backgroundColor: a.interpolate({ inputRange: [0, 1], outputRange: [C.fillStrong, C.champagne] }) }]}>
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

export function Field({ value, onChangeText, placeholder, multiline, style, autoFocus, keyboardType }: { value: string; onChangeText: (t: string) => void; placeholder?: string; multiline?: boolean; style?: StyleProp<TextStyle>; autoFocus?: boolean; keyboardType?: 'default' | 'numeric' | 'decimal-pad' | 'url' }) {
  return (
    <TextInput
      keyboardType={keyboardType}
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
  glass: { borderRadius: R.lg, borderWidth: IS_DARK ? StyleSheet.hairlineWidth : 1, borderColor: C.border, padding: S.md + 2, overflow: 'hidden' },
  glassSheen: { position: 'absolute', top: 0, left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: IS_DARK ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.9)' },
  btn: { borderRadius: 999, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  iconBtn: { padding: 7, borderRadius: 999 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: C.fill },
  chipOn: { backgroundColor: C.champagne, borderColor: C.champagne },
  seg: { flexDirection: 'row', backgroundColor: C.fill, borderRadius: 999, padding: 4, borderWidth: 1, borderColor: C.glassBorder },
  segItem: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  segOn: { backgroundColor: C.champagne },
  toggle: { width: 51, height: 31, borderRadius: 16, justifyContent: 'center' },
  knob: { width: 27, height: 27, borderRadius: 14, backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  rowIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.champagneSoft, alignItems: 'center', justifyContent: 'center' },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill },
  dayOn: { backgroundColor: C.champagne, borderColor: C.champagne },
  field: { fontFamily: F.body, fontSize: 16, color: C.ivory, backgroundColor: C.fill, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  stepper: { backgroundColor: C.fill, borderRadius: 999, paddingHorizontal: 4 },
  backdrop: { flex: 1, backgroundColor: C.overlay },
  sheet: { backgroundColor: C.sheet, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, paddingHorizontal: S.lg, paddingTop: 8, maxHeight: '90%' },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: C.fillStrong, marginBottom: S.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cell: { width: '14.6%', aspectRatio: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill },
  cellOn: { backgroundColor: C.champagne },
  timePill: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, backgroundColor: C.fill },
});
