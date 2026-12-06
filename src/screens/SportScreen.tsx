import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { C, F, S } from '../theme';
import { PosterTitle, Screen, Tagline, useData } from '../components/layout';
import { Btn, Chip, Glass, Row, SectionTitle, Sheet, T, tap, IconBtn } from '../components/ui';
import { Icon } from '../components/Icon';
import { SmallStat } from '../components/sheets';
import { useStore } from '../store';
import { Mode, Session } from '../types';
import { resolveMode, logFor } from '../lib/logic';
import { DAY_NAME, DAY_SHORT, addDays, dateKey, weekdayOf, parseKey, MONTHS } from '../lib/time';
import { MODE_LABEL } from '../data/defaults';
import { useNav } from '../nav';

const TYPE_ICON: Record<string, string> = { strength: 'sport', swim: 'wave', climb: 'mountain', mobility: 'leaf', rest: 'moon' };

export default function SportScreen() {
  const data = useData();
  const nav = useNav();
  const now = new Date();
  const todayW = weekdayOf(now);
  const key = dateKey(now);
  const [mode, setMode] = useState<Mode>(resolveMode(data.settings, now) === 'intense' ? 'intense' : 'normal');
  const [day, setDay] = useState<number>(todayW);
  const [pickFor, setPickFor] = useState<number | null>(null);
  const setModeSport = useStore((s) => s.setModeSport);
  const updateLog = useStore((s) => s.updateLog);
  const setRestInstead = useStore((s) => s.setRestInstead);
  const removeWorkout = useStore((s) => s.removeWorkout);

  const plan = data.modes[mode].sport;
  const sessionOf = (id: string) => (id === 'rest' ? null : data.sessions.find((s) => s.id === id) ?? null);
  const sel = sessionOf(plan[day]);
  const isToday = day === todayW;
  const log = logFor(data, key);

  const monthKey = key.slice(0, 7);
  const monthW = data.workouts.filter((w) => w.date.startsWith(monthKey));
  const minutes = Math.round(monthW.reduce((a, w) => a + w.durationSec, 0) / 60);

  const weekDates = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(now, i - todayW)), []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Screen title="Programme muscu" scene="evening" heroHeight={360} back tabs={false} hero={<PosterTitle top="Programme" gold="Sportif" sub="Technique — progression" />}>
      <Row style={{ gap: 8, flexWrap: 'wrap' }}>
        <T v="small" style={{ marginRight: 4 }}>Programme du mode</T>
        {(['normal', 'intense', 'weekend'] as Mode[]).map((m) => (
          <Chip key={m} label={MODE_LABEL[m]} active={mode === m} onPress={() => setMode(m)} />
        ))}
      </Row>

      <View style={styles.week}>
        {plan.map((id, i) => {
          const s = sessionOf(id);
          const on = i === day;
          const done = data.workouts.some((w) => w.date === dateKey(weekDates[i]));
          return (
            <Pressable key={i} onPress={() => { tap(); setDay(i); }} style={[styles.dayCol, on && styles.dayOn]}>
              <T v="eyebrow" style={{ color: on ? C.ink : i === todayW ? C.amber : C.champagne, fontSize: 10 }}>{DAY_SHORT[i]}</T>
              <View style={{ marginTop: 8 }}>
                <Icon name={s ? TYPE_ICON[s.type] : 'moon'} size={18} color={on ? C.ink : s ? C.ivory : C.ivory30} />
              </View>
              <T style={{ fontFamily: F.semi, fontSize: 10, marginTop: 6, color: on ? C.ink : C.ivory50 }}>{s ? `${s.durationMin}′` : '—'}</T>
              {done && <View style={[styles.doneDot, on && { backgroundColor: C.ink }]} />}
            </Pressable>
          );
        })}
      </View>

      <Glass style={{ marginTop: S.md }} blur>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="eyebrow">{DAY_NAME[day]}{isToday ? ' · aujourd’hui' : ''}</T>
          <Pressable onPress={() => setPickFor(day)} hitSlop={8}>
            <T v="small" style={{ color: C.champagne }}>Changer</T>
          </Pressable>
        </Row>
        {sel ? (
          <>
            <T v="title" style={{ marginTop: 8 }}>{sel.title}</T>
            <T v="small" style={{ marginTop: 4 }}>
              {sel.durationMin} min · {sel.focus}
              {sel.optional ? ' · facultatif' : ''}
              {day === 0 || day === 1 ? ' · créneau fixe' : ''}
            </T>
            {sel.note && (
              <Row style={styles.note}>
                <Icon name="leaf" size={16} color={C.sage} />
                <T v="small" style={{ flex: 1, color: C.ivory70 }}>{sel.note}</T>
              </Row>
            )}
            <View style={{ marginTop: S.md, gap: 10 }}>
              {sel.exercises.map((e) => (
                <Row key={e.id} style={{ gap: 12, alignItems: 'flex-start' }}>
                  <View style={styles.setsBadge}>
                    <T style={{ fontFamily: F.semi, fontSize: 11, color: C.champagne }}>{e.sets}×</T>
                  </View>
                  <View style={{ flex: 1 }}>
                    <T v="h3">{e.name} <T v="small">· {e.reps}{e.restSec ? ` · repos ${e.restSec}s` : ''}</T></T>
                    {e.cue ? <T v="small" style={{ marginTop: 2 }}>{e.cue}</T> : null}
                  </View>
                </Row>
              ))}
            </View>
            <Row style={{ gap: 10, marginTop: S.lg }}>
              {isToday && !log.restInstead && <Btn label="Commencer" icon="play" style={{ flex: 1 }} onPress={() => nav.navigate('Workout', { sessionId: sel.id, day: key })} />}
              <Btn label="Modifier" icon="edit" kind="ghost" style={isToday ? undefined : { flex: 1 }} onPress={() => nav.navigate('SessionEdit', { sessionId: sel.id })} />
            </Row>
            {isToday && (
              <Btn
                small
                kind={log.restInstead ? 'soft' : 'ghost'}
                icon="moon"
                label={log.restInstead ? 'Repos choisi — reprendre la séance' : 'Remplacer par du repos aujourd’hui'}
                style={{ marginTop: S.sm }}
                onPress={() => setRestInstead(key, !log.restInstead, sel.title)}
              />
            )}
          </>
        ) : (
          <>
            <T v="title" style={{ marginTop: 8 }}>Repos</T>
            <T v="body" style={{ marginTop: 6 }}>Les muscles se renforcent pendant la récupération. Marche, étirements doux, sommeil.</T>
          </>
        )}
      </Glass>

      <SectionTitle eyebrow={`${MONTHS[now.getMonth()]}`} title="Ce mois-ci" />
      <Row style={{ gap: 10 }}>
        <SmallStat label="Séances" value={String(monthW.filter((w) => w.status !== 'rest').length)} />
        <SmallStat label="Minutes" value={String(minutes)} />
        <SmallStat label="Récup choisies" value={String(monthW.filter((w) => w.status === 'rest').length)} />
      </Row>

      <SectionTitle eyebrow="Historique" title="Entraînements" />
      {data.workouts.length === 0 ? (
        <Glass>
          <T v="body">Ton historique apparaîtra ici après ta première séance.</T>
        </Glass>
      ) : (
        <Glass style={{ paddingVertical: 6 }}>
          {data.workouts.slice(0, 25).map((w, i) => {
            const d = parseKey(w.date);
            return (
              <View key={w.id} style={[{ paddingVertical: 12 }, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.ivory12 }]}>
                <Row style={{ gap: 10 }}>
                  <View style={[styles.pill, { backgroundColor: w.status === 'done' ? C.champagneSoft : w.status === 'rest' ? 'rgba(157,184,160,0.16)' : C.amberSoft }]}>
                    <T style={{ fontFamily: F.semi, fontSize: 10.5, color: w.status === 'done' ? C.champagne : w.status === 'rest' ? C.sage : C.amber }}>
                      {w.status === 'done' ? 'Séance faite' : w.status === 'rest' ? 'Récup choisie' : 'Version adaptée'}
                    </T>
                  </View>
                  <T v="small" style={{ flex: 1 }}>{DAY_NAME[weekdayOf(d)]} {d.getDate()} {MONTHS[d.getMonth()]}</T>
                  <IconBtn name="trash" size={15} color={C.ivory30} onPress={() => removeWorkout(w.id)} />
                </Row>
                <T v="h3" style={{ marginTop: 6 }}>{w.title}</T>
                <T v="small">
                  {w.durationSec ? `${Math.round(w.durationSec / 60)} min · ` : ''}
                  {w.setsPlanned ? `${w.setsDone}/${w.setsPlanned} séries` : ''}
                  {w.rpe ? ` · difficulté ${w.rpe}/10` : ''}
                </T>
                {w.notes ? <T v="body" style={{ marginTop: 4, fontStyle: 'italic' }}>« {w.notes} »</T> : null}
              </View>
            );
          })}
        </Glass>
      )}

      <Tagline text="Aucune douleur, aucun échec." sub="Une séance remplacée par du repos reste une bonne décision." />
      <Sheet visible={pickFor !== null} onClose={() => setPickFor(null)} title={pickFor !== null ? `${DAY_NAME[pickFor]} · ${MODE_LABEL[mode]}` : ''}>
        <View style={{ gap: 8 }}>
          {[{ id: 'rest', title: 'Repos', durationMin: 0, type: 'rest' } as Session, ...data.sessions].map((s) => (
            <Pressable
              key={s.id}
              onPress={() => { tap(); if (pickFor !== null) setModeSport(mode, pickFor, s.id); setPickFor(null); }}
              style={[styles.pick, plan[pickFor ?? 0] === s.id && { borderColor: C.champagne, backgroundColor: C.champagneSoft }]}
            >
              <Icon name={TYPE_ICON[s.type]} size={18} color={C.champagne} />
              <T v="h3" style={{ flex: 1 }}>{s.title}</T>
              {s.durationMin ? <T v="small">{s.durationMin} min</T> : null}
            </Pressable>
          ))}
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', gap: 6, marginTop: S.md },
  dayCol: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 999, backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassBorder },
  dayOn: { backgroundColor: C.champagne, borderColor: C.champagne },
  doneDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: C.sage, marginTop: 6 },
  setsBadge: { width: 34, height: 28, borderRadius: 14, backgroundColor: C.champagneSoft, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  note: { gap: 8, marginTop: S.md, padding: 12, borderRadius: 14, backgroundColor: 'rgba(157,184,160,0.10)', alignItems: 'flex-start' },
  pill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 999, borderWidth: 1, borderColor: C.ivory12, backgroundColor: C.ivory06 },
});
