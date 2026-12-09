import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { C, F, S } from '../theme';
import { PosterTitle, Screen, Tagline, useData } from '../components/layout';
import { Btn, Glass, IconBtn, Row, SectionTitle, Segmented, T, tap } from '../components/ui';
import { Icon } from '../components/Icon';
import { SmallStat } from '../components/sheets';
import { LogWorkoutSheet, RecordSheet } from '../components/muscu';
import { useStore } from '../store';
import { DAY_NAME, DAY_SHORT, addDays, dateKey, weekdayOf, parseKey, MONTHS } from '../lib/time';
import { fmtRec, recordsOf } from '../lib/records';

const iconOf = (title: string) => (/course|vélo|run/i.test(title) ? 'bolt' : /nata/i.test(title) ? 'wave' : /escalade/i.test(title) ? 'mountain' : 'sport');

export default function SportScreen() {
  const data = useData();
  const now = new Date();
  const todayW = weekdayOf(now);
  const [weekOffset, setWeekOffset] = useState(0);
  const [day, setDay] = useState(todayW);
  const [seg, setSeg] = useState<'seances' | 'records'>('seances');
  const [logOpen, setLogOpen] = useState(false);
  const [recOpen, setRecOpen] = useState<{ name?: string } | null>(null);
  const [fresh, setFresh] = useState<{ name: string; kg?: number; reps: number }[]>([]);
  const removeWorkout = useStore((s) => s.removeWorkout);
  const removePr = useStore((s) => s.removePr);

  const monday = useMemo(() => addDays(now, -todayW + weekOffset * 7), [weekOffset]); // eslint-disable-line react-hooks/exhaustive-deps
  const dates = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(monday, i)), [monday]);
  const keyOf = (i: number) => dateKey(dates[i]);
  const dayKey = keyOf(day);
  const worksOn = (k: string) => data.workouts.filter((w) => w.date === k && w.status !== 'rest');
  const dayWorks = worksOn(dayKey);
  const future = dates[day].getTime() > now.getTime() && dayKey !== dateKey(now);

  const monthKey = dateKey(now).slice(0, 7);
  const monthW = data.workouts.filter((w) => w.date.startsWith(monthKey) && w.status !== 'rest');
  const recs = useMemo(() => recordsOf(data), [data]);
  const manual = data.prs;

  const dayLabel = `${DAY_NAME[day]} ${dates[day].getDate()}`;

  return (
    <Screen title="Ma muscu" scene="evening" heroHeight={340} back tabs={false} hero={<PosterTitle top="Ma" gold="Muscu" sub="Ce que tu as vraiment fait" />}>
      <Segmented value={seg} onChange={setSeg} options={[{ key: 'seances', label: 'Séances' }, { key: 'records', label: 'Records' }]} />

      {fresh.length > 0 && (
        <Pressable onPress={() => setFresh([])}>
          <Glass style={{ marginTop: S.md, borderWidth: 1, borderColor: 'rgba(210,188,144,0.55)' }}>
            <Row style={{ gap: 10 }}>
              <Icon name="star" size={20} color={C.champagne} />
              <T v="h3" style={{ flex: 1 }}>{fresh.length > 1 ? `${fresh.length} nouveaux records` : 'Nouveau record'}</T>
            </Row>
            {fresh.map((f) => <T key={f.name} v="body" style={{ marginTop: 4, color: C.ivory }}>{f.name} : {fmtRec(f)}</T>)}
          </Glass>
        </Pressable>
      )}

      {seg === 'seances' ? (
        <>
          <Row style={{ justifyContent: 'space-between', marginTop: S.md }}>
            <IconBtn name="back" size={18} onPress={() => setWeekOffset((w) => w - 1)} />
            <T v="label">{weekOffset === 0 ? 'Cette semaine' : `${dates[0].getDate()} ${MONTHS[dates[0].getMonth()]} – ${dates[6].getDate()} ${MONTHS[dates[6].getMonth()]}`}</T>
            <IconBtn name="chevron" size={18} onPress={() => setWeekOffset((w) => Math.min(0, w + 1))} />
          </Row>
          <View style={styles.week}>
            {dates.map((d, i) => {
              const ws = worksOn(keyOf(i));
              const on = i === day;
              const isToday = keyOf(i) === dateKey(now);
              return (
                <Pressable key={i} onPress={() => { tap(); setDay(i as typeof day); }} style={[styles.dayCol, on && styles.dayOn]}>
                  <T v="eyebrow" style={{ color: on ? C.ink : isToday ? C.amber : C.champagne, fontSize: 10 }}>{DAY_SHORT[i]}</T>
                  <Text style={{ fontFamily: F.semi, fontSize: 13, marginTop: 4, color: on ? C.ink : C.ivory70 }}>{d.getDate()}</Text>
                  <View style={{ marginTop: 8, height: 18, alignItems: 'center', justifyContent: 'center' }}>
                    {ws.length > 0 ? <Icon name={iconOf(ws[0].title)} size={18} color={on ? C.ink : C.ivory} /> : <View style={[styles.dash, on && { backgroundColor: 'rgba(0,0,0,0.25)' }]} />}
                  </View>
                  <T style={{ fontFamily: F.semi, fontSize: 10, marginTop: 6, color: on ? C.ink : C.ivory50 }}>{ws.length > 1 ? `${ws.length} séances` : ws.length ? `${Math.round(ws[0].durationSec / 60)}′` : '—'}</T>
                </Pressable>
              );
            })}
          </View>

          <Glass style={{ marginTop: S.md }} blur>
            <T v="eyebrow">{DAY_NAME[day]} {dates[day].getDate()} {MONTHS[dates[day].getMonth()]}{dayKey === dateKey(now) ? ' · aujourd’hui' : ''}</T>
            {dayWorks.length === 0 ? (
              <T v="body" style={{ marginTop: 8 }}>{future ? 'Pas encore de séance ce jour.' : 'Aucune séance notée ce jour.'}</T>
            ) : (
              dayWorks.map((w, i) => (
                <View key={w.id} style={[{ paddingTop: 12 }, i > 0 && { marginTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.separator }]}>
                  <Row style={{ gap: 8 }}>
                    <T v="title" style={{ flex: 1, fontSize: 20 }}>{w.title}</T>
                    <IconBtn name="trash" size={15} color={C.ivory30} onPress={() => removeWorkout(w.id)} />
                  </Row>
                  <T v="small" style={{ marginTop: 2 }}>{w.durationSec ? `${Math.round(w.durationSec / 60)} min` : ''}{w.rpe ? ` · effort ${w.rpe}/10` : ''}</T>
                  {(w.exercises ?? []).map((e, j) => (
                    <Row key={j} style={{ gap: 10, marginTop: 8 }}>
                      <View style={styles.badge}><T style={{ fontFamily: F.semi, fontSize: 11, color: C.champagne }}>{e.sets}×{e.reps}</T></View>
                      <T v="label" style={{ flex: 1, fontSize: 14 }}>{e.name}</T>
                      <T v="small">{e.kg ? `${String(e.kg).replace('.', ',')} kg` : 'poids du corps'}</T>
                    </Row>
                  ))}
                  {w.notes ? <T v="small" style={{ marginTop: 6, fontStyle: 'italic' }}>« {w.notes} »</T> : null}
                </View>
              ))
            )}
            {!future && <Btn label={dayWorks.length ? 'Ajouter une autre séance' : 'Noter ma séance'} icon="plus" style={{ marginTop: S.md }} kind={dayWorks.length ? 'ghost' : 'primary'} onPress={() => setLogOpen(true)} />}
          </Glass>

          <SectionTitle eyebrow={MONTHS[now.getMonth()]} title="Ce mois-ci" />
          <Row style={{ gap: 10 }}>
            <SmallStat label="Séances" value={String(monthW.length)} />
            <SmallStat label="Minutes" value={String(Math.round(monthW.reduce((a, w) => a + w.durationSec, 0) / 60))} />
            <SmallStat label="Records" value={String(recs.length)} />
          </Row>
        </>
      ) : (
        <>
          <Row style={{ justifyContent: 'space-between', marginTop: S.lg }}>
            <T v="small" style={{ flex: 1 }}>Calculés sur toutes tes séances notées. Un record tombe tout seul quand tu soulèves plus.</T>
            <Btn small label="Ajouter" icon="plus" onPress={() => setRecOpen({})} />
          </Row>
          {recs.length === 0 ? (
            <Glass style={{ marginTop: S.md }}><T v="body">Aucun record pour l’instant. Note une séance avec tes charges, ou ajoute un record que tu connais déjà.</T></Glass>
          ) : (
            <Glass style={{ marginTop: S.md, paddingVertical: 6 }}>
              {recs.map((r, i) => {
                const gain = r.first && (r.kg ?? 0) > (r.first.kg ?? 0) ? `+${String((r.kg ?? 0) - (r.first.kg ?? 0)).replace('.', ',')} kg depuis ${r.first.date.slice(5).split('-').reverse().join('/')}` : r.first && r.reps > r.first.reps && !r.kg ? `+${r.reps - r.first.reps} rép.` : '';
                return (
                  <Pressable key={r.name} onPress={() => setRecOpen({ name: r.name })} style={[styles.rec, i > 0 && styles.sep]}>
                    <View style={{ flex: 1 }}>
                      <T v="label">{r.name}</T>
                      <T v="small">{r.date.slice(5).split('-').reverse().join('/')}{gain ? ` · ${gain}` : ''}</T>
                    </View>
                    <Text style={styles.recVal}>{fmtRec(r)}</Text>
                  </Pressable>
                );
              })}
            </Glass>
          )}
          {manual.length > 0 && (
            <>
              <SectionTitle eyebrow="Ajoutés à la main" title="Mes records saisis" />
              <Glass style={{ paddingVertical: 6 }}>
                {manual.map((p, i) => (
                  <Row key={p.id} style={[{ paddingVertical: 11, gap: 10 }, i > 0 && styles.sep]}>
                    <T v="label" style={{ flex: 1 }}>{p.name}</T>
                    <T v="small">{fmtRec(p)}</T>
                    <IconBtn name="trash" size={14} color={C.ivory30} onPress={() => removePr(p.id)} />
                  </Row>
                ))}
              </Glass>
            </>
          )}
        </>
      )}

      <Tagline text="Ce que tu fais compte." sub="Ta boxe et tes défis s’adaptent à ce que tu notes ici." />

      <LogWorkoutSheet visible={logOpen} day={dayKey} dayLabel={dayLabel} onClose={() => setLogOpen(false)} onSaved={(h) => { setFresh(h); if (h.length) setSeg('seances'); }} />
      <RecordSheet visible={!!recOpen} name={recOpen?.name} onClose={() => setRecOpen(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', gap: 6, marginTop: 10 },
  dayCol: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 999, backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassBorder },
  dayOn: { backgroundColor: C.champagne, borderColor: C.champagne },
  dash: { width: 10, height: 2, borderRadius: 1, backgroundColor: C.ivory30 },
  badge: { minWidth: 48, height: 26, borderRadius: 13, backgroundColor: C.champagneSoft, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  rec: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  recVal: { fontFamily: F.bold, fontSize: 17, color: C.champagne, letterSpacing: -0.3, fontVariant: ['tabular-nums'] },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.separator },
});
