import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, LayoutChangeEvent, Platform, StyleSheet, View } from 'react-native';
import { GLView } from 'expo-gl';
import { LinearGradient } from 'expo-linear-gradient';
import { engine } from './engine';
import { useStore } from '../store';

/* Le champ de particules : une seule toile, derrière toute l’interface. Les gestes la traversent sans être interceptés. */
export function FieldRoot({ children }: { children: React.ReactNode }) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const gl = useRef<any>(null);
  const st = useStore((s) => s.settings);

  useEffect(() => {
    let sys = false;
    const apply = () => { engine.reduce = sys || !!useStore.getState().settings.reduceMotion; };
    AccessibilityInfo.isReduceMotionEnabled().then((v) => { sys = !!v; apply(); }).catch(() => {});
    const a = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => { sys = v; apply(); });
    // en arrière-plan, plus rien ne tourne
    const b = AppState.addEventListener('change', (s) => { if (Platform.OS === 'web') return; if (s === 'active') engine.start(); else engine.stop(); });
    apply();
    return () => { a.remove(); b.remove(); };
  }, [st.reduceMotion]);
  useEffect(() => { engine.quality = st.quality ?? 'auto'; engine.eco = !!st.ecoMode; }, [st.quality, st.ecoMode]);
  useEffect(() => () => engine.detach(), []);

  const attach = useCallback((ctx: any, w: number, h: number) => { engine.attach(ctx, w, h); setFailed(engine.failed); }, []);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    if (w < 2 || h < 2) return;
    setSize((p) => { if (!p) return { w, h }; if (Math.abs(p.w - w) < 1 && Math.abs(p.h - h) < 1) return p; engine.resize(w, h); return { w, h }; });
  };
  return (
    <View
      style={styles.root}
      onLayout={onLayout}
      onTouchStart={(e) => engine.touch(e.nativeEvent.pageX, e.nativeEvent.pageY)}
      onTouchMove={(e) => engine.touch(e.nativeEvent.pageX, e.nativeEvent.pageY)}
      onTouchEnd={() => engine.release()}
      onTouchCancel={() => engine.release()}
    >
      <View style={StyleSheet.absoluteFill} pointerEvents="none" importantForAccessibility="no-hide-descendants">
        {failed ? <LinearGradient colors={['#000', '#1A0B22', '#000']} style={StyleSheet.absoluteFill} /> : size && <GLView style={StyleSheet.absoluteFill} msaaSamples={0} onContextCreate={(c) => { gl.current = c; attach(c, size.w, size.h); }} />}
      </View>
      {children}
    </View>
  );
}
const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: '#000' } });
