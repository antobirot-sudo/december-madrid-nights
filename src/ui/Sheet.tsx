/* Fiche en verre liquide. Elle ne change jamais de page : elle s’étire depuis le bouton touché comme une goutte, puis y retourne.
   Toutes les fiches vivent dans un même hôte, au-dessus de l’application : c’est ce qui leur permet de réfracter ce qu’elles recouvrent. */
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { create } from 'zustand';
import { C, S, Tone, ToneContext, useTone } from '../theme';
import { MS, SPRING, ease, isReduced, spring } from '../motion';
import { Button, IconButton, Row, T, lastRect } from './base';
import { APP_GLASS, Drops, FingerContext, GlassContext, PanelContext } from './Liquid';

export interface SheetProps { visible: boolean; onClose: () => void; title?: string; sub?: string; children: React.ReactNode; footer?: React.ReactNode; /** retour à l’étape précédente, à gauche du titre */ onBack?: () => void; /** change quand le contenu change d’étape : il se fond, le verre se redimensionne */ step?: string | number }
interface Entry { id: string; props: SheetProps; tone: Tone }
const useSheets = create<{ list: Entry[] }>(() => ({ list: [] }));
/** Vrai tant qu’une fiche est ouverte : le menu lui laisse la place. */
export const useCovered = () => useSheets((s) => s.list.some((e) => e.props.visible));

/** S’utilise comme une vue ordinaire ; le contenu est dessiné dans l’hôte. */
export function Sheet(props: SheetProps) {
  const id = useId(), tone = useTone(), was = useRef(false);
  useLayoutEffect(() => {
    if (!props.visible && !was.current) return;
    was.current = props.visible || useSheets.getState().list.some((e) => e.id === id);
    useSheets.setState((s) => { const e = { id, props, tone }, i = s.list.findIndex((x) => x.id === id); if (i < 0) return props.visible ? { list: [...s.list, e] } : s; const list = [...s.list]; list[i] = e; return { list }; });
  });
  useEffect(() => () => { useSheets.setState((s) => ({ list: s.list.filter((e) => e.id !== id) })); }, [id]);
  return null;
}
export function SheetHost() {
  const list = useSheets((s) => s.list), open = list.filter((e) => e.props.visible), top = open[open.length - 1]?.id;
  return <>{list.map((e) => <Panel key={e.id} {...e.props} tone={e.tone} under={!!top && top !== e.id} onGone={() => useSheets.setState((s) => ({ list: s.list.filter((x) => x.id !== e.id || x.props.visible) }))} />)}</>;
}

const GAP = 10, ROUND = 38;
function Panel({ visible, onClose, title, sub, children, footer, onBack, step, tone, under, onGone }: SheetProps & { tone: Tone; under: boolean; onGone: () => void }) {
  const { width, height } = useWindowDimensions(), insets = useSafeAreaInsets(), W = Math.min(width - GAP * 2, 520), left = (width - W) / 2;
  const fresh = Date.now() - lastRect.at < 1400 && lastRect.w > 0;
  const from = useRef(fresh ? { ...lastRect, r: Math.min(lastRect.h / 2, 30) } : { x: width / 2 - 40, y: height - insets.bottom - 70, w: 80, h: 44, r: 22 }).current;
  // `reach` mène (largeur, position), `grow` suit (hauteur) : l’écart entre les deux fait la goutte
  const reach = useSharedValue(0), grow = useSharedValue(0), tall = useSharedValue(0), pull = useSharedValue(0), keys = useSharedValue(0), show = useSharedValue(0), cover = useSharedValue(0), ready = useRef(false);
  const [head, setHead] = useState(0), [body, setBody] = useState(0), [foot, setFoot] = useState(0), room = height - insets.top - insets.bottom - 24, want = Math.min(room, head + body + foot), measured = head > 0 && body > 0;
  useEffect(() => {
    if (!measured) return;
    if (!ready.current) { ready.current = true; tall.value = want; reach.value = spring(1, SPRING.pour); grow.value = spring(1, SPRING.pour); show.value = ease(1, 420); }
    else tall.value = spring(want, SPRING.pour);
  }, [measured, want]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (visible) { if (ready.current) { reach.value = spring(1, SPRING.pour); grow.value = spring(1, SPRING.pour); show.value = ease(1, 260); } return; }
    Keyboard.dismiss(); show.value = ease(0, 130);
    const close = isReduced() ? 1 : 300;
    grow.value = ease(0, close); reach.value = ease(0, close, (ok) => { 'worklet'; if (ok) scheduleOnRN(onGone); });
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { cover.value = ease(under ? 1 : 0, MS.tab); }, [under, cover]);
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', (e) => { keys.value = spring(Math.max(e.endCoordinates.height, height - e.endCoordinates.screenY), SPRING.smooth); }), b = Keyboard.addListener('keyboardDidHide', () => { keys.value = spring(0, SPRING.smooth); });
    return () => { a.remove(); b.remove(); };
  }, [keys, height]);
  useEffect(() => { if (!visible || under) return; const s = BackHandler.addEventListener('hardwareBackPress', () => { if (onBack) onBack(); else onClose(); return true; }); return () => s.remove(); }, [visible, under, onBack, onClose]);

  // rectangle du panneau à chaque image, puis celui du bouton d’origine qui se résorbe dedans
  const box = useDerivedValue(() => {
    const r = reach.value, g = grow.value, floor = height - Math.max(insets.bottom, keys.value) - GAP, h1 = Math.min(tall.value, floor - insets.top - 8), y1 = floor - h1 + Math.max(0, pull.value);
    const mix = (a: number, b: number, t: number) => { 'worklet'; return a + (b - a) * t; };
    const w = mix(from.w, W, r), h = Math.max(from.h * 0.5, mix(from.h, h1, g)), low = mix(from.y + from.h, y1 + h1, r);
    return { x: mix(from.x + from.w / 2, left + W / 2, r) - w / 2, y: low - h + Math.min(0, pull.value) * 0.12, w, h, r: mix(from.r, ROUND, Math.min(1, r)) };
  }, [W, left, height, insets.top, insets.bottom]);
  const shapes = useDerivedValue(() => { const b = box.value, k = Math.max(0, 1 - reach.value * 1.5), w = from.w * k, h = from.h * k; return [from.x + (from.w - w) / 2, from.y + (from.h - h) / 2, w, h, from.r * k, b.x, b.y, b.w, b.h, b.r, 64]; });
  const clip = useAnimatedStyle(() => { const b = box.value; return { left: b.x, top: b.y, width: b.w, height: b.h, borderRadius: Math.min(b.r, b.h / 2), opacity: 1 - cover.value }; });
  const inside = useAnimatedStyle(() => ({ opacity: Math.max(0, (show.value - 0.35) / 0.65), left: (box.value.w - W) / 2, transform: [{ scale: 0.94 + 0.06 * show.value }] }), [W]);
  const back = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, reach.value)) * (1 - Math.min(0.6, Math.max(0, pull.value) / 500)) }));
  const shade = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, reach.value)) * (1 - cover.value) }));
  const pan = usePanGesture({
    activeOffsetY: [-8, 8],
    onUpdate: (e) => { 'worklet'; pull.value = e.translationY; },
    onDeactivate: (e) => { 'worklet'; if (e.translationY > Math.min(160, tall.value * 0.3) || e.velocityY > 900) scheduleOnRN(onClose); pull.value = spring(0, SPRING.pour); },
  });
  // changement d’étape : le contenu se fond pendant que le verre prend sa nouvelle taille
  const swap = useSharedValue(1), last = useRef(step);
  useEffect(() => { if (last.current !== step) { last.current = step; swap.value = 0; swap.value = ease(1, 320); } }, [step, swap]);
  const stage = useAnimatedStyle(() => ({ opacity: swap.value, transform: [{ translateY: (1 - swap.value) * 14 }] }));

  return (
    <ToneContext.Provider value={tone}><GlassContext.Provider value={APP_GLASS}><PanelContext.Provider value><FingerContext.Provider value={null}>
      <View pointerEvents={visible ? 'auto' : 'none'} accessibilityViewIsModal style={[StyleSheet.absoluteFill, { zIndex: 30 }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(20, 44, 74, 0.20)' }, back]}><Pressable accessibilityLabel="Fermer" style={{ flex: 1 }} onPress={onClose} /></Animated.View>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, shade]}><Drops shapes={shapes} milk={0.58} blur={14} /></Animated.View>
        <Animated.View style={[{ position: 'absolute', overflow: 'hidden' }, clip]}>
          <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, width: W }, inside]}>
            <GestureDetector gesture={pan}>
              <View onLayout={(e) => setHead(e.nativeEvent.layout.height)} style={{ paddingTop: 9, paddingHorizontal: S.edge - 2, paddingBottom: 6 }}>
                <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 4, backgroundColor: 'rgba(23,42,64,0.22)', marginBottom: title ? 9 : 4 }} />
                {title ? <Row style={{ justifyContent: 'space-between', gap: 10 }}>{onBack ? <IconButton name="back" label="Étape précédente" size={42} icon={19} onPress={onBack} /> : null}<View style={{ flex: 1 }}><T v="title" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 23, lineHeight: 30 }}>{title}</T>{sub ? <T v="small" style={{ marginTop: 1, color: C.ink }}>{sub}</T> : null}</View><IconButton name="close" label="Fermer la fiche" size={42} icon={18} onPress={onClose} /></Row> : null}
              </View>
            </GestureDetector>
            <Animated.View style={[{ flex: 1 }, stage]}>
              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flex: 1 }}><View onLayout={(e) => setBody(Math.ceil(e.nativeEvent.layout.height))} style={{ paddingHorizontal: S.edge - 2, paddingTop: 8, paddingBottom: footer ? 8 : 20 }}>{children}</View></ScrollView>
              {footer ? <View onLayout={(e) => setFoot(Math.ceil(e.nativeEvent.layout.height))} style={{ paddingHorizontal: S.edge - 6, paddingTop: 8, paddingBottom: 16 }}>{footer}</View> : null}
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </View>
    </FingerContext.Provider></PanelContext.Provider></GlassContext.Provider></ToneContext.Provider>
  );
}
/** Demande de confirmation pour ce qui ne s’annule pas. */
export function Confirm({ visible, title, text, action, onConfirm, onClose }: { visible: boolean; title: string; text: string; action: string; onConfirm: () => void; onClose: () => void }) {
  return <Sheet visible={visible} onClose={onClose} title={title} footer={<View style={{ gap: 8 }}><Button label={action} onPress={onConfirm} /><Button label="Annuler" kind="plain" height={48} onPress={onClose} /></View>}><T>{text}</T></Sheet>;
}
