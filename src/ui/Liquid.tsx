/* Verre liquide. Sur Android 13 et plus, le verre réfracte réellement ce qui se trouve derrière lui (module natif `modules/liquid`).
   Une surface doit être hors de la cible qu’elle regarde : le menu regarde toute l’application, les boutons d’un écran regardent son paysage. */
import React, { createContext, useContext } from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewProps, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { requireNativeView } from 'expo';

const ON = Platform.OS === 'android' && Number(Platform.Version) >= 31;
const NativeTarget = ON ? requireNativeView<ViewProps & { name: string }>('NivalLiquid', 'GlassTarget') : null;
const NativeGlass = ON ? requireNativeView<ViewProps & { target: string; radius: number; blur: number; bend: number; zoom: number; shine: number; tint: number[] }>('NivalLiquid', 'GlassView') : null;

/** Nom de la cible que regarde le verre ; `null` quand rien ne peut être réfracté (fiches, fenêtres). */
export const GlassContext = createContext<string | null>(null);
export const APP_GLASS = 'app';

export function GlassTarget({ name, style, children, pointerEvents }: { name: string; style?: StyleProp<ViewStyle>; children: React.ReactNode; pointerEvents?: ViewProps['pointerEvents'] }) {
  return NativeTarget ? <NativeTarget name={name} style={style} pointerEvents={pointerEvents} collapsable={false}>{children}</NativeTarget> : <View style={style} pointerEvents={pointerEvents}>{children}</View>;
}

export interface LiquidProps { radius: number; /** dépolissage, en dp */ blur?: number; /** déviation de la lumière à l’arête, en dp */ bend?: number; zoom?: number; /** quantité de blanc dans le verre, de 0 à 1 */ milk?: number; shine?: number; target?: string | null; style?: StyleProp<ViewStyle> }
/** Remplit son parent ; l’ombre portée reste à la charge du parent. */
export function Liquid({ radius, blur = 3, bend = 18, zoom = 1, milk = 0.3, shine = 1, target, style }: LiquidProps) {
  const ctx = useContext(GlassContext), to = target === undefined ? ctx : target;
  if (NativeGlass && to) return <NativeGlass pointerEvents="none" target={to} radius={Math.min(radius, 400)} blur={blur} bend={bend} zoom={zoom} shine={shine} tint={[0.985, 0.992, 1, milk]} style={[StyleSheet.absoluteFill, style]} />;
  const web = Platform.OS === 'web' && to ? ({ backdropFilter: `blur(${blur + 2}px) saturate(1.5)` } as object) : null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden', backgroundColor: `rgba(251,253,255,${to ? milk : Math.max(0.62, milk)})`, borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)', boxShadow: 'inset 0px 1px 2px rgba(255,255,255,0.95), inset 0px -5px 10px rgba(112,168,223,0.16)' }, web, style]}>
      <LinearGradient colors={['rgba(255,255,255,0.5)', 'rgba(255,255,255,0)']} locations={[0, 0.55]} style={StyleSheet.absoluteFill} />
    </View>
  );
}
