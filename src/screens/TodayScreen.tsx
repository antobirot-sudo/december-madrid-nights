import React, { useMemo, useState } from 'react';
import { LayoutAnimation, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F, S } from '../theme';
import { Screen, useData } from '../components/layout';
import { Btn, Glass, Row, SectionTitle, T, tap, success, useNow, IconBtn } from '../components/ui';
import { ActivityRings, CheckBubble, Press, Pulse, Rise } from '../components/anim';
import { Linking } from 'react-native';
import { editUrl } from '../lib/sheetSync';
import { Icon } from '../components/Icon';
import { ModeSheet, PostponeSheet, SleepSheet } from '../components/sheets';
import { JournalSheet } from '../components/JournalSheet';
import { useStore } from '../store';
import { DayStep, adventDay, adventState, greeting, habitsFor, logFor, momentOf, nextAction, plannedSleep, pointsBalance, recordOf, sceneOfMoment, sleepStatus, sportFor, stepsFor } from '../lib/logic';
import { addDays, dateKey, daysUntilChristmas, fmtDuration, longDate, nowMin, toMin } from '../lib/time';
import { MODE_LABEL } from '../data/defaults';
import { ADVENT, DIFF_LABEL, POINTS } from '../data/advent';
import { useNav } from '../nav';

const KIND_ICON: Record<string, string> = {
  wake: 'sun', water: 'drop', warmup: 'bolt', sport: 'sport', care: 'sparkle', meal: 'bowl', commute: 'flag', school: 'book', work: 'edit', prep: 'bag2', winddown: 'moon', sleep: 'bed', other: 'sparkle',
};

export default function TodayScreen() {
  const now = useNow();
  const data = useData();
  const nav = useNav();
  const toggleStep = useStore((s) => s.toggleStep);
  const toggleHabit = useStore((s) => s.toggleHabit);
  const updateLog = useStore((s) => s.updateLog);
  const setRestInstead = useStore((s) => s.setRestInstead);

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
  const faceDone = data.face.goals.filter((g) => g.status === 'done').length;
  const GROUP_ORDER = { visage: 0, vie: 1, travail: 2 } as const;
  const orderedHabits = [...habits].sort((a, b) => GROUP_ORDER[a.group ?? 'vie'] - GROUP_ORDER[b.group ?? 'vie']);
  const daysToAdvent = now.getMonth() < 11 ? Math.ceil((new Date(now.getFullYear(), 11, 1).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000) : 0;

  const [postponeStep, setPostponeStep] = useState<DayStep | null>(null);
  const [sleepOpen, setSleepOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const done = steps.filter((s) => s.done).length;
  const habitsDone = habits.filter((h) => log.habits[h.id]).length;
  const tired = sleep.status === 'short' || sleep.status === 'veryShort';
  const morningSportAhead = sport.planned?.slot === 'morning' && sport.mode !== 'weekend' && nowMin(now) < toMin('09:00');
  const nextIdx = next ? steps.findIndex((s) => s.id === next.id) : steps.length;
  const start = Math.max(0, Math.min(nextIdx - 1, steps.length - 5));
  const visible = showAll ? steps : steps.slice(start, start + 5);
  const initials = (data.settings.name || 'A').slice(0, 1).toUpperCase();

  return (
    <Screen
      scene={sceneOfMoment(moment)}
      heroHeight={360}
      hero={
        <View style={{ flex: 1, justifyContent: 'space-between' }}>
          <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
            <Press onPress={() => { tap(); setModeOpen(true); }} style={styles.pill} scaleTo={0.94}>
              <View style={[styles.modeDot, { backgroundColor: sport.mode === 'intense' ? C.berry : sport.mode === 'weekend' ? C.sage : C.champagne }]} />
              <T v="label" style={{ fontSize: 12.5 }}>Mode {MODE_LABEL[sport.mode]}</T>
              <Icon name="chevron" size={12} color={C.ivory50} />
            </Press>
            <Press onPress={() => nav.navigate('Profile')} style={styles.avatar} scaleTo={0.9} accessibilityLabel="Profil">
              <Text style={{ fontFamily: F.semi, fontSize: 17, color: C.ink }}>{initials}</Text>
            </Press>
          </Row>
          <Rise>
            <Row style={{ gap: 8 }}>
              <T v="eyebrow">{longDate(now)}</T>
              <View style={styles.xmas}>
                <Icon name="star" size={10} color={C.ivory} stroke={2} />
                <Text style={styles.xmasTxt}>{xmas === 0 ? 'Joyeux Noël' : `J-${xmas} avant Noël`}</Text>
              </View>
            </Row>
            <T v="display" style={{ marginTop: 10, fontSize: 40, lineHeight: 44 }}>{g.hello}</T>
            <T v="italic" style={{ marginTop: 2 }}>{g.line}</T>
          </Rise>
        </View>
      }
    >
      {/* Ta journée en un coup d’œil : anneaux façon Apple Forme */}
      <Rise delay={60}>
        <Glass blur strong>
          <Row style={{ gap: S.lg }}>
            <ActivityRings
              rings={[
                { ratio: steps.length ? done / steps.length : 0, tone: 'garnet' },
                { ratio: habits.length ? habitsDone / habits.length : 0, tone: 'gold' },
                { ratio: (score ?? yesterday?.score ?? 0) / 100, tone: 'sage' },
              ]}
            />
            <View style={{ flex: 1, gap: 12 }}>
              <Legend color={C.berry} label="Routine" value={`${done}/${steps.length}`} onPress={() => { LayoutAnimation.easeInEaseOut(); setShowAll(true); }} />
              <Legend color={C.champagne} label="Habitudes" value={`${habitsDone}/${habits.length}`} onPress={() => nav.navigate('Tabs', { screen: 'Habits' })} />
              <Legend color={C.sage} label={score !== null ? 'Note du jour' : 'Note d’hier'} value={score !== null ? `${score}%` : yesterday ? `${yesterday.score}%` : '—'} onPress={() => nav.navigate('Tabs', { screen: 'Stats' })} />
            </View>
          </Row>
        </Glass>
      </Rise>

      {/* Prochaine action */}
      <Rise delay={120}>
        <Glass style={{ marginTop: S.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="eyebrow">Maintenant</T>
            {next?.postponed && <T v="small">reportée · prévu {next.originalTime}</T>}
          </Row>
          {next ? (
            <>
              <Row style={{ alignItems: 'center', gap: 14, marginTop: 10 }}>
                <View style={styles.nextIc}>
                  <Icon name={KIND_ICON[next.kind]} size={24} color={C.champagne} />
                </View>
                <View style={{ flex: 1 }}>
                  <T style={{ fontFamily: F.bold, fontSize: 30, lineHeight: 34, color: C.ivory, letterSpacing: -0.8, fontVariant: ['tabular-nums'] }}>{next.time}</T>
                  <T v="h3" numberOfLines={2}>{next.title}</T>
                </View>
              </Row>
              <T v="body" style={{ marginTop: 8 }}>{next.desc}</T>
              <Row style={{ gap: 10, marginTop: S.md }}>
                <Btn label="Fait" icon="check" style={{ flex: 1 }} onPress={() => { LayoutAnimation.easeInEaseOut(); toggleStep(key, next.id); success(); }} />
                <Btn label="Reporter" icon="snooze" kind="ghost" style={{ flex: 1 }} onPress={() => setPostponeStep(next)} />
              </Row>
            </>
          ) : (
            <>
              <T v="h2" style={{ marginTop: 10 }}>Journée bouclée.</T>
              <T v="body" style={{ marginTop: 4 }}>{tomorrowFirst ? `Demain, tout commence à ${tomorrowFirst.time}.` : 'Repose-toi.'}</T>
            </>
          )}
        </Glass>
      </Rise>

      {/* Alertes du moment */}
      {tired && sport.planned && !log.restInstead && (
        <Glass style={{ marginTop: S.md, borderColor: 'rgba(217,84,95,0.4)' }}>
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
            <View style={styles.smallIc}><Icon name="bed" size={18} color={C.champagne} /></View>
            <T v="h3" style={{ flex: 1 }}>Comment as-tu dormi ?</T>
            <Icon name="chevron" size={16} color={C.ivory50} />
          </Row>
        </Glass>
      )}
      {morningSportAhead && (
        <Press onPress={() => updateLog(key, (l) => ({ ...l, busyMorning: !l.busyMorning }))} style={[styles.busy, log.busyMorning && { backgroundColor: C.champagne }]}>
          <Icon name="clock" size={16} color={log.busyMorning ? C.ink : C.champagne} />
          <T v="label" style={{ color: log.busyMorning ? C.ink : C.ivory, flex: 1 }}>{log.busyMorning ? 'Matin chargé : séance express' : 'Matin chargé ?'}</T>
        </Press>
      )}

      {/* Avent + Visage, côte à côte */}
      <Rise delay={180}>
        <Row style={{ gap: 10, marginTop: S.md, alignItems: 'stretch' }}>
          <Press onPress={() => nav.navigate('Advent')} scaleTo={0.96} style={{ flex: 1 }}>
            <LinearGradient colors={['#5A1726', '#2A0D18', '#120A16']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.tile}>
              <View style={styles.tileBall}>
                {challenge && adventState(data, challenge.day, now) === 'today' && <Pulse size={46} color={C.berry} />}
                <View style={[styles.tileInner, challenge && data.advent[challenge.day] ? { backgroundColor: C.champagne } : null]}>
                  {challenge && data.advent[challenge.day] ? <Icon name="check" size={20} color={C.ink} stroke={2.4} /> : aDay ? <Text style={{ fontFamily: F.display, fontSize: 22, color: C.ivory }}>{aDay}</Text> : <Icon name="gift" size={20} color={C.ivory} />}
                </View>
              </View>
              <T v="eyebrow" style={{ color: '#F3B4B9', marginTop: 12 }}>{challenge ? `Avent · ${POINTS[challenge.diff]} pts` : 'Avent'}</T>
              <T v="h3" style={{ marginTop: 2 }} numberOfLines={2}>{challenge ? challenge.title : daysToAdvent > 0 ? `Ouvre dans ${daysToAdvent} j` : `${pts.balance} points`}</T>
            </LinearGradient>
          </Press>
          <Press onPress={() => nav.navigate('Tabs', { screen: 'Habits', params: { segment: 'visage' } })} scaleTo={0.96} style={{ flex: 1 }}>
            <View style={[styles.tile, { backgroundColor: C.glass }]}>
              <View style={[styles.tileInner, { backgroundColor: C.champagneSoft, borderWidth: 0 }]}>
                <Icon name="sparkle" size={20} color={C.champagne} />
              </View>
              <T v="eyebrow" style={{ marginTop: 12 }}>Visage · J-{xmas}</T>
              <T v="h3" style={{ marginTop: 2 }} numberOfLines={2}>
                {faceDone}/{data.face.goals.length} objectifs{data.face.photos.length === 0 ? ' · photo de départ' : ''}
              </T>
            </View>
          </Press>
        </Row>
      </Rise>

      {/* Note du jour : remplie dans le Google Sheet, lue par l’appli */}
      {(now.getHours() >= 18 || score !== null) && (
        <Glass style={{ marginTop: S.md }}>
          <Row style={{ gap: 12 }}>
            <View style={styles.smallIc}><Icon name="chart" size={18} color={C.champagne} /></View>
            <View style={{ flex: 1 }}>
              <T v="h3">{score !== null ? `Note du jour · ${score}%` : 'Note du jour'}</T>
              <T v="small">{score !== null ? 'Lue dans ton Google Sheet' : 'Remplis tes créneaux et ta note dans le Sheet'}</T>
            </View>
          </Row>
          {score === null && (
            <Row style={{ gap: 8, marginTop: S.md }}>
              <Btn small label="Ouvrir le Sheet" icon="edit" style={{ flex: 1 }} onPress={() => Linking.openURL(editUrl(data.settings.sheetId))} />
              <Btn small kind="ghost" label="Noter ici" onPress={() => setJournalOpen(true)} />
            </Row>
          )}
        </Glass>
      )}

      {/* Ma journée */}
      <SectionTitle
        eyebrow={`${done} sur ${steps.length} validées`}
        title="Ma journée"
        action={
          <Pressable onPress={() => { LayoutAnimation.easeInEaseOut(); setShowAll(!showAll); }} hitSlop={8}>
            <T v="small" style={{ color: C.champagne }}>{showAll ? 'Réduire' : 'Tout voir'}</T>
          </Pressable>
        }
      />
      <Glass style={{ paddingVertical: S.md }}>
        <View style={styles.rail} />
        {visible.map((s) => {
          const isNext = next?.id === s.id;
          return (
            <View key={s.id} style={styles.tlRow}>
              <CheckBubble on={s.done} icon={KIND_ICON[s.kind]} size={34} onPress={() => { LayoutAnimation.easeInEaseOut(); toggleStep(key, s.id); }} tone={isNext ? 'garnet' : 'gold'} />
              <Pressable style={{ flex: 1, opacity: s.done ? 0.45 : 1 }} onPress={() => setPostponeStep(s)}>
                <Row style={{ gap: 8 }}>
                  <T v="time" style={{ color: isNext ? C.berry : C.champagne }}>{s.time}</T>
                  {s.postponed && <Icon name="snooze" size={13} color={C.ivory50} />}
                </Row>
                <T v="h3" numberOfLines={1} style={{ textDecorationLine: s.done ? 'line-through' : 'none' }}>{s.title}</T>
              </Pressable>
              {s.notify && !s.done && <Icon name="bell" size={13} color={C.ivory30} />}
            </View>
          );
        })}
        {!showAll && steps.length > visible.length && (
          <Pressable onPress={() => { LayoutAnimation.easeInEaseOut(); setShowAll(true); }} style={{ alignItems: 'center', paddingTop: 4 }}>
            <T v="small" style={{ color: C.champagne }}>+ {steps.length - visible.length} autres étapes</T>
          </Pressable>
        )}
        <T v="small" style={{ textAlign: 'center', marginTop: 6, fontSize: 10.5 }}>Bulle = valider · texte = reporter</T>
      </Glass>

      {/* Sport + Sommeil, côte à côte */}
      <Row style={{ gap: 10, marginTop: S.xl, alignItems: 'stretch' }}>
        <Press onPress={() => (sport.session ? nav.navigate('Workout', { sessionId: sport.session.id, day: key }) : nav.navigate('Tabs', { screen: 'Sport' }))} scaleTo={0.96} style={{ flex: 1 }}>
          <View style={[styles.tile, { backgroundColor: C.glass }]}>
            <View style={[styles.tileInner, { backgroundColor: data.workouts.some((w) => w.date === key) ? C.sage : C.champagneSoft, borderWidth: 0 }]}>
              <Icon name={data.workouts.some((w) => w.date === key) ? 'check' : sport.session ? 'play' : 'moon'} size={18} color={data.workouts.some((w) => w.date === key) ? C.ink : C.champagne} stroke={2} />
            </View>
            <T v="eyebrow" style={{ marginTop: 12 }}>Sport{sport.session ? ` · ${sport.session.durationMin} min` : ''}</T>
            <T v="h3" style={{ marginTop: 2 }} numberOfLines={2}>{sport.session ? sport.session.title : log.restInstead ? 'Repos choisi' : 'Repos'}</T>
          </View>
        </Press>
        <Press onPress={() => setSleepOpen(true)} scaleTo={0.96} style={{ flex: 1 }}>
          <View style={[styles.tile, { backgroundColor: C.glass }]}>
            <View style={[styles.tileInner, { backgroundColor: C.champagneSoft, borderWidth: 0 }]}>
              <Icon name="bed" size={18} color={C.champagne} />
            </View>
            <T v="eyebrow" style={{ marginTop: 12 }}>Sommeil · {fmtDuration(tonight.inBedMin)}</T>
            <T v="h3" style={{ marginTop: 2 }}>{tonight.bed} → {tonight.wake}</T>
            <T v="small" numberOfLines={1}>{log.sleep ? `Nuit : ${fmtDuration(sleep.minutes)}` : 'Touche pour noter ta nuit'}</T>
          </View>
        </Press>
      </Row>

      {/* Habitudes en bulles */}
      <SectionTitle eyebrow={`${habitsDone} sur ${habits.length}`} title="Mes habitudes" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 4, paddingVertical: 4 }} style={{ marginHorizontal: -4 }}>
        {orderedHabits.map((h) => (
          <View key={h.id} style={{ width: 74, alignItems: 'center' }}>
            <CheckBubble on={!!log.habits[h.id]} icon={h.icon} size={58} onPress={() => { tap(); toggleHabit(key, h.id); }} />
            <T v="small" style={{ marginTop: 6, textAlign: 'center', fontSize: 10.5, lineHeight: 13 }} numberOfLines={2}>{h.title}</T>
          </View>
        ))}
      </ScrollView>

      <Row style={{ gap: 10, marginTop: S.xl }}>
        <Press onPress={() => nav.navigate('Food')} style={styles.link}><Icon name="bowl" size={18} color={C.champagne} /><T v="label">Alimentation</T></Press>
        <Press onPress={() => nav.navigate('Notifications')} style={styles.link}><Icon name="bell" size={18} color={C.champagne} /><T v="label">Rappels</T></Press>
        <Press onPress={() => nav.navigate('Widgets')} style={styles.link}><Icon name="sparkle" size={18} color={C.champagne} /><T v="label">Widgets</T></Press>
      </Row>

      <PostponeSheet visible={!!postponeStep} step={postponeStep} day={key} onClose={() => setPostponeStep(null)} />
      <SleepSheet visible={sleepOpen} onClose={() => setSleepOpen(false)} day={key} plannedBed={planned.bed} plannedWake={planned.wake} />
      <ModeSheet visible={modeOpen} onClose={() => setModeOpen(false)} />
      <JournalSheet visible={journalOpen} onClose={() => setJournalOpen(false)} day={key} dayLabel={longDate(now)} />
    </Screen>
  );
}

function Legend({ color, label, value, onPress }: { color: string; label: string; value: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={6}>
      <T v="small" style={{ color: C.label2 }}>{label}</T>
      <Text style={{ fontFamily: F.bold, fontSize: 22, color, letterSpacing: -0.5, fontVariant: ['tabular-nums'] }}>{value}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(30,30,36,0.6)', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  modeDot: { width: 8, height: 8, borderRadius: 4 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: C.champagne },
  xmas: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.garnet, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  xmasTxt: { fontFamily: F.semi, fontSize: 10.5, color: C.ivory, letterSpacing: 0.4 },
  nextIc: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.champagneSoft, alignItems: 'center', justifyContent: 'center' },
  smallIc: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.champagneSoft, alignItems: 'center', justifyContent: 'center' },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: S.md, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: C.glass },
  tile: { flex: 1, borderRadius: 26, padding: 16, minHeight: 150 },
  tileBall: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  tileInner: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.garnet, borderWidth: 1.5, borderColor: C.berry, alignItems: 'center', justifyContent: 'center' },
  adventBall: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  adventInner: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.garnet, borderWidth: 1.5, borderColor: C.berry, alignItems: 'center', justifyContent: 'center' },
  rail: { position: 'absolute', left: S.lg + 16, top: 30, bottom: 44, width: 2, borderRadius: 1, backgroundColor: C.ivory12 },
  tlRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 7 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  lastNight: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: S.md, paddingTop: S.md, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.ivory12 },
  link: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, paddingVertical: 14, backgroundColor: C.glass },
});
