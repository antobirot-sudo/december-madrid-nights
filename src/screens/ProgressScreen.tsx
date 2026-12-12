import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { C, F, S, THEME } from '../theme';
import { Head, Screen, useData } from '../components/layout';
import { Btn, Glass, IconBtn, Row, T } from '../components/ui';
import { Rise } from '../components/anim';
import { Icon } from '../components/Icon';
import { Bars, LineChart } from '../components/charts';
import { GoalSheet, MeasureSheet } from '../components/sheets';
import { useStore } from '../store';
import { useNav } from '../nav';
import { Goal } from '../types';
import { daysUntil, fmtVal, monthKey, monthSummary, recordsSince, weeklyMinutes } from '../lib/nival';
import { MONTHS, MONTHS_SHORT, addDays, dateKey, fmtDuration, parseKey } from '../lib/time';

export default function ProgressScreen() {
  const data = useData();
  const nav = useNav();
  const now = new Date();
  const removeMeasure = useStore((s) => s.removeMeasure);
  const [goal, setGoal] = useState<Goal | null | 'new'>(null);
  const [measure, setMeasure] = useState(false);
  const [showMeasures, setShowMeasures] = useState(false);
  const goals = [...data.goals].sort((a, b) => Number(!!a.done) - Number(!!b.done) || a.date.localeCompare(b.date));
  const recent = recordsSince(data, dateKey(addDays(now, -45))).slice(0, 5);
  const weeks = weeklyMinutes(data, now, 12);
  const cur = monthSummary(data, monthKey(now), now);
  const months = useMemo(() => {
    const set = new Set<string>();
    for (const w of data.workouts) set.add(w.date.slice(0, 7));
    for (const k of Object.keys(data.sleep)) set.add(k.slice(0, 7));
    set.delete(monthKey(now));
    return [...set].sort().reverse().slice(0, 12);
  }, [data.workouts, data.sleep]); // eslint-disable-line react-hooks/exhaustive-deps
  const weights = data.measures.filter((m) => m.weightKg);
  const lastH = [...data.measures].reverse().find((m) => m.heightCm);
  const lastW = weights[weights.length - 1];
  const lastF = [...data.measures].reverse().find((m) => m.fatPct);

  return (
    <Screen title="Progress" subtitle="Ton évolution, mois après mois" k={2} heroHeight={250}>
      {/* Objectifs */}
      <Head eyebrow="Objectifs" title="Ce que je prépare" action={<IconBtn name="plus" color={C.accent} onPress={() => setGoal('new')} />} />
      {goals.length === 0 ? (
        <Glass onPress={() => setGoal('new')}><T v="body">Crée un objectif : nom, description, date. Le compte à rebours démarre tout seul.</T></Glass>
      ) : (
        <View style={{ gap: 10 }}>
          {goals.map((g, i) => {
            const left = daysUntil(g.date, now);
            const span = Math.max(1, daysUntil(g.date, parseKey(g.createdAt)));
            const ratio = g.done ? 1 : Math.min(1, Math.max(0, 1 - left / span));
            return (
              <Rise key={g.id} delay={i * 40}>
                <Glass onPress={() => setGoal(g)} strong={i === 0 && !g.done}>
                  <Row style={{ gap: 14 }}>
                    <View style={{ flex: 1 }}>
                      <T v="h3" style={g.done ? { color: C.text2 } : undefined}>{g.title}</T>
                      {g.description ? <T v="small" numberOfLines={2} style={{ marginTop: 2 }}>{g.description}</T> : null}
                      <View style={styles.track}><View style={[styles.fill, { width: `${ratio * 100}%` }]} /></View>
                    </View>
                    <View style={{ alignItems: 'center', minWidth: 62 }}>
                      {g.done ? <Icon name="check" size={26} color={C.good} stroke={2.4} /> : <Text style={styles.count}>{left > 0 ? `J-${left}` : left === 0 ? 'Jour J' : 'Passé'}</Text>}
                      <T v="small" style={{ fontSize: 11.5 }}>{fmtShort(g.date)}</T>
                    </View>
                  </Row>
                </Glass>
              </Rise>
            );
          })}
        </View>
      )}

      {/* Bilan du mois */}
      <Head eyebrow={`Bilan de ${MONTHS[now.getMonth()]}`} title="Mon mois" action={<Pressable onPress={() => nav.navigate('Report', { month: monthKey(now) })} hitSlop={8}><T v="label" style={{ color: C.accent, fontSize: 14 }}>Ouvrir</T></Pressable>} />
      <Glass onPress={() => nav.navigate('Report', { month: monthKey(now) })}>
        <Row style={{ gap: 10 }}>
          <Mini label="Séances" value={String(cur.sessions)} />
          <Mini label="Temps" value={fmtDuration(cur.minutes)} />
          <Mini label="Sommeil" value={cur.sleep ? fmtDuration(cur.sleep.minutes) : '—'} />
        </Row>
        <Row style={{ gap: 8, marginTop: 12 }}>
          <Icon name="sparkle" size={15} color={C.accent} />
          <T v="small" style={{ flex: 1 }}>{data.reports[monthKey(now)] ? 'Bilan IA enregistré : touche pour le relire.' : 'Bilan complet avec graphiques, et préparation du bilan IA.'}</T>
          <Icon name="chevron" size={15} color={C.text3} />
        </Row>
      </Glass>
      {months.length > 0 && (
        <Glass style={{ marginTop: 10, paddingVertical: 4 }}>
          {months.map((m, i) => {
            const [y, mm] = m.split('-').map(Number);
            return (
              <Pressable key={m} onPress={() => nav.navigate('Report', { month: m })} style={[styles.row, i > 0 && styles.sep]}>
                <T v="label" style={{ flex: 1 }}>{MONTHS[mm - 1][0].toUpperCase() + MONTHS[mm - 1].slice(1)} {y}</T>
                {data.reports[m] && <Icon name="sparkle" size={14} color={C.accent} />}
                <Icon name="chevron" size={15} color={C.text3} />
              </Pressable>
            );
          })}
        </Glass>
      )}

      {/* Performances */}
      <Head eyebrow="45 derniers jours" title="Records récents" action={<Pressable onPress={() => nav.navigate('Tabs', { screen: 'Sport', params: { tab: 'records' } })} hitSlop={8}><T v="label" style={{ color: C.accent, fontSize: 14 }}>Tous</T></Pressable>} />
      <Glass style={{ paddingVertical: recent.length ? 4 : undefined }}>
        {recent.length === 0 ? <T v="body">Pas de nouveau record ces dernières semaines. Ajoute tes mesures dans Sport · Records.</T> : recent.map((r, i) => (
          <Pressable key={r.entry.id} onPress={() => nav.navigate('Record', { id: r.def.id })} style={[styles.row, i > 0 && styles.sep]}>
            <Icon name="trophy" size={16} color={C.accent} />
            <T v="label" style={{ flex: 1 }}>{r.def.name}</T>
            <T v="label" style={{ color: C.accent }}>{fmtVal(r.entry.value, r.def.unit)}</T>
            <T v="small" style={{ width: 54, textAlign: 'right' }}>{fmtShort(r.entry.date)}</T>
          </Pressable>
        ))}
      </Glass>

      {/* Historique d'entraînement */}
      <Head eyebrow="12 dernières semaines" title="Entraînement" action={<Pressable onPress={() => nav.navigate('Tabs', { screen: 'Sport', params: { tab: 'history' } })} hitSlop={8}><T v="label" style={{ color: C.accent, fontSize: 14 }}>Historique</T></Pressable>} />
      <Glass>
        <Bars values={weeks.map((w) => w.minutes)} labels={weeks.map((w, i) => (i % 3 === 0 || i === weeks.length - 1 ? w.label : ''))} max={Math.max(60, ...weeks.map((w) => w.minutes))} highlight={weeks.length - 1} height={100} tone={C.accentSoft} />
        <T v="small" style={{ marginTop: 6 }}>Minutes de sport par semaine · {weeks.reduce((a, w) => a + w.count, 0)} séances au total</T>
      </Glass>

      {/* Mesures facultatives */}
      <Head eyebrow="Facultatif" title="Mes records corporels" action={<IconBtn name="plus" color={C.accent} onPress={() => setMeasure(true)} />} />
      {[
        { icon: 'scale', label: 'Poids', value: lastW?.weightKg ? `${String(lastW.weightKg).replace('.', ',')} kg` : '—' },
        { icon: 'ruler', label: 'Taille', value: lastH?.heightCm ? `${String(lastH.heightCm).replace('.', ',')} cm` : '—' },
        { icon: 'drop', label: 'Masse grasse', value: lastF?.fatPct ? `${String(lastF.fatPct).replace('.', ',')} %` : '—' },
      ].map((r) => (
        <Glass key={r.label} onPress={() => setMeasure(true)} style={{ marginBottom: 8, paddingVertical: 14 }}>
          <Row style={{ gap: 14 }}>
            <Icon name={r.icon} size={26} color={C.accent} stroke={1.6} />
            <View style={styles.vbar} />
            <T v="label" style={{ flex: 1, fontFamily: F.display, fontSize: 19 }}>{r.label}</T>
            <View style={styles.valPill}><Text style={styles.valTxt}>{r.value}</Text></View>
          </Row>
        </Glass>
      ))}
      {weights.length >= 2 && (
        <Glass style={{ marginTop: 4 }}>
          <Row style={{ gap: 10, marginBottom: 6 }}>
            <Icon name="progress" size={22} color={C.accent} stroke={1.8} />
            <T v="h2" style={{ fontSize: 21 }}>Évolution</T>
            <T v="small" style={{ flex: 1, textAlign: 'right' }}>Poids</T>
          </Row>
          <LineChart values={weights.slice(-12).map((m) => m.weightKg!)} min={Math.min(...weights.map((m) => m.weightKg!)) - 1} max={Math.max(...weights.map((m) => m.weightKg!)) + 1} height={140} labels={[fmtShort(weights[Math.max(0, weights.length - 12)].date), fmtShort(weights[weights.length - 1].date)]} />
        </Glass>
      )}
      <T v="small" style={{ marginTop: 10, paddingHorizontal: 6, color: C.text3 }}>Un suivi, sans objectif ni jugement.</T>
      {data.measures.length > 0 && (
        <Pressable onPress={() => setShowMeasures((v) => !v)} style={{ marginTop: 8, paddingHorizontal: 6 }}><T v="small" style={{ color: C.accent }}>{showMeasures ? 'Masquer' : 'Voir'} l’historique ({data.measures.length})</T></Pressable>
      )}
      {showMeasures && (
        <Glass style={{ marginTop: 8 }}>
          {[...data.measures].reverse().map((m) => (
            <Row key={m.id} style={{ paddingVertical: 6, gap: 8 }}>
              <T v="small" style={{ flex: 1 }}>{fmtShort(m.date)} · {[m.heightCm ? `${m.heightCm} cm` : '', m.weightKg ? `${String(m.weightKg).replace('.', ',')} kg` : '', m.fatPct ? `${String(m.fatPct).replace('.', ',')} %` : ''].filter(Boolean).join(' · ')}</T>
              <IconBtn name="trash" size={13} color={C.text3} onPress={() => removeMeasure(m.id)} />
            </Row>
          ))}
        </Glass>
      )}

      <GoalSheet visible={goal !== null} goal={goal === 'new' ? null : goal} onClose={() => setGoal(null)} />
      <MeasureSheet visible={measure} onClose={() => setMeasure(false)} />
      <View style={{ height: S.md }} />
      <Btn label="Nouvel objectif" icon="target" kind="soft" onPress={() => setGoal('new')} />
    </Screen>
  );
}

const fmtShort = (k: string) => { const d = parseKey(k); return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`; };

export function Mini({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <T v="small">{label}</T>
      <Text style={styles.mini} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  vbar: { width: 1, height: 28, backgroundColor: C.sep },
  valPill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: C.accentSoft },
  valTxt: { fontFamily: F.display, fontSize: 20, color: C.text, letterSpacing: -0.2 },
  count: { fontFamily: F.display, fontSize: 24, color: C.accent, letterSpacing: -0.3 },
  track: { height: 5, borderRadius: 3, backgroundColor: C.track, marginTop: 10, overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3, backgroundColor: C.accent },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep },
  mini: { fontFamily: F.display, fontSize: 22, color: C.text, marginTop: 2, letterSpacing: -0.3 },
});
