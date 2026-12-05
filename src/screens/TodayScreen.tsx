import React, { useEffect, useMemo, useState } from 'react';
import { LayoutAnimation, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F, S } from '../theme';
import { Screen, useData } from '../components/layout';
import { Btn, Glass, Row, T, tap, success, useNow } from '../components/ui';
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
import { Habit } from '../types';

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
      {/* Aujourd’hui en chiffres */}
      <Rise delay={40}>
        <Glass blur strong style={{ paddingVertical: S.md }}>
          <T v="eyebrow" style={{ marginBottom: 12 }}>Aujourd’hui en chiffres</T>
          <Row style={{ justifyContent: 'space-between' }}>
            <Stat ratio={steps.length ? stepsDone / steps.length : 0} tone="garnet" value={`${stepsDone}/${steps.length}`} label="Étapes" sub="de ta journée" onPress={() => nav.navigate('Tabs', { screen: 'Routines' })} />
            <Stat ratio={habits.length ? habitsDone / habits.length : 0} tone="gold" value={`${habitsDone}/${habits.length}`} label="Habitudes" sub="cochées" delay={100} onPress={() => nav.navigate('Tabs', { screen: 'Habits' })} />
            <Stat
              ratio={(score ?? yesterday?.score ?? 0) / 100}
              tone="sage"
              value={score !== null ? `${score}%` : yesterday ? `${yesterday.score}%` : '—'}
              label={score !== null ? 'Note' : 'Note d’hier'}
              sub={score !== null ? 'du jour' : 'du Sheet'}
              delay={200}
              onPress={() => nav.navigate('Tabs', { screen: 'Stats' })}
            />
          </Row>
        </Glass>
      </Rise>

      {/* Alertes, seulement quand elles comptent */}
      {tired && sport.planned && !log.restInstead && (
        <Glass style={{ marginTop: S.md, borderColor: 'rgba(217,84,95,0.4)', borderWidth: 1 }}>
          <Row style={{ gap: 10 }}>
            <Icon name="moon" size={20} color={C.berry} />
            <T v="h3" style={{ flex: 1 }}>Nuit courte · {fmtDuration(sleep.minutes)}</T>
          </Row>
          <T v="body" style={{ marginTop: 6 }}>Aujourd’hui, le repos est le meilleur entraînement.</T>
          <Row style={{ gap: 8, marginTop: S.md, flexWrap: 'wrap' }}>
            <Btn small label="Remplacer par du repos" icon="moon" onPress={() => setRestInstead(key, true, sport.planned?.title)} />
            {sport.planned.slot === 'morning' && !log.busyMorning && <Btn small kind="ghost" label="Version express" onPress={() => updateLog(key, (l) => ({ ...l, busyMorning: true }))} />}
          </Row>
        </Glass>
      )}
      {!log.sleep && moment === 'dawn' && (
        <Glass style={{ marginTop: S.md }} onPress={() => setSleepOpen(true)}>
          <Row style={{ gap: 12 }}>
            <View style={styles.ic}><Icon name="bed" size={18} color={C.champagne} /></View>
            <T v="h3" style={{ flex: 1 }}>Comment as-tu dormi ?</T>
            <Icon name="chevron" size={16} color={C.ivory50} />
          </Row>
        </Glass>
      )}

      {/* 1 — Maintenant */}
      <Step n={1} title="Maintenant" right={next?.postponed ? <T v="small">reportée</T> : undefined} />
      <Rise delay={80}>
        <Glass>
          {next ? (
            <>
              <Row style={{ gap: 14 }}>
                <View style={styles.bigIc}><Icon name={KIND_ICON[next.kind]} size={24} color={C.champagne} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.time}>{next.time}</Text>
                  <T v="h3" numberOfLines={2}>{next.title}</T>
                </View>
              </Row>
              <Pressable onPress={() => setGuideStep(next)} hitSlop={6}>
                <T v="body" style={{ marginTop: 10 }} numberOfLines={3}>{next.desc}</T>
                <Row style={{ gap: 4, marginTop: 6 }}>
                  <T v="small" style={{ color: C.champagne }}>Comment faire</T>
                  <Icon name="chevron" size={12} color={C.champagne} />
                </Row>
              </Pressable>
              <Row style={{ gap: 10, marginTop: S.md }}>
                <Btn label="Fait" icon="check" style={{ flex: 1 }} onPress={() => { LayoutAnimation.easeInEaseOut(); toggleStep(key, next.id); success(); }} />
                <Btn label="Reporter" icon="snooze" kind="ghost" style={{ flex: 1 }} onPress={() => setPostponeStep(next)} />
              </Row>
              {morningSportAhead && (
                <Pressable onPress={() => updateLog(key, (l) => ({ ...l, busyMorning: !l.busyMorning }))} style={styles.inlineLink}>
                  <Icon name="clock" size={15} color={log.busyMorning ? C.berry : C.champagne} />
                  <T v="small" style={{ color: log.busyMorning ? C.berry : C.champagne }}>{log.busyMorning ? 'Matin chargé : séance express (toucher pour annuler)' : 'Matin chargé ? Raccourcir la séance'}</T>
                </Pressable>
              )}
            </>
          ) : (
            <>
              <T v="h2">Journée bouclée.</T>
              <T v="body" style={{ marginTop: 4 }}>{tomorrowFirst ? `Demain, tout commence à ${tomorrowFirst.time}.` : 'Repose-toi.'}</T>
            </>
          )}
        </Glass>
      </Rise>

      {/* 2 — Habitudes à faire */}
      <Step n={2} title="À faire aujourd’hui" right={<T v="small" style={{ color: C.champagne }}>{othersTodo.length ? `${othersTodo.length} restantes` : 'Tout est fait'}</T>} />
      <Glass style={{ paddingVertical: 4 }}>
        {othersTodo.length === 0 && (
          <Row style={{ gap: 10, paddingVertical: 14 }}>
            <Icon name="check" size={18} color={C.sage} stroke={2.4} />
            <T v="label" style={{ color: C.sage }}>Toutes tes habitudes sont cochées.</T>
          </Row>
        )}
        {othersTodo.map((h, i) => (
          <HabitRow key={h.id} h={h} on={false} first={i === 0} onToggle={() => toggle(h)} onOpen={() => setGuideHabit(h)} />
        ))}
        {othersDone.length > 0 && (
          <Pressable onPress={() => { LayoutAnimation.easeInEaseOut(); setShowDone(!showDone); }} style={[styles.doneToggle, othersTodo.length > 0 && styles.sep]}>
            <Icon name="check" size={14} color={C.sage} stroke={2.4} />
            <T v="small" style={{ flex: 1, color: C.sage }}>{othersDone.length} déjà faite{othersDone.length > 1 ? 's' : ''}</T>
            <T v="small" style={{ color: C.ivory50 }}>{showDone ? 'Masquer' : 'Voir'}</T>
          </Pressable>
        )}
        {showDone && othersDone.map((h) => <HabitRow key={h.id} h={h} on onToggle={() => toggle(h)} onOpen={() => setGuideHabit(h)} />)}
      </Glass>

      {/* 3 — Visage du jour */}
      <Step n={3} title="Visage du jour" right={<T v="small" style={{ color: C.champagne }}>{visageDone}/{visage.length}</T>} />
      <Glass>
        <Pressable onPress={() => nav.navigate('Tabs', { screen: 'Habits', params: { segment: 'visage' } })}>
          <Row style={{ gap: 12, alignItems: 'flex-start' }}>
            <View style={[styles.ic, { backgroundColor: C.garnetSoft }]}><Icon name="sparkle" size={17} color={C.berry} /></View>
            <View style={{ flex: 1 }}>
              <T v="eyebrow" style={{ color: C.berry }}>Conseil du jour · {tip.goal}</T>
              <T v="body" style={{ color: C.ivory, marginTop: 4 }}>{tip.text}</T>
            </View>
          </Row>
        </Pressable>
        <View style={[styles.sep, { marginTop: 14 }]} />
        {visage.map((h, i) => (
          <HabitRow key={h.id} h={h} on={!!log.habits[h.id]} first={i === 0} onToggle={() => toggle(h)} onOpen={() => setGuideHabit(h)} />
        ))}
        {needPhoto && (
          <Pressable onPress={() => nav.navigate('Tabs', { screen: 'Habits', params: { segment: 'visage' } })} style={[styles.doneToggle, styles.sep]}>
            <Icon name="image" size={15} color={C.champagne} />
            <T v="small" style={{ flex: 1, color: C.champagne }}>{data.face.photos.length === 0 ? 'Prendre ta photo de départ' : 'Photo de la semaine à prendre'}</T>
            <Icon name="chevron" size={14} color={C.ivory50} />
          </Pressable>
        )}
      </Glass>

      {/* 4 — La suite */}
      <Step n={4} title="La suite" right={<Pressable onPress={() => nav.navigate('Tabs', { screen: 'Routines' })} hitSlop={8}><T v="small" style={{ color: C.champagne }}>Tout voir</T></Pressable>} />
      <Glass style={{ paddingVertical: 6 }}>
        {upcoming.length === 0 && <T v="body" style={{ paddingVertical: 12 }}>Plus rien après. Belle journée.</T>}
        {upcoming.map((s, i) => (
          <Pressable key={s.id} onPress={() => setGuideStep(s)} style={[styles.row, i > 0 && styles.sep]}>
            <Text style={styles.rowTime}>{s.time}</Text>
            <T v="label" style={{ flex: 1, opacity: s.done ? 0.45 : 1 }} numberOfLines={1}>{s.title}</T>
            <CheckBubble on={s.done} icon={KIND_ICON[s.kind]} size={30} onPress={() => { LayoutAnimation.easeInEaseOut(); toggleStep(key, s.id); }} />
          </Pressable>
        ))}
      </Glass>

      {/* 5 — En un coup d’œil */}
      <Step n={5} title="En un coup d’œil" />
      <Row style={{ gap: 10, alignItems: 'stretch' }}>
        <Press onPress={() => nav.navigate('Advent')} scaleTo={0.96} style={{ flex: 1 }}>
          <LinearGradient colors={['#5A1726', '#2A0D18', '#120A16']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.tile}>
            <View style={styles.tileBall}>
              {challenge && adventState(data, challenge.day, now) === 'today' && <Pulse size={40} color={C.berry} />}
              <View style={[styles.tileInner, challenge && data.advent[challenge.day] ? { backgroundColor: C.champagne } : null]}>
                {challenge && data.advent[challenge.day] ? <Icon name="check" size={18} color={C.ink} stroke={2.4} /> : aDay ? <Text style={{ fontFamily: F.display, fontSize: 20, color: C.ivory }}>{aDay}</Text> : <Icon name="gift" size={18} color={C.ivory} />}
              </View>
            </View>
            <T v="eyebrow" style={styles.tileEyebrowRed}>{challenge ? `Avent · ${POINTS[challenge.diff]} pts` : 'Avent'}</T>
            <T v="h3" numberOfLines={2}>{challenge ? challenge.title : daysToAdvent > 0 ? `Ouvre dans ${daysToAdvent} j` : `${pts.balance} points`}</T>
            {tomorrowChallenge && <T v="small" style={{ color: '#F3B4B9', marginTop: 4 }} numberOfLines={2}>Demain : {tomorrowChallenge.title}</T>}
          </LinearGradient>
        </Press>
        <Tile
          icon={workoutDone ? 'check' : sport.session ? 'play' : 'moon'}
          iconBg={workoutDone ? C.sage : undefined}
          eyebrow={`Sport${sport.session ? ` · ${sport.session.durationMin} min` : ''}`}
          title={sport.session ? sport.session.title : log.restInstead ? 'Repos choisi' : 'Repos'}
          onPress={() => (sport.session && !workoutDone ? nav.navigate('Workout', { sessionId: sport.session.id, day: key }) : nav.navigate('Tabs', { screen: 'Sport' }))}
        />
      </Row>
      <Row style={{ gap: 10, alignItems: 'stretch', marginTop: 10 }}>
        <Tile icon="bed" eyebrow={`Ce soir · ${fmtDuration(tonight.inBedMin)}`} title={`${tonight.bed} → ${tonight.wake}`} sub={log.sleep ? `Nuit : ${fmtDuration(sleep.minutes)}` : 'Noter ma nuit'} onPress={() => setSleepOpen(true)} />
        <Tile
          icon="chart"
          eyebrow="Note du jour"
          title={score !== null ? `${score}%` : 'À remplir'}
          sub={score !== null ? 'Lue dans le Sheet' : 'Ouvrir le Sheet'}
          onPress={() => (score !== null ? nav.navigate('Tabs', { screen: 'Stats' }) : Linking.openURL(editUrl(data.settings.sheetId)))}
          onLongPress={() => setJournalOpen(true)}
        />
      </Row>
      <Row style={{ gap: 10, marginTop: 10 }}>
        <Press onPress={() => nav.navigate('Food')} style={styles.link}><Icon name="bowl" size={17} color={C.champagne} /><T v="label" style={{ fontSize: 14 }}>Repas</T></Press>
        <Press onPress={() => nav.navigate('Notifications')} style={styles.link}><Icon name="bell" size={17} color={C.champagne} /><T v="label" style={{ fontSize: 14 }}>Rappels</T></Press>
        <Press onPress={() => nav.navigate('Widgets')} style={styles.link}><Icon name="sparkle" size={17} color={C.champagne} /><T v="label" style={{ fontSize: 14 }}>Widgets</T></Press>
      </Row>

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

function Tile({ icon, iconBg, eyebrow, title, sub, onPress, onLongPress }: { icon: string; iconBg?: string; eyebrow: string; title: string; sub?: string; onPress: () => void; onLongPress?: () => void }) {
  return (
    <Press onPress={onPress} onLongPress={onLongPress} scaleTo={0.96} style={{ flex: 1 }}>
      <View style={[styles.tile, { backgroundColor: C.glass }]}>
        <View style={[styles.tileInner, { backgroundColor: iconBg ?? C.champagneSoft, borderWidth: 0 }]}>
          <Icon name={icon} size={18} color={iconBg ? C.ink : C.champagne} stroke={2} />
        </View>
        <T v="eyebrow" style={{ marginTop: 12 }} numberOfLines={1}>{eyebrow}</T>
        <T v="h3" style={{ marginTop: 2 }} numberOfLines={2}>{title}</T>
        {sub ? <T v="small" numberOfLines={1}>{sub}</T> : null}
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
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
