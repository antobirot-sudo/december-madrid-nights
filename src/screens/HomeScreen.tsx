import React, { useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F, TONES } from '../theme';
import { TabPage, useData } from '../components/layout';
import { Btn, Glass, Row, T, useNow } from '../components/ui';
import { Press } from '../components/anim';
import { Icon } from '../components/Icon';
import { CalendarSheet } from '../components/controls';
import { SleepSheet } from '../components/sheets';
import { WaterSheet, pour } from '../components/water';
import { useNav } from '../nav';
import { engine } from '../signal/engine';
import { haptic } from '../lib/haptics';
import { planFor, planTitle, sleepOf, waterOf, workoutsOn, minutesOf } from '../lib/nival';
import { addDays, dateKey, fmtDuration, longDate, parseKey } from '../lib/time';

export const liters = (ml: number) => `${(ml / 1000).toFixed(2).replace('.', ',').replace(/0$/, '')} L`;

export default function HomeScreen() {
  const data = useData(), nav = useNav(), now = useNow(), today = dateKey(now);
  const { height } = useWindowDimensions();
  const [day, setDay] = useState(today), [cal, setCal] = useState(false), [sleepOpen, setSleepOpen] = useState(false), [water, setWater] = useState(false);
  const shift = useRef(new Animated.Value(0)).current, dayRef = useRef(day); dayRef.current = day;
  // minuit : si l’appli affichait aujourd’hui, elle passe au nouveau jour
  const prev = useRef(today); useEffect(() => { if (prev.current !== today) { if (dayRef.current === prev.current) setDay(today); prev.current = today; } }, [today]);
  useEffect(() => { engine.setHour(now.getHours()); }, [now.getHours()]); // eslint-disable-line react-hooks/exhaustive-deps
  const move = (n: number) => { const k = dateKey(addDays(parseKey(dayRef.current), n)); if (k > dateKey(new Date())) { haptic.error(); return false; } haptic.tick(); setDay(k); return true; };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
    onPanResponderMove: (_, g) => shift.setValue(g.dx * 0.5),
    onPanResponderRelease: (_, g) => { const dir = g.dx < 0 ? 1 : -1; if (Math.abs(g.dx) > 50 && move(dir)) shift.setValue(dir * 46); Animated.spring(shift, { toValue: 0, damping: 18, stiffness: 220, mass: 0.7, useNativeDriver: true }).start(); },
    onPanResponderTerminate: () => Animated.spring(shift, { toValue: 0, damping: 18, stiffness: 220, mass: 0.7, useNativeDriver: true }).start(),
  })).current;

  const isToday = day === today, d = parseKey(day), plan = planFor(data, d), done = workoutsOn(data, day), sl = sleepOf(data, day), ml = waterOf(data, day);
  const h = now.getHours(), hello = h >= 18 || h < 5 ? 'Bonsoir' : 'Bonjour';
  const first = data.containers[1] ?? data.containers[0] ?? { ml: 250, label: 'Verre' };
  const title = done.length ? done.map((w) => w.title).join(' + ') : planTitle(plan);
  const slide = { opacity: shift.interpolate({ inputRange: [-120, 0, 120], outputRange: [0.25, 1, 0.25], extrapolate: 'clamp' }), transform: [{ translateX: shift }] };
  return (
    <TabPage route="Home" tone="home" scene="home" titleNode={
      <View {...pan.panHandlers}>
        <Text style={s.hello} accessibilityRole="header">{hello},{'\n'}{data.settings.name || 'toi'}</Text>
        <Animated.View style={slide}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${longDate(d)}. Ouvrir le calendrier`} accessibilityHint="Glisse à droite pour les jours précédents" hitSlop={10} onPress={() => { haptic.value(); setCal(true); }} style={{ alignSelf: 'flex-start', paddingVertical: 6 }}>
            <Row style={{ gap: 7 }}><Text style={s.date}>{isToday ? longDate(d) : `${longDate(d)}`}</Text>{!isToday && <View style={s.past}><Text style={s.pastTxt}>jour passé</Text></View>}</Row>
          </Pressable>
        </Animated.View>
      </View>}>
      <View {...pan.panHandlers} style={{ flexGrow: 1, minHeight: Math.max(170, height * 0.255) }} />
      <Animated.View style={slide}>
        <Press scaleTo={0.985} accessibilityLabel="Ouvrir l’activité du jour" onPress={() => { haptic.value(); nav.navigate('Session', { date: day }); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 8, borderRadius: 26 }}>
          <View style={{ flex: 1 }}>
            <T v="eyebrow" style={{ color: C.text }}>{done.length ? (isToday ? 'Fait aujourd’hui' : 'Fait ce jour-là') : isToday ? 'Aujourd’hui' : 'Prévu ce jour-là'}</T>
            <Text style={[s.plan, title.length > 22 && { fontSize: 24, lineHeight: 29 }]} numberOfLines={2}>{title}</Text>
            {done.length ? <T v="small">{fmtDuration(minutesOf(done))}{done[0].rpe ? ` · intensité ${done[0].rpe}/10` : ''}</T> : plan.extra ? <T v="small" numberOfLines={1}>{plan.extra}</T> : null}
          </View>
          <View style={s.go}><LinearGradient colors={TONES.home.grad} style={StyleSheet.absoluteFill} /><Text style={s.goTxt}>↗</Text></View>
        </Press>
        <Row style={{ gap: 12, marginTop: 14 }}>
          <Glass style={s.card} onPress={() => setSleepOpen(true)} label={sl ? `Sommeil, ${fmtDuration(sl.minutes)}` : 'Sommeil non noté'}>
            <Row style={{ gap: 8 }}><Icon name="moon" size={19} color={C.text} stroke={1.6} /><Text style={s.cl}>Sommeil</Text></Row>
            <Text style={sl ? s.cv : s.ce}>{sl ? fmtDuration(sl.minutes) : 'Noter'}</Text>
          </Glass>
          <Glass style={s.card} onPress={() => nav.navigate('Tabs', { screen: 'Health', params: { tab: 'eau' } })} label={`Eau, ${liters(ml)}`}>
            <Row style={{ gap: 8 }}><Icon name="drop" size={19} color={C.text} stroke={1.6} /><Text style={s.cl}>Eau</Text></Row>
            <Text style={s.cv}>{liters(ml)}</Text>
          </Glass>
          <Press scaleTo={0.88} accessibilityLabel={`Ajouter ${first.ml} millilitres. Appui long pour choisir`} hitSlop={8} onPress={() => pour(first.ml, first.label, day)} onLongPress={() => { haptic.long(); setWater(true); }} style={s.add}><LinearGradient colors={TONES.home.grad} style={StyleSheet.absoluteFill} /><Icon name="plus" size={20} color={C.text} stroke={1.9} /></Press>
        </Row>
        <Btn label="Noter une activité" trailing="arrow" style={{ marginTop: 14 }} onPress={() => nav.navigate('Tabs', { screen: 'Sport', params: {} })} />
      </Animated.View>
      <CalendarSheet visible={cal} value={day} onClose={() => setCal(false)} onPick={setDay} max={today} marks={(k) => ({ sport: workoutsOn(data, k).length > 0, sleep: !!sleepOf(data, k), water: waterOf(data, k) > 0 })} />
      <SleepSheet visible={sleepOpen} date={day} onClose={() => setSleepOpen(false)} />
      <WaterSheet visible={water} date={day} onClose={() => setWater(false)} />
    </TabPage>
  );
}
const s = StyleSheet.create({
  hello: { fontFamily: F.display, fontSize: 36, lineHeight: 39, color: C.text, letterSpacing: -0.7 },
  date: { fontFamily: F.medium, fontSize: 17, color: C.text }, past: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: C.fillStrong }, pastTxt: { fontFamily: F.semi, fontSize: 11.5, color: C.text2 },
  plan: { fontFamily: F.display, fontSize: 30, lineHeight: 35, color: C.text, letterSpacing: -0.5, marginTop: 3 },
  go: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 1, borderColor: TONES.home.rim, backgroundColor: 'rgba(20,8,15,0.7)' }, goTxt: { fontSize: 25, color: C.text, marginTop: -3 },
  card: { flex: 1, minHeight: 82, paddingVertical: 13, paddingHorizontal: 15, justifyContent: 'space-between' },
  cl: { fontFamily: F.medium, fontSize: 14.5, color: C.text }, cv: { fontFamily: F.displayLight, fontSize: 25, color: C.text, letterSpacing: -0.4, marginTop: 5 }, ce: { fontFamily: F.displayLight, fontSize: 21, color: C.text2, marginTop: 7 },
  add: { position: 'absolute', right: 10, bottom: 10, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 1, borderColor: TONES.home.rim, backgroundColor: 'rgba(30,12,22,0.85)' },
});
