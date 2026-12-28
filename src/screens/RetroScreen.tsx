import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, S } from '../theme';
import { Btn, IconBtn, Row, T } from '../components/ui';
import { useData } from '../components/layout';
import { fmtShort } from '../components/repere';
import { DotText } from '../signal/DotText';
import { ToneProvider } from '../signal/tone';
import { engine } from '../signal/engine';
import type { SceneName } from '../signal/shapes';
import { haptic } from '../lib/haptics';
import { useNav } from '../nav';
import { retrospective, showValue, span } from '../lib/analysis';
import { MONTHS, dateKey, fmtDuration } from '../lib/time';

/* Rétrospective : une histoire en quelques écrans, uniquement avec ce qui a été enregistré. */
export default function RetroScreen() {
  const mode0 = (useRoute().params as { mode?: 'month' | 'year' } | undefined)?.mode ?? 'month', data = useData(), nav = useNav(), insets = useSafeAreaInsets(), { width: W } = useWindowDimensions();
  const [off, setOff] = useState(0), [ph, setPh] = useState(0), [page, setPage] = useState(0), sc = useRef<any>(null), x = useRef(new Animated.Value(0)).current;
  const now = new Date(), year = mode0 === 'year', y = year ? now.getFullYear() - off : new Date(now.getFullYear(), now.getMonth() - off, 1).getFullYear(), m = year ? 0 : new Date(now.getFullYear(), now.getMonth() - off, 1).getMonth();
  const label = year ? String(y) : `${MONTHS[m]} ${y}`;
  const r = useMemo(() => { const from = dateKey(new Date(y, m, 1)), end = year ? new Date(y, 11, 31) : new Date(y, m + 1, 0), to = dateKey(end > now ? now : end); return retrospective(data, span(from, to)); }, [data, y, m, year]); // eslint-disable-line react-hooks/exhaustive-deps
  const pages = useMemo(() => {
    const out: { scene: SceneName; eyebrow: string; big?: string; title: string; body?: string }[] = [{ scene: 'logo', eyebrow: year ? 'Ton année' : 'Ton mois', big: year ? String(y) : undefined, title: year ? 'Voici ce que tu as fait.' : label[0].toUpperCase() + label.slice(1), body: 'Glisse pour avancer.' }];
    if (!r.sport.sessions) { out.push({ scene: 'home', eyebrow: 'Sport', title: 'Aucune séance enregistrée', body: 'La page est libre pour la suite.' }); }
    else {
      out.push({ scene: 'home', eyebrow: 'Au total', big: String(r.sport.sessions), title: `séance${r.sport.sessions > 1 ? 's' : ''}, ${fmtDuration(r.sport.minutes)}`, body: `${r.sport.activeDays} jours actifs sur ${r.period.days}. Les jours de repos comptent aussi.` });
      const top = r.sport.share[0]; out.push({ scene: 'sport', eyebrow: 'Ton terrain', big: String(r.sport.share.length), title: `discipline${r.sport.share.length > 1 ? 's' : ''}, avec ${top.label.toLowerCase()} en tête`, body: `${top.count} séance${top.count > 1 ? 's' : ''}, ${fmtDuration(top.minutes)}.${r.fresh.length && r.fresh.length < r.sport.share.length ? ` Nouveau : ${r.fresh.join(', ')}.` : ''}` });
      if (r.streak > 1) out.push({ scene: 'evo', eyebrow: 'Ta plus belle série', big: String(r.streak), title: 'jours actifs d’affilée', body: r.topWeek ? `Semaine la plus dense : celle du ${fmtShort(r.topWeek[0])}, ${fmtDuration(r.topWeek[1])}.` : undefined });
      if (r.longest) out.push({ scene: 'home', eyebrow: 'Ta plus longue séance', big: String(Math.round(r.longest.durationSec / 60)), title: `minutes de ${(r.longest.sport ?? r.longest.title).toLowerCase()}`, body: `Le ${fmtShort(r.longest.date)}${r.longest.notes ? ` : ${r.longest.notes}` : ''}` });
    }
    if (r.records.length) out.push({ scene: 'evo', eyebrow: 'Records', big: String(r.records.length), title: r.records.length > 1 ? 'repères à leur meilleur niveau' : 'repère à son meilleur niveau', body: r.records.slice(0, 5).map((q) => `${q.def.name} : ${showValue(q.def, q.entry)}`).join('\n') });
    if (r.sleep.avg) out.push({ scene: 'moon', eyebrow: 'Tes nuits', big: `${Math.floor(r.sleep.avg / 60)}:${String(Math.round(r.sleep.avg % 60)).padStart(2, '0')}`, title: 'de sommeil en moyenne', body: `Sur ${r.sleep.nights} nuit${r.sleep.nights > 1 ? 's' : ''} notée${r.sleep.nights > 1 ? 's' : ''}.` });
    if (r.water.total) out.push({ scene: 'drop', eyebrow: 'Eau enregistrée', big: String(Math.round(r.water.total / 1000)), title: 'litres', body: `${r.water.days} jours notés.` });
    if (r.notes.length) out.push({ scene: 'calm', eyebrow: 'Souvenirs', title: 'Ce que tu avais écrit', body: r.notes.slice(-3).map((w) => `${fmtShort(w.date)} : ${w.notes}`).join('\n\n') });
    return out;
  }, [r, label, year, y]);
  const scene = pages[Math.min(page, pages.length - 1)].scene;
  useFocusEffect(useCallback(() => { engine.setScene(scene); engine.setScroll(0); engine.setFade(0.8); if (scene === 'drop') engine.setLevel(0.6); }, [scene]));
  const shift = (n: number) => { haptic.value(); setOff((o) => Math.max(0, o + n)); setPage(0); sc.current?.scrollTo({ x: 0, animated: false }); };
  return (
    <ToneProvider name="evo"><View style={{ flex: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 18 }}>
      <Row style={{ paddingHorizontal: S.lg, gap: 10 }}><IconBtn name="close" label="Fermer" size={18} onPress={() => nav.goBack()} style={s.round} /><View style={{ flex: 1 }} /><IconBtn name="back" label="Période précédente" size={18} onPress={() => shift(1)} style={s.round} /><T v="label">{label}</T><IconBtn name="chevron" label="Période suivante" size={18} color={off ? C.text : C.text3} onPress={() => shift(-1)} style={s.round} /></Row>
      <Animated.ScrollView onLayout={(e) => setPh(e.nativeEvent.layout.height)} ref={sc} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={16} onScroll={Animated.event([{ nativeEvent: { contentOffset: { x } } }], { useNativeDriver: true, listener: (e: any) => { const p = Math.round(e.nativeEvent.contentOffset.x / W); if (p !== page && p >= 0 && p < pages.length) { haptic.tick(); setPage(p); } } })} style={{ flex: 1 }}>
        {pages.map((p, i) => <Animated.View key={i} style={{ width: W, height: ph || undefined, paddingHorizontal: S.lg + 6, justifyContent: 'flex-end', paddingBottom: 122, opacity: x.interpolate({ inputRange: [(i - 1) * W, i * W, (i + 1) * W], outputRange: [0, 1, 0], extrapolate: 'clamp' }), transform: [{ translateX: x.interpolate({ inputRange: [(i - 1) * W, i * W, (i + 1) * W], outputRange: [60, 0, -60], extrapolate: 'clamp' }) }] }}><T v="eyebrow">{p.eyebrow}</T>{p.big ? <DotText text={p.big} size={92} style={{ marginTop: 14, marginLeft: -4 }} /> : null}<Text style={s.title}>{p.title}</Text>{p.body ? <Text style={s.body}>{p.body}</Text> : null}{i === pages.length - 1 && i > 0 ? <Btn label="Partager" kind="soft" icon="share" small style={{ marginTop: 22, alignSelf: 'flex-start' }} onPress={() => Share.share({ message: `NIVAL · ${label}\n${pages.slice(1).filter((q) => q.scene !== 'calm').map((q) => `${q.big ? `${q.big} ` : ''}${q.title}`).join('\n')}` }).catch(() => {})} /> : null}</Animated.View>)}
      </Animated.ScrollView>
      <Row style={{ justifyContent: 'center', gap: 7 }}>{pages.map((_, i) => <Pressable key={i} accessibilityLabel={`Page ${i + 1}`} hitSlop={6} onPress={() => sc.current?.scrollTo({ x: i * W, animated: true })} style={[s.dot, i === page && { width: 22, backgroundColor: '#FFC6E1' }]} />)}</Row>
    </View></ToneProvider>
  );
}
const s = StyleSheet.create({ round: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(24,18,28,0.8)' }, title: { fontFamily: F.display, fontSize: 32, lineHeight: 38, color: C.text, letterSpacing: -0.6, marginTop: 10 }, body: { fontFamily: F.medium, fontSize: 16.5, lineHeight: 24, color: C.text2, marginTop: 12 }, dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.fillStrong } });
