import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { C, F, S } from '../theme';
import { Screen, useData } from '../components/layout';
import { Btn, Chip, FadeIn, Glass, Ring, Row, SectionTitle, T, TimePill, tap, success, useNow, IconBtn } from '../components/ui';
import { Icon } from '../components/Icon';
import { ModeSheet, PostponeSheet, SleepSheet } from '../components/sheets';
import { useStore } from '../store';
import { DayStep, greeting, habitsFor, logFor, momentOf, nextAction, plannedSleep, sleepStatus, sportFor, stepsFor } from '../lib/logic';
import { addDays, dateKey, daysUntilChristmas, fmtDuration, longDate, nowMin, sleepDuration, toMin } from '../lib/time';
import { MODE_LABEL } from '../data/defaults';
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

  const [postponeStep, setPostponeStep] = useState<DayStep | null>(null);
  const [sleepOpen, setSleepOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);

  const habitsDone = habits.filter((h) => log.habits[h.id]).length;
  const tired = sleep.status === 'short' || sleep.status === 'veryShort';
  const morningSportAhead = sport.planned?.slot === 'morning' && sport.mode !== 'weekend' && nowMin(now) < toMin('09:00');

  return (
    <Screen
      scene={moment}
      heroHeight={400}
      hero={
        <View style={{ flex: 1, justifyContent: 'space-between' }}>
          <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
            <Pressable onPress={() => { tap(); setModeOpen(true); }} style={styles.modePill}>
              <View style={[styles.modeDot, { backgroundColor: sport.mode === 'intense' ? C.amber : sport.mode === 'weekend' ? C.sage : C.champagne }]} />
              <T v="label" style={{ fontSize: 12 }}>Mode {MODE_LABEL[sport.mode]}</T>
              <Icon name="chevron" size={12} color={C.ivory50} />
            </Pressable>
            <View style={styles.xmas}>
              <T style={{ fontFamily: F.display, fontSize: 20, color: C.champagne, lineHeight: 22 }}>{xmas === 0 ? '✦' : xmas}</T>
              <T v="eyebrow" style={{ fontSize: 8.5, letterSpacing: 1.6 }}>{xmas === 0 ? 'Noël' : xmas === 1 ? 'jour · Noël' : 'jours · Noël'}</T>
            </View>
          </Row>
          <FadeIn>
            <T v="eyebrow">{longDate(now)} · Madrid</T>
            <T v="display" style={{ marginTop: 8, fontSize: 42, lineHeight: 46 }}>{g.hello}</T>
            <T v="italic" style={{ marginTop: 4 }}>{g.line}</T>
          </FadeIn>
        </View>
      }
    >
      {/* A — Prochaine action */}
      <FadeIn delay={80}>
        <Glass blur strong style={{ padding: S.lg }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="eyebrow">Prochaine action</T>
            {next?.postponed && <T v="small">reportée · prévu {next.originalTime}</T>}
          </Row>
          {next ? (
            <>
              <Row style={{ alignItems: 'flex-end', gap: 14, marginTop: 10 }}>
                <T style={{ fontFamily: F.display, fontSize: 54, lineHeight: 56, color: C.ivory, fontVariant: ['tabular-nums'] }}>{next.time}</T>
                <View style={{ flex: 1, paddingBottom: 8 }}>
                  <T v="h2" style={{ fontSize: 22 }} numberOfLines={2}>{next.title}</T>
                </View>
              </Row>
              <T v="body" style={{ marginTop: 6 }}>{next.desc}</T>
              <Row style={{ gap: 10, marginTop: S.md }}>
                <Btn label="Valider" icon="check" style={{ flex: 1 }} onPress={() => { toggleStep(key, next.id); success(); }} />
                <Btn label="Reporter" icon="snooze" kind="ghost" style={{ flex: 1 }} onPress={() => setPostponeStep(next)} />
              </Row>
            </>
          ) : (
            <>
              <T v="h2" style={{ marginTop: 10 }}>Journée bouclée.</T>
              <T v="body" style={{ marginTop: 4 }}>
                {tomorrowFirst ? `Demain, tout commence à ${tomorrowFirst.time} — ${tomorrowFirst.title.toLowerCase()}.` : 'Repose-toi.'}
              </T>
            </>
          )}
        </Glass>
      </FadeIn>

      {/* Nuit courte : on protège la récupération */}
      {tired && sport.planned && !log.restInstead && (
        <FadeIn delay={120}>
          <Glass style={{ marginTop: S.md, borderColor: 'rgba(229,154,85,0.35)' }}>
            <Row style={{ gap: 10 }}>
              <Icon name="moon" size={20} color={C.amber} />
              <T v="h3" style={{ flex: 1 }}>Nuit courte · {fmtDuration(sleep.minutes)}</T>
            </Row>
            <T v="body" style={{ marginTop: 6 }}>
              Aujourd’hui, le repos est le meilleur entraînement. Une séance sur une nuit courte rapporte peu et fatigue beaucoup.
            </T>
            <Row style={{ gap: 8, marginTop: S.md, flexWrap: 'wrap' }}>
              <Btn small label="Remplacer par du repos" icon="moon" onPress={() => setRestInstead(key, true, sport.planned?.title)} />
              {sport.planned.slot === 'morning' && !log.busyMorning && <Btn small kind="ghost" label="Version express" onPress={() => updateLog(key, (l) => ({ ...l, busyMorning: true }))} />}
            </Row>
          </Glass>
        </FadeIn>
      )}

      {/* Question du matin */}
      {!log.sleep && moment === 'dawn' && (
        <Glass style={{ marginTop: S.md }} onPress={() => setSleepOpen(true)}>
          <Row style={{ gap: 12 }}>
            <Icon name="bed" color={C.champagne} />
            <View style={{ flex: 1 }}>
              <T v="h3">Comment as-tu dormi ?</T>
              <T v="small">Enregistre ta vraie heure de coucher et de réveil.</T>
            </View>
            <Icon name="chevron" size={16} color={C.ivory50} />
          </Row>
        </Glass>
      )}

      {morningSportAhead && (
        <Row style={{ marginTop: S.md, gap: 8 }}>
          <Chip label="Matin chargé" icon="clock" active={!!log.busyMorning} onPress={() => updateLog(key, (l) => ({ ...l, busyMorning: !l.busyMorning }))} />
          <T v="small" style={{ flex: 1 }}>{log.busyMorning ? 'Séance express, petit-déj et sommeil préservés.' : 'Raccourcit la séance si besoin.'}</T>
        </Row>
      )}

      {/* B — Ma journée */}
      <SectionTitle eyebrow={`${steps.filter((s) => s.done).length} / ${steps.length} validées`} title="Ma journée" />
      <Glass style={{ paddingVertical: S.md }}>
        {steps.map((s, i) => {
          const isNext = next?.id === s.id;
          const past = !s.done && toMin(s.time) < nowMin(now) - 20;
          return (
            <Pressable
              key={s.id}
              onPress={() => { tap(); toggleStep(key, s.id); }}
              onLongPress={() => setPostponeStep(s)}
              style={styles.tlRow}
            >
              <View style={styles.tlRail}>
                {i > 0 && <View style={[styles.tlLine, { top: 0, height: 18 }]} />}
                {i < steps.length - 1 && <View style={[styles.tlLine, { top: 18, bottom: 0 }]} />}
                <View style={[styles.tlDot, s.done && styles.tlDotDone, isNext && styles.tlDotNext]}>
                  {s.done ? <Icon name="check" size={12} color={C.ink} stroke={2.6} /> : <Icon name={KIND_ICON[s.kind]} size={12} color={isNext ? C.amber : C.ivory50} stroke={1.8} />}
                </View>
              </View>
              <View style={{ flex: 1, paddingBottom: 14, opacity: s.done ? 0.5 : past ? 0.6 : 1 }}>
                <Row style={{ gap: 8 }}>
                  <T v="time" style={{ color: isNext ? C.amber : C.champagne }}>{s.time}</T>
                  <T v="h3" style={{ flex: 1, textDecorationLine: s.done ? 'line-through' : 'none' }} numberOfLines={1}>{s.title}</T>
                  {s.postponed && <Icon name="snooze" size={14} color={C.ivory50} />}
                  {s.notify && !s.done && <Icon name="bell" size={13} color={C.ivory30} />}
                </Row>
                {isNext && <T v="small" style={{ marginTop: 2 }}>{s.desc}</T>}
              </View>
            </Pressable>
          );
        })}
        <T v="small" style={{ textAlign: 'center', marginTop: 2 }}>Touche pour valider · appui long pour reporter</T>
      </Glass>

      {/* C — Sport du jour */}
      <SectionTitle eyebrow="Sport du jour" title={sport.session ? sport.session.title : log.restInstead ? 'Repos choisi' : 'Récupération'} />
      <Glass onPress={sport.session ? () => nav.navigate('Workout', { sessionId: sport.session!.id, day: key }) : undefined}>
        {sport.session ? (
          <>
            <Row style={{ gap: 10 }}>
              <T v="time">{sport.session.durationMin} min</T>
              <T v="small">· {sport.session.focus}</T>
              {sport.session.optional && <T v="small">· facultatif</T>}
            </Row>
            <T v="body" style={{ marginTop: 6 }} numberOfLines={2}>{sport.session.exercises.map((e) => e.name).join(' · ')}</T>
            {data.workouts.some((w) => w.date === key) ? (
              <Row style={{ gap: 8, marginTop: S.md }}>
                <Icon name="check" size={16} color={C.sage} stroke={2.2} />
                <T v="label" style={{ color: C.sage }}>Séance enregistrée aujourd’hui</T>
              </Row>
            ) : (
              <Row style={{ gap: 10, marginTop: S.md }}>
                <Btn label="Commencer" icon="play" style={{ flex: 1 }} onPress={() => nav.navigate('Workout', { sessionId: sport.session!.id, day: key })} />
                <Btn label="Repos" icon="moon" kind="ghost" onPress={() => setRestInstead(key, true, sport.planned?.title)} />
              </Row>
            )}
          </>
        ) : (
          <>
            <T v="body">
              {log.restInstead
                ? 'Tu as choisi de récupérer. C’est une décision d’athlète, pas un échec.'
                : 'Pas de séance prévue. Marche, mobilité douce ou rien du tout : la récupération fait progresser.'}
            </T>
            {log.restInstead && <Btn small kind="ghost" label="Reprendre la séance prévue" style={{ marginTop: S.md, alignSelf: 'flex-start' }} onPress={() => setRestInstead(key, false)} />}
          </>
        )}
      </Glass>

      {/* D — Habitudes */}
      <SectionTitle eyebrow="Mes habitudes" title={`${habitsDone} sur ${habits.length}`} action={<Ring ratio={habits.length ? habitsDone / habits.length : 0} label={`${habits.length ? Math.round((habitsDone / habits.length) * 100) : 0}%`} />} />
      <View style={styles.habitGrid}>
        {habits.map((h) => {
          const on = !!log.habits[h.id];
          return (
            <Pressable key={h.id} onPress={() => { tap(); toggleHabit(key, h.id); }} style={[styles.habit, on && styles.habitOn]}>
              <Icon name={h.icon} size={18} color={on ? C.ink : C.champagne} />
              <T v="label" style={{ color: on ? C.ink : C.ivory, fontSize: 12, marginTop: 8 }} numberOfLines={3}>{h.title}</T>
            </Pressable>
          );
        })}
      </View>

      {/* E — Sommeil */}
      <SectionTitle eyebrow="Mon sommeil" title="Ce soir" action={<IconBtn name="edit" color={C.champagne} onPress={() => setSleepOpen(true)} />} />
      <Glass>
        <Row>
          <View style={{ flex: 1 }}>
            <T v="eyebrow">Coucher</T>
            <T v="title" style={{ marginTop: 4 }}>{tonight.bed}</T>
          </View>
          <Icon name="moon" size={20} color={C.champagne} />
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <T v="eyebrow">Réveil</T>
            <T v="title" style={{ marginTop: 4 }}>{tonight.wake}</T>
          </View>
        </Row>
        <T v="body" style={{ marginTop: S.md }}>
          {fmtDuration(tonight.inBedMin)} au lit. Le temps de sommeil réel est un peu plus court : à l’adolescence, on recommande 8 à 10 h. Chaque coucher plus tôt compte.
        </T>
        <Pressable onPress={() => setSleepOpen(true)} style={styles.lastNight}>
          <Icon name="bed" size={16} color={C.ivory50} />
          <T v="small" style={{ flex: 1 }}>
            {log.sleep ? `Nuit dernière : ${log.sleep.bed} → ${log.sleep.wake} · ${fmtDuration(sleepDuration(log.sleep.bed, log.sleep.wake))}` : `Nuit dernière non enregistrée (prévu ${planned.bed} → ${planned.wake})`}
          </T>
          <Icon name="chevron" size={14} color={C.ivory30} />
        </Pressable>
      </Glass>

      {/* Accès rapides */}
      <Row style={{ gap: 10, marginTop: S.xl }}>
        <QuickTile icon="bowl" label="Alimentation" onPress={() => nav.navigate('Food')} />
        <QuickTile icon="bell" label="Rappels" onPress={() => nav.navigate('Notifications')} />
        <QuickTile icon="chart" label="Ma semaine" onPress={() => nav.navigate('Week')} />
      </Row>

      <PostponeSheet visible={!!postponeStep} step={postponeStep} day={key} onClose={() => setPostponeStep(null)} />
      <SleepSheet visible={sleepOpen} onClose={() => setSleepOpen(false)} day={key} plannedBed={planned.bed} plannedWake={planned.wake} />
      <ModeSheet visible={modeOpen} onClose={() => setModeOpen(false)} />
    </Screen>
  );
}

function QuickTile({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} style={({ pressed }) => [styles.tile, { opacity: pressed ? 0.75 : 1 }]}>
      <Icon name={icon} size={22} color={C.champagne} />
      <T v="label" style={{ marginTop: 10, fontSize: 12.5 }}>{label}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  modePill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(6,9,19,0.55)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: C.glassBorder },
  modeDot: { width: 7, height: 7, borderRadius: 4 },
  xmas: { alignItems: 'center', backgroundColor: 'rgba(6,9,19,0.55)', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: C.champagneLine },
  tlRow: { flexDirection: 'row', gap: 12 },
  tlRail: { width: 26, alignItems: 'center' },
  tlLine: { position: 'absolute', width: 1, backgroundColor: C.ivory12 },
  tlDot: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: C.ivory30, alignItems: 'center', justifyContent: 'center', backgroundColor: C.night, marginTop: 5 },
  tlDotDone: { backgroundColor: C.champagne, borderColor: C.champagne },
  tlDotNext: { borderColor: C.amber, borderWidth: 1.5, shadowColor: C.amber, shadowOpacity: 0.8, shadowRadius: 8 },
  habitGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  habit: { width: '31.3%', minHeight: 92, borderRadius: 20, padding: 12, backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassBorder },
  habitOn: { backgroundColor: C.champagne, borderColor: C.champagne },
  lastNight: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: S.md, paddingTop: S.md, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.ivory12 },
  tile: { flex: 1, borderRadius: 22, padding: 16, backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassBorder },
});
