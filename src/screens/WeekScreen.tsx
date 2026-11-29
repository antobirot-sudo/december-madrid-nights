import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { C, F, S } from '../theme';
import { HeroTitle, Screen, useData } from '../components/layout';
import { Glass, Row, SectionTitle, T } from '../components/ui';
import { SmallStat } from '../components/sheets';
import { weekSummary } from '../lib/logic';
import { DAY_SHORT, fmtDuration, weekdayOf } from '../lib/time';

export default function WeekScreen() {
  const data = useData();
  const days = useMemo(() => weekSummary(data, new Date()), [data]);
  const steps = days.reduce((a, d) => a + d.stepsDone, 0);
  const habits = days.reduce((a, d) => a + d.habitsDone, 0);
  const workouts = days.flatMap((d) => d.workouts);
  const sessions = workouts.filter((w) => w.status !== 'rest').length;
  const rests = workouts.filter((w) => w.status === 'rest').length;
  const nights = days.filter((d) => d.sleepMin !== null);
  const avgSleep = nights.length ? nights.reduce((a, d) => a + (d.sleepMin ?? 0), 0) / nights.length : 0;
  const best = [...days].sort((a, b) => b.habitsDone + b.stepsDone - (a.habitsDone + a.stepsDone))[0];

  return (
    <Screen scene="evening" heroHeight={280} back tabs={false} hero={<HeroTitle eyebrow="7 derniers jours" title="Ta semaine" subtitle="Ce que tu as construit." />}>
      <Row style={{ gap: 10 }}>
        <SmallStat label="Étapes validées" value={String(steps)} />
        <SmallStat label="Habitudes" value={String(habits)} />
      </Row>
      <Row style={{ gap: 10, marginTop: 10 }}>
        <SmallStat label="Séances" value={String(sessions)} />
        <SmallStat label="Sommeil moyen" value={avgSleep ? fmtDuration(avgSleep) : '—'} />
      </Row>

      <SectionTitle eyebrow="Jour par jour" title="Régularité" />
      <Glass>
        <View style={styles.chart}>
          {days.map((d) => {
            const r1 = d.steps ? d.stepsDone / d.steps : 0;
            const r2 = d.habits ? d.habitsDone / d.habits : 0;
            return (
              <View key={d.key} style={styles.col}>
                <View style={styles.bars}>
                  <View style={[styles.bar, { height: `${Math.max(4, r1 * 100)}%`, backgroundColor: C.champagne }]} />
                  <View style={[styles.bar, { height: `${Math.max(4, r2 * 100)}%`, backgroundColor: C.amber }]} />
                </View>
                <T v="eyebrow" style={{ fontSize: 9.5, marginTop: 8 }}>{DAY_SHORT[weekdayOf(d.date)]}</T>
                <T style={{ fontFamily: F.semi, fontSize: 9.5, color: C.ivory50, marginTop: 2 }}>{d.sleepMin ? fmtDuration(d.sleepMin).replace(' ', '') : '·'}</T>
              </View>
            );
          })}
        </View>
        <Row style={{ gap: 16, marginTop: S.md }}>
          <Row style={{ gap: 6 }}><View style={[styles.key, { backgroundColor: C.champagne }]} /><T v="small">Routine</T></Row>
          <Row style={{ gap: 6 }}><View style={[styles.key, { backgroundColor: C.amber }]} /><T v="small">Habitudes</T></Row>
          <T v="small">· durée de nuit</T>
        </Row>
      </Glass>

      <SectionTitle eyebrow="Bilan" title="À retenir" />
      <Glass>
        <T v="body">
          {steps + habits === 0
            ? 'La semaine commence. Valide tes premières étapes depuis Aujourd’hui et ce bilan se remplira.'
            : `Ta meilleure journée : ${best.date.toLocaleDateString('fr-FR', { weekday: 'long' })}. ${sessions} séance${sessions > 1 ? 's' : ''}${rests ? ` et ${rests} récupération${rests > 1 ? 's' : ''} choisie${rests > 1 ? 's' : ''}` : ''} cette semaine.`}
        </T>
        {nights.length > 0 && (
          <T v="body" style={{ marginTop: 8 }}>
            {avgSleep >= data.settings.sleepTargetH * 60 - 30
              ? 'Ton sommeil tient la route. C’est la base de tout le reste.'
              : 'Le sommeil est le levier le plus simple : 15 minutes plus tôt ce soir, c’est déjà un gain.'}
          </T>
        )}
        <T v="small" style={{ marginTop: 8 }}>Une journée différente du programme ne fait rien perdre. On reprend demain.</T>
      </Glass>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chart: { flexDirection: 'row', height: 160, alignItems: 'flex-end' },
  col: { flex: 1, alignItems: 'center' },
  bars: { flexDirection: 'row', gap: 3, height: 110, alignItems: 'flex-end' },
  bar: { width: 9, borderRadius: 5 },
  key: { width: 9, height: 9, borderRadius: 3 },
});
