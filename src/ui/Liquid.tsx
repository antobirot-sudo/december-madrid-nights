/* Verre liquide. Sur Android 13 et plus, le verre réfracte réellement ce qui se trouve derrière lui (module natif `modules/liquid`) et gonfle sous le doigt.
   Une surface doit être hors de la cible qu’elle regarde : le menu et les fiches regardent toute l’application, les boutons d’un écran regardent son paysage. */
import React, { createContext, useContext } from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewProps, ViewStyle } from 'react-native';
import Animated, { SharedValue, useAnimatedProps, useAnimatedStyle } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { requireNativeView } from 'expo';
import { useStore } from '../store';
import { useTone } from '../theme';

/** Réglage « Transparence du verre » : du plus clair au plus teinté. */
const CLARITY = { clear: { milk: 0.5, more: 0, blur: 0.5 }, balanced: { milk: 1, more: 0, blur: 1 }, tinted: { milk: 1, more: 0.5, blur: 1.6 } } as const;
const useClarity = () => { const c = CLARITY[useStore((s) => s.settings.glass) ?? 'balanced']; return { milk: (m: number) => m * c.milk + (1 - m * c.milk) * c.more, blur: (b: number) => b * c.blur + c.more * 6 }; };

interface GlassProps extends ViewProps { target: string; radius: number; blur: number; bend: number; zoom: number; shine: number; tint: number[]; glow: number[]; touch?: number[]; shapes?: number[] }
const ON = Platform.OS === 'android' && Number(Platform.Version) >= 31;
const NativeTarget = ON ? requireNativeView<ViewProps & { name: string }>('NivalLiquid', 'GlassTarget') : null;
const NativeGlass = ON ? requireNativeView<GlassProps>('NivalLiquid', 'GlassView') : null;
const MovingGlass = NativeGlass ? Animated.createAnimatedComponent(NativeGlass as React.ComponentType<GlassProps>) : null;

/** Nom de la cible que regarde le verre ; `null` quand rien ne peut être réfracté. */
export const GlassContext = createContext<string | null>(null);
/** Vrai dans une fiche : le verre posé sur du verre est plus laiteux, sinon il ferait un trou. */
export const PanelContext = createContext(false);
/** Doigt posé sur l’élément : position et force, de 0 à 1. Le verre de cet élément gonfle à cet endroit. */
export interface Finger { x: SharedValue<number>; y: SharedValue<number>; on: SharedValue<number> }
export const FingerContext = createContext<Finger | null>(null);
export const APP_GLASS = 'app';

export function GlassTarget({ name, style, children, pointerEvents }: { name: string; style?: StyleProp<ViewStyle>; children: React.ReactNode; pointerEvents?: ViewProps['pointerEvents'] }) {
  return NativeTarget ? <NativeTarget name={name} style={style} pointerEvents={pointerEvents} collapsable={false}>{children}</NativeTarget> : <View style={style} pointerEvents={pointerEvents}>{children}</View>;
}

export interface LiquidProps {
  radius: number; /** dépolissage, en dp */ blur?: number; /** déviation de la lumière à l’arête, en dp */ bend?: number; zoom?: number; /** part de teinte dans le verre, de 0 à 1 */ milk?: number; shine?: number;
  /** verre fumé, pour l’action principale */ dark?: boolean; /** lumière colorée dans le bas du verre, de 0 à 1 */ glow?: number;
  /** hauteur de la bosse sous le doigt, en dp */ swell?: number; finger?: Finger | null; target?: string | null; style?: StyleProp<ViewStyle>;
}
/** Remplit son parent ; l’ombre portée reste à la charge du parent. */
export function Liquid({ radius, blur = 1, bend = 24, zoom = 1, milk, shine = 1, dark, glow, swell = 8, finger, target, style }: LiquidProps) {
  const ctx = useContext(GlassContext), panel = useContext(PanelContext), near = useContext(FingerContext), tone = useTone(), hand = finger === undefined ? near : finger, to = target === undefined ? ctx : target;
  const k = milk ?? (dark ? 0.64 : 0.2), clarity = useClarity(), amount = dark ? k : clarity.milk(panel ? Math.max(0.5, k) : k), soft = clarity.blur(dark ? Math.max(2, blur) : panel ? Math.max(6, blur) : blur);
  const g = glow ?? (dark ? 0.62 : 0), light = tone.key === 'aube' ? [0.86, 0.62, 0.86, g] : [0.36, 0.68, 1, g], tint = dark ? [0.05, 0.085, 0.14, amount] : [0.985, 0.992, 1, amount];
  const p = { pointerEvents: 'none' as const, radius: Math.min(radius, 400), blur: soft, bend, zoom, shine, tint, glow: light, style: [StyleSheet.absoluteFill, style] };
  if (NativeGlass && to) return hand ? <Swelling {...p} target={to} finger={hand} swell={swell} /> : <NativeGlass {...p} target={to} />;
  return <Plain radius={radius} blur={soft} amount={to ? amount : Math.max(dark ? 0.7 : 0.62, amount)} dark={dark} glow={g} see={!!to} style={style} />;
}
function Swelling({ finger, swell, ...p }: GlassProps & { finger: Finger; swell: number }) {
  const moving = useAnimatedProps(() => ({ touch: [finger.x.value, finger.y.value, finger.on.value * swell] }), [swell]);
  return MovingGlass ? <MovingGlass {...p} animatedProps={moving} /> : null;
}
function Plain({ radius, blur, amount, dark, glow = 0, see, style }: { radius: number; blur: number; amount: number; dark?: boolean; glow?: number; see: boolean; style?: StyleProp<ViewStyle> }) {
  const web = Platform.OS === 'web' && see ? ({ backdropFilter: `blur(${blur + 1}px) saturate(1.4)` } as object) : null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden', backgroundColor: dark ? `rgba(18,28,42,${amount})` : `rgba(251,253,255,${amount})`, borderWidth: 1, borderColor: dark ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.9)', boxShadow: dark ? `inset 0px 1px 2px rgba(255,255,255,0.5), inset 0px -8px 14px rgba(112,180,255,${0.5 * glow})` : 'inset 0px 1px 2px rgba(255,255,255,0.95), inset 0px 0px 7px rgba(70,120,170,0.20), inset 0px -5px 10px rgba(112,168,223,0.16)' }, web, style]}>
      <LinearGradient colors={[dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.4)', 'rgba(255,255,255,0)']} locations={[0, 0.55]} style={StyleSheet.absoluteFill} />
    </View>
  );
}

/** Deux gouttes soudées : `shapes` donne leurs rectangles à chaque image (voir le module natif). Sert aux fiches qui sortent d’un bouton. */
export function Drops({ shapes, milk, blur, bend = 34 }: { shapes: SharedValue<number[]>; milk: number; blur: number; bend?: number }) {
  const clarity = useClarity(), white = Math.max(0.42, clarity.milk(milk)), soft = Math.max(7, clarity.blur(blur)), moving = useAnimatedProps(() => ({ shapes: shapes.value }));
  const box = useAnimatedStyle(() => { const s = shapes.value, r = Math.min(s[9], s[7] / 2, s[8] / 2); return { left: s[5], top: s[6], width: s[7], height: s[8], borderRadius: r }; });
  if (MovingGlass) return <MovingGlass pointerEvents="none" target={APP_GLASS} radius={36} blur={soft} bend={bend} zoom={1} shine={1} tint={[0.985, 0.992, 1, white]} glow={[0, 0, 0, 0]} style={StyleSheet.absoluteFill} animatedProps={moving} />;
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', overflow: 'hidden' }, box]}><Plain radius={36} blur={soft} amount={white} see /></Animated.View>;
}
