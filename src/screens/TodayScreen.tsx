import React, { useEffect, useMemo, useState } from 'react';
import { LayoutAnimation, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F, S } from '../theme';
import { Screen, useData } from '../components/layout';
import { Btn, Glass, Row, Sheet, T, tap, success, useNow } from '../components/ui';
import { AnimRing, CheckBubble, Press, Pulse, Rise } from '../components/anim';
import { Icon } from '../components/Icon';
import { ModeSheet, PostponeSheet, SleepSheet } from '../components/sheets';
import { JournalSheet } from '../components/JournalSheet';
import { HabitGuideSheet, StepGuideSheet } from '../components/GuideSheet';
import { useStore } from '../store';
import { DayStep, adventDay, adventState, greeting, habitsFor, logFor, momentOf, nextAction, plannedSleep, pointsBalance, recordOf, sceneOfMoment, sleepStatus, sportFor, stepsFor } from '../lib/logic';
import { addDays, dateKey, daysUntilChristmas, fmtDuration, longDate, nowMin, toMin, weekdayOf } from '../lib/time';
import { MODE_LABEL } from '../data/defaults';
import { ADVENT, POINTS } from '../data/advent';
import { tipOfDay } from '../data/visage';
import { editUrl } from '../lib/sheetSync';
import { useNav } from '../nav';
import { Habit, SkinType } from '../types';
import { boxingPlan, daysToFight } from '../lib/boxing';
import { Dots } from '../components/boxing';
import { SKIN_LABEL, skinTipOfDay } from '../data/visage';
import { Challenge, DIFF_LABEL } from '../data/advent';
import { Animated, Easing } from 'react-native';

const KIND_ICON: Record<string, string> = {
  wake: 'sun', water: 'drop', warmup: 'bolt', sport: 'sport', care: 'sparkle', meal: 'bowl', commute: 'flag', school: 'book', work: 'edit', prep: 'bag2', winddown: 'moon', sleep: 'bed', other: 'sparkle',
};

/* Titre de section numéroté : l’écran se lit de haut en bas. */
function Step({ n, title, right }: { n: number; title: string; right?: React.ReactNode }) {
  return (
    <Row style={styles.stepHead}>
      <View style={styles.num}><Text style={styles.numTxt}>{n}</Text></View>
      <T v="h2" style={{ flex: 1, fontSize: 20 }}>{title}</T>
      {right}
    </Row>
  );
}

export default function TodayScreen() {
  const now = useNow();
  const data = useData();
  const nav = useNav();
  const toggleStep = useStore((s) => s.toggleStep);
  const toggleHabit = useStore((s) => s.toggleHabit);
  const updateLog = useStore((s) => s.updateLog);
  const setRestInstead = useStore((s) => s.setRestInstead);
  const setSettings = useStore((s) => s.setSettings);
  const setCheckin = useStore((s) => s.setCheckin);
  const openAdvent = useStore((s) => s.openAdvent);
  const completeAdvent = useStore((s) => s.completeAdvent);
  const undoAdvent = useStore((s) => s.undoAdvent);

  const key = dateKey(now);
  const steps = useMemo(() => stepsFor(data, now), [data, now]);
  const next = nextAction(steps, now);
  const tomorrowFirst = useMemo(() => stepsFor(data, addDays(now, 1))[0], [data, now]);
  const sport = sportFor(data, now);
  const habits = habitsFor(data, now);
  const log = logFor(data, key);
  const sleep = sleepStatus(data, now);
  const planned = plannedSleep(data, now);
  const tonight = plannedSleep(data, addDays(now, 1));
  const g = greeting(data.settings.name, now);
  const xmas = daysUntilChristmas(now);
  const moment = momentOf(now);
  const dayRecord = useMemo(() => recordOf(data, key), [data, key]);
  const yesterday = useMemo(() => recordOf(data, dateKey(addDays(now, -1))), [data, now]);
  const score = dayRecord?.score ?? null;
  const aDay = adventDay(now);
  const challenge = aDay ? ADVENT.find((c) => c.day === aDay)! : null;
  const pts = pointsBalance(data);
  const missed = aDay ? ADVENT.filter((c) => c.day < aDay && !data.advent[c.day]) : [];
  const missedPts = missed.reduce((a, c) => a + Math.round(POINTS[c.diff] / 2), 0);
  const ahead = aDay ? ADVENT.filter((c) => c.day >= aDay && !data.advent[c.day]) : [];
  const aheadPts = ahead.reduce((a, c) => a + POINTS[c.diff], 0);
  const tDay = adventDay(addDays(now, 1));
  const tomorrowChallenge = tDay ? ADVENT.find((c) => c.day === tDay) : null;
  const tip = tipOfDay(now);
  const daysToAdvent = now.getMonth() < 11 ? Math.ceil((new Date(now.getFullYear(), 11, 1).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000) : 0;

  const [postponeStep, setPostponeStep] = useState<DayStep | null>(null);
  const [sleepOpen, setSleepOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const [guideHabit, setGuideHabit] = useState<Habit | null>(null);
  const [guideStep, setGuideStep] = useState<DayStep | null>(null);
  const [morningOpen, setMorningOpen] = useState(false);
  const [skinOpen, setSkinOpen] = useState(false);
  const plan = useMemo(() => boxingPlan(data, now), [data, now]);
  const fightIn = daysToFight(data, now);
  const check = data.boxing.checkins[key];
  const boxDone = data.boxing.sessions.find((x) => x.date === key);
  const skin: SkinType = data.settings.skinType ?? 'mixte';
  const skinTip = skinTipOfDay(now, skin);
  const faceFixed = data.habits.filter((h) => h.id === 'h-cleanse' || h.id === 'h-spf');
  const grid = habits.filter((h) => h.id !== 'h-cleanse' && h.id !== 'h-spf');
  const gridDone = grid.filter((h) => log.habits[h.id]).length;

  // Première ouverture de la journée après 4 h : la fenêtre « Ta nuit » s'ouvre seule.
  const afterFour = now.getHours() >= 4;
  useEffect(() => {
    if (!afterFour || data.settings.lastMorning === key) return;
    setSettings({ lastMorning: key });
    if (!log.sleep) { setMorningOpen(true); setSleepOpen(true); }
  }, [afterFour, key]); // eslint-disable-line react-hooks/exhaustive-deps

  const stepsDone = steps.filter((s) => s.done).length;
  const habitsDone = habits.filter((h) => log.habits[h.id]).length;
  const visage = habits.filter((h) => h.group === 'visage');
  const others = habits.filter((h) => h.group !== 'visage');
  const othersTodo = others.filter((h) => !log.habits[h.id]);
  const othersDone = others.filter((h) => log.habits[h.id]);
  const visageDone = visage.filter((h) => log.habits[h.id]).length;
  const tired = sleep.status === 'short' || sleep.status === 'veryShort';
  const morningSportAhead = sport.planned?.slot === 'morning' && sport.mode !== 'weekend' && nowMin(now) < toMin('09:00');
  const nextIdx = next ? steps.findIndex((s) => s.id === next.id) : steps.length;
  const upcoming = steps.slice(nextIdx + 1, nextIdx + 5);
  const needPhoto = data.face.photos.length === 0 || (weekdayOf(now) === 6 && !data.face.photos.some((p) => p.date === key));
  const initials = (data.settings.name || 'A').slice(0, 1).toUpperCase();
  const workoutDone = data.workouts.some((w) => w.date === key);

  const toggle = (h: Habit) => {
    LayoutAnimation.configureNext(LayoutAnimation.create(260, 'easeInEaseOut', 'opacity'));
    tap();
    toggleHabit(key, h.id);
  };

  return (
    <Screen
      title="Aujourd’hui"
      scene={sceneOfMoment(moment)}
      heroHeight={300}
      hero={
        <View style={{ flex: 1, justifyContent: 'space-between' }}>
          <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
            <Press onPress={() => { tap(); setModeOpen(true); }} style={styles.pill} scaleTo={0.94}>
              <View style={[styles.modeDot, { backgroundColor: sport.mode === 'intense' ? C.berry : sport.mode === 'weekend' ? C.sage : C.champagne }]} />
              <T v="label" style={{ fontSize: 13 }}>Mode {MODE_LABEL[sport.mode]}</T>
              <Icon name="chevron" size={12} color={C.ivory50} />
            </Press>
            <Press onPress={() => nav.navigate('Profile')} style={styles.avatar} scaleTo={0.9} accessibilityLabel="Profil">
              <Text style={{ fontFamily: F.semi, fontSize: 17, color: C.ink }}>{initials}</Text>
            </Press>
          </Row>
          <Rise>
            <Row style={{ gap: 8 }}>
              <T v="eyebrow" style={{ color: C.ivory70 }}>{longDate(now)}</T>
              <View style={styles.xmas}>
                <Icon name="star" size={10} color={C.ivory} stroke={2} />
                <Text style={styles.xmasTxt}>{xmas === 0 ? 'Joyeux Noël' : `J-${xmas}`}</Text>
              </View>
            </Row>
            <T v="display" style={{ marginTop: 8, fontSize: 36, lineHeight: 40 }}>{g.hello}</T>
          </Rise>
        </View>
      }
    >
      {/* Aujourd’hui en chiffres : les anneaux se remplissent au fil de la journée */}
      <Rise delay={20}>
        <Glass blur strong style={{ paddingVertical: S.md }}>
          <T v="eyebrow" style={{ marginBottom: 12 }}>Aujourd’hui en chiffres</T>
          <Row style={{ justifyContent: 'space-between' }}>
            <Stat ratio={steps.length ? stepsDone / steps.length : 0} tone="garnet" value={`${stepsDone}/${steps.length}`} label="Journée" sub="étapes faites" onPress={() => nav.navigate('Tabs', { screen: 'Routines' })} />
            <Stat ratio={habits.length ? habitsDone / habits.length : 0} tone="gold" value={`${habitsDone}/${habits.length}`} label="Habitudes" sub="cochées" delay={100} onPress={() => nav.navigate('Tabs', { screen: 'Habits' })} />
            <Stat ratio={plan.ready.score / 100} tone="sage" value={`${plan.ready.score}`} label="Forme" sub={plan.ready.label.toLowerCase()} delay={200} onPress={() => nav.navigate('Tabs', { screen: 'Sport' })} />
          </Row>
        </Glass>
      </Rise>

      {/* 1 — Sommeil */}
      <Step n={1} title="Ton sommeil" />
      <Rise delay={40}>
        <Glass blur strong onPress={() => setSleepOpen(true)}>
          {log.sleep ? (
            <Row style={{ gap: 14 }}>
              <View style={styles.bigIc}><Icon name="bed" size={22} color={C.champagne} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.time}>{fmtDuration(sleep.minutes)}</Text>
                <T v="small">{log.sleep.bed} → {log.sleep.wake} · {sleep.minutes >= data.settings.sleepTargetH * 60 ? 'objectif atteint' : `objectif ${String(data.settings.sleepTargetH).replace('.', ',')} h`}</T>
              </View>
              <Icon name="edit" size={16} color={C.ivory50} />
            </Row>
          ) : (
            <>
              <T v="h3">Comment as-tu dormi ?</T>
              <Row style={{ gap: 10, marginTop: 12 }}>
                <View style={styles.sleepPill}><T v="eyebrow">Couché à</T><T v="h3" style={{ color: C.ivory50 }}>{planned.bed}</T></View>
                <View style={styles.sleepPill}><T v="eyebrow">Réveillé à</T><T v="h3" style={{ color: C.ivory50 }}>{planned.wake}</T></View>
              </Row>
              <T v="small" style={{ marginTop: 10, color: C.champagne }}>Touche pour renseigner · ta prépa boxe s’adapte à ta nuit</T>
            </>
          )}
        </Glass>
      </Rise>

      {/* 2 — Défi du jour */}
      <Step n={2} title="Défi du jour" right={<Pressable onPress={() => nav.navigate('Advent')} hitSlop={8}><T v="small" style={{ color: C.champagne }}>{pts.balance} pts · calendrier</T></Pressable>} />
      <AdventDoor
        challenge={challenge}
        opened={!!(challenge && (data.adventOpened[challenge.day] || data.advent[challenge.day]))}
        done={!!(challenge && data.advent[challenge.day])}
        tomorrow={tomorrowChallenge?.title}
        daysToAdvent={daysToAdvent}
        onOpen={() => challenge && openAdvent(challenge.day)}
        onDone={() => { if (challenge) { completeAdvent(challenge.day, key, false); success(); } }}
        onUndo={() => challenge && undoAdvent(challenge.day)}
      />
      {missed.length > 0 && (
        <Press onPress={() => nav.navigate('Advent')} scaleTo={0.97} style={{ marginTop: 10 }}>
          <View style={styles.comeback}>
            <View style={{ flex: 1 }}>
              <T v="eyebrow" style={{ color: C.champagne }}>Remontada</T>
              <T v="label" style={{ marginTop: 2 }}>{missed.length} défi{missed.length > 1 ? 's' : ''} en retard · encore +{missedPts} pts à récupérer</T>
              <T v="small" style={{ marginTop: 2 }}>Et {ahead.length} défis devant toi : {aheadPts} pts possibles. Rien n’est joué.</T>
            </View>
            <Icon name="chevron" size={16} color={C.ivory50} />
          </View>
        </Press>
      )}
      {tomorrowChallenge?.eve && (
        <Glass style={{ marginTop: 10, borderWidth: 1, borderColor: 'rgba(217,84,95,0.45)' }}>
          <Row style={{ gap: 12, alignItems: 'flex-start' }}>
            <View style={[styles.ic, { backgroundColor: C.garnetSoft }]}><Icon name="moon" size={17} color={C.berry} /></View>
            <View style={{ flex: 1 }}>
              <T v="eyebrow" style={{ color: C.berry }}>Demain · {tomorrowChallenge.title}</T>
              <T v="h3" style={{ marginTop: 2 }}>Au lit à {tomorrowChallenge.eve.bed}, réveil {tomorrowChallenge.eve.wake}</T>
              <T v="small" style={{ marginTop: 4 }}>Mets ton alarme et prépare tes affaires ce soir. Rappels à 20:00 et 30 min avant le coucher.</T>
            </View>
          </Row>
        </Glass>
      )}

      {/* 3 — Road to Boxing */}
      <Step n={3} title="Road to Boxing" right={<T v="small" style={{ color: C.berry }}>{fightIn > 0 ? `J-${fightIn}` : 'Jour J'}</T>} />
      <Glass>
        <Pressable onPress={() => nav.navigate('Tabs', { screen: 'Sport' })}>
          <Row style={{ gap: 14 }}>
            <AnimRing ratio={plan.ready.score / 100} size={64} stroke={6} tone={plan.ready.score >= 60 ? 'sage' : plan.ready.score >= 40 ? 'gold' : 'garnet'}>
              <Text style={{ fontFamily: F.bold, fontSize: 18, color: C.ivory }}>{plan.ready.score}</Text>
            </AnimRing>
            <View style={{ flex: 1 }}>
              <T v="eyebrow" style={{ color: C.berry }}>Forme : {plan.ready.label}</T>
              <T v="h2" style={{ fontSize: 21, marginTop: 2 }}>{plan.session.title}</T>
              <T v="small" numberOfLines={2} style={{ marginTop: 2 }}>{plan.why}</T>
            </View>
          </Row>
          <View style={{ marginTop: 12, gap: 6 }}>
            {plan.session.blocks.filter((b) => b.min > 0).map((b, i) => (
              <Row key={i} style={{ gap: 8 }}>
                <View style={styles.bDot} />
                <T v="label" style={{ flex: 1, fontSize: 14 }} numberOfLines={1}>{b.title}</T>
                <T v="small">{b.min} min</T>
              </Row>
            ))}
          </View>
        </Pressable>
        {!check && (
          <View style={styles.checkBox}>
            <T v="label" style={{ fontSize: 13, marginBottom: 8 }}>Ton énergie aujourd’hui ?</T>
            <Dots value={undefined} onChange={(n) => setCheckin(key, { energy: n })} tone={C.champagne} labels={['Vide', 'À fond']} />
          </View>
        )}
        {boxDone ? (
          <Row style={{ gap: 10, marginTop: S.md }}>
            <Icon name="check" size={18} color={C.sage} stroke={2.4} />
            <T v="label" style={{ color: C.sage, flex: 1 }}>Faite · effort {boxDone.effort}/10</T>
          </Row>
        ) : (
          <Btn label="Voir la séance" icon="play" style={{ marginTop: S.md }} onPress={() => nav.navigate('Tabs', { screen: 'Sport' })} />
        )}
        <Btn label="Ma muscu : noter ma séance" icon="sport" kind="ghost" style={{ marginTop: 8 }} onPress={() => nav.navigate('Training')} />
      </Glass>

      {/* 4 — Face Care */}
      <Step n={4} title="Face Care" right={<Pressable onPress={() => setSkinOpen(true)} hitSlop={8}><T v="small" style={{ color: C.champagne }}>Peau {SKIN_LABEL[skin].toLowerCase()}</T></Pressable>} />
      <Glass style={{ paddingVertical: 4 }}>
        {faceFixed.map((h, i) => (
          <HabitRow key={h.id} h={h} on={!!log.habits[h.id]} first={i === 0} onToggle={() => toggle(h)} onOpen={() => setGuideHabit(h)} />
        ))}
        <Pressable onPress={() => { tap(); toggleHabit(key, 'x-facetip'); }} style={[styles.row, styles.sep, { alignItems: 'flex-start', paddingVertical: 12 }]}>
          <CheckBubble on={!!log.habits['x-facetip']} icon="sparkle" size={34} onPress={() => { tap(); toggleHabit(key, 'x-facetip'); }} />
          <View style={{ flex: 1 }}>
            <T v="eyebrow" style={{ color: C.berry }}>Conseil du jour</T>
            <T v="body" style={{ color: C.ivory, marginTop: 2, opacity: log.habits['x-facetip'] ? 0.5 : 1 }}>{skinTip}</T>
          </View>
        </Pressable>
      </Glass>

      {/* 5 — Habitudes */}
      <Step n={5} title="Mes habitudes" right={<Pressable onPress={() => nav.navigate('Tabs', { screen: 'Habits' })} hitSlop={8}><T v="small" style={{ color: C.champagne }}>{gridDone}/{grid.length}</T></Pressable>} />
      <Glass style={{ paddingVertical: S.md }}>
        <View style={styles.grid}>
          {grid.map((h) => {
            const on = !!log.habits[h.id];
            return (
              <Pressable key={h.id} style={styles.cell} onPress={() => toggle(h)} onLongPress={() => setGuideHabit(h)} delayLongPress={300}>
                <CheckBubble on={on} icon={h.icon} size={44} onPress={() => toggle(h)} />
                <Text style={[styles.cellTxt, on && { color: C.ivory50 }]} numberOfLines={2}>{h.title}</Text>
              </Pressable>
            );
          })}
        </View>
        <T v="small" style={{ textAlign: 'center', marginTop: 6, fontSize: 11 }}>Appui long : comment faire</T>
      </Glass>

      {/* 6 — Ta journée */}
      <Step n={6} title="Ta journée" right={<Pressable onPress={() => nav.navigate('Tabs', { screen: 'Routines' })} hitSlop={8}><T v="small" style={{ color: C.champagne }}>Tout voir</T></Pressable>} />
      <Glass style={{ paddingVertical: 6 }}>
        {next ? (
          <Pressable onPress={() => setGuideStep(next)} style={[styles.row, { paddingVertical: 12 }]}>
            <View style={{ flex: 1 }}>
              <T v="eyebrow" style={{ color: C.champagne }}>Maintenant · {next.time}</T>
              <T v="h3" numberOfLines={1} style={{ marginTop: 2 }}>{next.title}</T>
            </View>
            <Btn small label="Fait" icon="check" onPress={() => { LayoutAnimation.easeInEaseOut(); toggleStep(key, next.id); success(); }} />
          </Pressable>
        ) : (
          <T v="body" style={{ paddingVertical: 12 }}>{tomorrowFirst ? `Journée bouclée. Demain, tout commence à ${tomorrowFirst.time}.` : 'Journée bouclée.'}</T>
        )}
        {upcoming.slice(0, 3).map((s) => (
          <Pressable key={s.id} onPress={() => setGuideStep(s)} style={[styles.row, styles.sep]}>
            <Text style={styles.rowTime}>{s.time}</Text>
            <T v="label" style={{ flex: 1, opacity: s.done ? 0.45 : 1 }} numberOfLines={1}>{s.title}</T>
            <CheckBubble on={s.done} icon={KIND_ICON[s.kind]} size={30} onPress={() => { LayoutAnimation.easeInEaseOut(); toggleStep(key, s.id); }} />
          </Pressable>
        ))}
      </Glass>
      <Row style={{ gap: 10, marginTop: 10 }}>
        <Press onPress={() => nav.navigate('Food')} style={styles.link}><Icon name="bowl" size={17} color={C.champagne} /><T v="label" style={{ fontSize: 14 }}>Repas</T></Press>
        <Press onPress={() => nav.navigate('Notifications')} style={styles.link}><Icon name="bell" size={17} color={C.champagne} /><T v="label" style={{ fontSize: 14 }}>Rappels</T></Press>
        <Press onPress={() => nav.navigate('Widgets')} style={styles.link}><Icon name="sparkle" size={17} color={C.champagne} /><T v="label" style={{ fontSize: 14 }}>Widgets</T></Press>
      </Row>

      <Sheet visible={skinOpen} onClose={() => setSkinOpen(false)} title="Ton type de peau">
        <T v="small" style={{ marginBottom: 10 }}>Le conseil du jour s’adapte. Si tu hésites : brillance sur tout le visage = grasse, seulement front et nez = mixte, tiraillements = sèche, rougeurs faciles = sensible.</T>
        {(Object.keys(SKIN_LABEL) as SkinType[]).map((k) => (
          <Pressable key={k} onPress={() => { tap(); setSettings({ skinType: k }); setSkinOpen(false); }} style={[styles.row, styles.sep]}>
            <T v="label" style={{ flex: 1 }}>{SKIN_LABEL[k]}</T>
            {skin === k && <Icon name="check" size={18} color={C.champagne} stroke={2.4} />}
          </Pressable>
        ))}
      </Sheet>
      <PostponeSheet visible={!!postponeStep} step={postponeStep} day={key} onClose={() => setPostponeStep(null)} />
      <SleepSheet visible={sleepOpen} morning={morningOpen} onClose={() => { setSleepOpen(false); setMorningOpen(false); }} day={key} plannedBed={planned.bed} plannedWake={planned.wake} />
      <HabitGuideSheet habit={guideHabit} day={key} onClose={() => setGuideHabit(null)} />
      <StepGuideSheet step={guideStep} day={key} onClose={() => setGuideStep(null)} onPostpone={(st) => setTimeout(() => setPostponeStep(st), 350)} />
      <ModeSheet visible={modeOpen} onClose={() => setModeOpen(false)} />
      <JournalSheet visible={journalOpen} onClose={() => setJournalOpen(false)} day={key} dayLabel={longDate(now)} />
    </Screen>
  );
}

function Stat({ ratio, tone, value, label, sub, onPress, delay }: { ratio: number; tone: 'gold' | 'garnet' | 'sage'; value: string; label: string; sub: string; onPress: () => void; delay?: number }) {
  return (
    <Press onPress={onPress} style={{ flex: 1, alignItems: 'center' }} scaleTo={0.94}>
      <AnimRing ratio={ratio} size={78} stroke={7} tone={tone} delay={delay}>
        <Text style={{ fontFamily: F.bold, fontSize: 17, color: C.ivory, letterSpacing: -0.4, fontVariant: ['tabular-nums'] }}>{value}</Text>
      </AnimRing>
      <T v="label" style={{ marginTop: 8, fontSize: 14 }}>{label}</T>
      <T v="small" style={{ fontSize: 12 }}>{sub}</T>
    </Press>
  );
}

/* Rond = cocher · ligne = fiche « comment faire » */
function HabitRow({ h, on, first, onToggle, onOpen }: { h: Habit; on: boolean; first?: boolean; onToggle: () => void; onOpen: () => void }) {
  return (
    <Pressable onPress={onOpen} style={[styles.row, !first && styles.sep]}>
      <CheckBubble on={on} icon={h.icon} size={34} onPress={onToggle} />
      <T v="label" style={{ flex: 1, opacity: on ? 0.5 : 1, textDecorationLine: on ? 'line-through' : 'none' }} numberOfLines={2}>{h.title}</T>
      <Icon name="chevron" size={14} color={C.ivory30} />
    </Pressable>
  );
}

/* Une vraie case de calendrier de l'Avent : fermée, elle se retourne quand on la touche. */
function AdventDoor({ challenge, opened, done, tomorrow, daysToAdvent, onOpen, onDone, onUndo }: { challenge: Challenge | null; opened: boolean; done: boolean; tomorrow?: string; daysToAdvent: number; onOpen: () => void; onDone: () => void; onUndo: () => void }) {
  const flip = React.useRef(new Animated.Value(opened ? 1 : 0)).current;
  const [face, setFace] = useState(opened);
  React.useEffect(() => { if (opened && !face) { flip.setValue(1); setFace(true); } }, [opened]); // eslint-disable-line react-hooks/exhaustive-deps
  const open = () => {
    success();
    Animated.timing(flip, { toValue: 0.5, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
      setFace(true);
      onOpen();
      Animated.spring(flip, { toValue: 1, useNativeDriver: true, friction: 7, tension: 60 }).start();
    });
  };
  const rotateY = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '90deg', '0deg'] });
  if (!challenge) {
    return (
      <Glass><T v="h3">{daysToAdvent > 0 ? `Le calendrier ouvre dans ${daysToAdvent} jour${daysToAdvent > 1 ? 's' : ''}.` : 'Le calendrier de l’Avent est terminé. Joyeux Noël.'}</T></Glass>
    );
  }
  return (
    <Animated.View style={{ transform: [{ perspective: 1000 }, { rotateY }] }}>
      {!face ? (
        <Pressable onPress={open}>
          <LinearGradient colors={['#7A1E2E', '#4A1020', '#22080F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.door}>
            <View style={styles.doorFrame}>
              <Icon name="star" size={18} color={C.champagne} stroke={1.8} />
              <Text style={styles.doorNum}>{challenge.day}</Text>
              <T v="eyebrow" style={{ color: C.champagne }}>Décembre</T>
              <T v="small" style={{ marginTop: 14, color: '#F3B4B9' }}>Touche pour ouvrir la case du jour</T>
            </View>
          </LinearGradient>
        </Pressable>
      ) : (
        <LinearGradient colors={done ? ['#3A3426', '#1C1A14'] : ['#3A1220', '#1A0A12']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.doorOpen}>
          <Row style={{ gap: 12 }}>
            <View style={[styles.doorIc, done && { backgroundColor: C.champagne }]}>
              <Icon name={done ? 'check' : challenge.icon} size={22} color={done ? C.ink : C.ivory} stroke={done ? 2.4 : 1.8} />
            </View>
            <View style={{ flex: 1 }}>
              <T v="eyebrow" style={{ color: '#F3B4B9' }}>{challenge.day} déc. · {DIFF_LABEL[challenge.diff]} · {POINTS[challenge.diff]} pts</T>
              <T v="h2" style={{ fontSize: 22, marginTop: 2 }}>{challenge.title}</T>
            </View>
          </Row>
          <T v="body" style={{ color: C.ivory, marginTop: 12 }}>{challenge.desc}</T>
          <View style={styles.goal}>
            <Icon name="flag" size={15} color={C.champagne} />
            <T v="small" style={{ flex: 1, color: C.ivory }}><Text style={{ fontFamily: F.semi }}>Réussi si : </Text>{challenge.goal}</T>
          </View>
          {done ? (
            <Row style={{ gap: 10, marginTop: S.md }}>
              <T v="label" style={{ flex: 1, color: C.champagne }}>Défi réussi. Fier de toi.</T>
              <Pressable onPress={onUndo} hitSlop={8}><T v="small">Annuler</T></Pressable>
            </Row>
          ) : (
            <Btn label="Défi réussi" icon="check" style={{ marginTop: S.md }} onPress={onDone} />
          )}
          {tomorrow && <T v="small" style={{ marginTop: 12, color: C.ivory50 }}>Demain : {tomorrow}</T>}
        </LinearGradient>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  comeback: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: S.md, borderRadius: 22, backgroundColor: C.glass, borderWidth: 1, borderColor: 'rgba(210,188,144,0.3)' },
  sleepPill: { flex: 1, backgroundColor: C.fill, borderRadius: 16, padding: 12, gap: 4 },
  bDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.berry },
  checkBox: { marginTop: S.md, padding: 12, borderRadius: 16, backgroundColor: C.fill },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  cell: { width: '25%', alignItems: 'center', gap: 6, paddingHorizontal: 2 },
  cellTxt: { fontFamily: F.medium, fontSize: 11, lineHeight: 13, color: C.ivory, textAlign: 'center' },
  door: { borderRadius: 28, padding: 10, borderWidth: 1.5, borderColor: 'rgba(210,188,144,0.55)', overflow: 'hidden' },
  doorFrame: { borderRadius: 20, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(210,188,144,0.4)', alignItems: 'center', paddingVertical: 26, zIndex: 2 },
  doorNum: { fontFamily: F.display, fontSize: 88, lineHeight: 112, color: C.ivory, marginTop: 2, marginBottom: 2 },
  doorOpen: { borderRadius: 28, padding: S.md + 2, borderWidth: 1, borderColor: 'rgba(210,188,144,0.35)' },
  doorIc: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.garnet, borderWidth: 1.5, borderColor: C.berry, alignItems: 'center', justifyContent: 'center' },
  goal: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: 'rgba(210,188,144,0.1)' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(30,30,36,0.6)', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  modeDot: { width: 8, height: 8, borderRadius: 4 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: C.champagne },
  xmas: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.garnet, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  xmasTxt: { fontFamily: F.semi, fontSize: 11, color: C.ivory },
  stepHead: { gap: 10, marginTop: S.xl, marginBottom: 12, paddingHorizontal: 2 },
  num: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.champagne, alignItems: 'center', justifyContent: 'center' },
  numTxt: { fontFamily: F.bold, fontSize: 13, color: C.ink },
  ic: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.champagneSoft, alignItems: 'center', justifyContent: 'center' },
  bigIc: { width: 50, height: 50, borderRadius: 25, backgroundColor: C.champagneSoft, alignItems: 'center', justifyContent: 'center' },
  time: { fontFamily: F.bold, fontSize: 28, lineHeight: 32, color: C.ivory, letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  inlineLink: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, minHeight: 52 },
  rowTime: { fontFamily: F.semi, fontSize: 14, color: C.champagne, width: 46, fontVariant: ['tabular-nums'] },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.separator },
  doneToggle: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 13 },
  tile: { flex: 1, borderRadius: 24, padding: 15, minHeight: 138 },
  tileBall: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  tileInner: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.garnet, borderWidth: 1.5, borderColor: C.berry, alignItems: 'center', justifyContent: 'center' },
  tileEyebrowRed: { color: '#F3B4B9', marginTop: 12 },
  link: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 999, paddingVertical: 13, backgroundColor: C.glass },
});
