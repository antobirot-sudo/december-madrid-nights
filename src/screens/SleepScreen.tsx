import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { C, F, S, THEME } from '../theme';
import { Head, Screen, useData } from '../components/layout';
import { Glass, Row, Segmented, T } from '../components/ui';
import { Rise } from '../components/anim';
import { Icon } from '../components/Icon';
import { Bars, LineChart } from '../components/charts';
import { SleepSheet } from '../components/sheets';
import { sleepAverage, sleepOf } from '../lib/nival';
import { DAY_NAME, DAY_SHORT, MONTHS, MONTHS_SHORT, addDays, dateKey, fmtDuration, parseKey, weekdayOf } from '../lib/time';

export default function SleepScreen() {
  const data = useData();
  const now = new Date();
  const [range, setRange] = useState<'week' | 'month'>('week');
  const [edit, setEdit] = useState<string | null>(null);
  const n = range === 'week' ? 7 : 30;
  const days = Array.from({ length: n }, (_, i) => addDays(now, i - n + 1));
  const vals = days.map((d) => sleepOf(data, dateKey(d))?.minutes ?? 0);
  const week = sleepAverage(data, now, 7);
  const month = sleepAverage(data, now, 30);
  const history = Array.from({ length: 60 }, (_, i) => dateKey(addDays(now, -i))).filter((k) => sleepOf(data, k));
  const qual = days.map((d) => sleepOf(data, dateKey(d))?.quality ?? null);
  const hasQual = qual.filter((x) => x !== null).length >= 2;

  return (
    <View style={{ flex: 1 }}>
      <Screen title="Sommeil" subtitle="Chaque nuit, et la tendance" k={1} heroHeight={230} back tabs={false}>
        <Row style={{ gap: 10 }}>
          <Glass style={{ flex: 1 }}><T v="small">Moyenne 7 jours</T><Text style={styles.big}>{week ? fmtDuration(week.minutes) : '—'}</Text><T v="small">{week ? `${week.count} nuit${week.count > 1 ? 's' : ''} notée${week.count > 1 ? 's' : ''}` : ''}</T></Glass>
          <Glass style={{ flex: 1 }}><T v="small">Moyenne 30 jours</T><Text style={styles.big}>{month ? fmtDuration(month.minutes) : '—'}</Text><T v="small">{month?.quality ? `qualité ${String(month.quality).replace('.', ',')}/5` : ''}</T></Glass>
        </Row>
        <View style={{ marginTop: S.lg }}>
          <Segmented value={range} onChange={setRange} options={[{ key: 'week', label: '7 jours' }, { key: 'month', label: '30 jours' }]} />
        </View>
        <Rise key={range}>
          <Glass style={{ marginTop: 12 }}>
            <Bars values={vals.map((v) => v / 60)} labels={days.map((d, i) => (range === 'week' ? DAY_SHORT[weekdayOf(d)] : i % 5 === 0 ? String(d.getDate()) : ''))} max={11} height={120} highlight={n - 1} tone={C.accentSoft} />
            <T v="small" style={{ marginTop: 6 }}>Heures par nuit · objectif {data.settings.sleepTargetH || 8} h</T>
          </Glass>
        </Rise>
        {hasQual && (
          <>
            <Head title="Qualité estimée" action={<T v="small">sur 5</T>} />
            <Glass>
              <LineChart values={qual} min={0.5} max={5.5} height={120} />
              <T v="small" style={{ marginTop: 6, color: C.text3 }}>Selon ton appli de suivi ou ton ressenti : une estimation, pas une mesure médicale.</T>
            </Glass>
          </>
        )}
        <Head title="Historique" action={<Pressable onPress={() => setEdit(dateKey(now))} hitSlop={8}><T v="label" style={{ color: C.accent, fontSize: 14 }}>Cette nuit</T></Pressable>} />
        <Glass style={{ paddingVertical: history.length ? 4 : undefined }}>
          {history.length === 0 ? <T v="body">Aucune nuit notée pour l’instant.</T> : history.map((k, i) => {
            const s = sleepOf(data, k)!;
            const d = parseKey(k);
            return (
              <Pressable key={k} onPress={() => setEdit(k)} style={[styles.row, i > 0 && styles.sep]}>
                <T v="small" style={{ width: 92 }}>{DAY_NAME[weekdayOf(d)].slice(0, 3)}. {d.getDate()} {MONTHS_SHORT[d.getMonth()]}</T>
                <T v="label" style={{ flex: 1 }}>{fmtDuration(s.minutes)}</T>
                {s.quality ? <Row style={{ gap: 3 }}><Icon name="star" size={13} color={C.accent} /><T v="small">{s.quality}/5</T></Row> : null}
                <Icon name="chevron" size={14} color={C.text3} />
              </Pressable>
            );
          })}
        </Glass>
      </Screen>
      <SleepSheet visible={!!edit} date={edit ?? dateKey(now)} onClose={() => setEdit(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  big: { fontFamily: F.display, fontSize: THEME === 'A' ? 30 : 25, color: C.text, marginTop: 4, letterSpacing: THEME === 'A' ? 0 : -0.6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep },
});
