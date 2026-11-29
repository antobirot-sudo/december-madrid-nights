import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { C, F, S } from '../theme';
import { PosterTitle, Screen, useData } from '../components/layout';
import { Btn, Glass, Row, Segmented, SectionTitle, T } from '../components/ui';
import { AnimRing } from '../components/anim';
import { Bars, HBar, LineChart } from '../components/charts';
import { allRecords, DayRecord, habitsFor, pointsBalance, weekSummary } from '../lib/logic';
import { DAY_NAME, DAY_SHORT, addDays, dateKey, fmtDuration, longDate, parseKey, weekdayOf } from '../lib/time';
import { JournalSheet } from '../components/JournalSheet';
import { ActivityIndicator, Linking } from 'react-native';
import { useStore } from '../store';
import { editUrl } from '../lib/sheetSync';
import { Icon } from '../components/Icon';
import { ADVENT_MAX } from '../data/advent';

type Range = '7' | '30' | 'all';

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export default function StatsScreen() {
  const data = useData();
  const [range, setRange] = useState<Range>('30');
  const [journal, setJournal] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const syncSheet = useStore((s) => s.syncSheet);
  const sync = data.sheetSync;
  const ago = sync.lastAt ? Math.round((Date.now() - new Date(sync.lastAt).getTime()) / 60000) : null;
  const agoTxt = ago === null ? 'jamais' : ago < 1 ? 'à l’instant' : ago < 60 ? `il y a ${ago} min` : ago < 1440 ? `il y a ${Math.round(ago / 60)} h` : `il y a ${Math.round(ago / 1440)} j`;
  const records = useMemo(() => allRecords(data), [data]);
  const now = new Date();

  const view: DayRecord[] = useMemo(() => {
    if (range === 'all') return records;
    const from = dateKey(addDays(now, -Number(range) + 1));
    return records.filter((r) => r.date >= from);
  }, [records, range]); // eslint-disable-line react-hooks/exhaustive-deps
  // si la période est vide (ex. pas encore de bilan), on montre les dernières journées connues
  const shown = view.length >= 3 ? view : records.slice(-Number(range === 'all' ? records.length : range));
  const fallback = shown !== view;

  const scoreAvg = Math.round(avg(shown.map((r) => r.score)));
  const best = shown.reduce<DayRecord | null>((b, r) => (!b || r.score > b.score ? r : b), null);
  const week = useMemo(() => weekSummary(data, now), [data]); // eslint-disable-line react-hooks/exhaustive-deps
  const habitsPct = (() => {
    const t = week.reduce((a, d) => a + d.habits, 0);
    return t ? week.reduce((a, d) => a + d.habitsDone, 0) / t : 0;
  })();
  const sessions = week.flatMap((d) => d.workouts).filter((w) => w.status !== 'rest').length;
  const nights = week.filter((d) => d.sleepMin !== null);
  const sleepAvg = avg(nights.map((d) => d.sleepMin ?? 0));
  const pts = pointsBalance(data);

  const byWeekday = Array.from({ length: 7 }, (_, i) => Math.round(avg(records.filter((r) => weekdayOf(parseKey(r.date)) === i).map((r) => r.score))));
  const bestWd = byWeekday.indexOf(Math.max(...byWeekday));
  const worstWd = byWeekday.indexOf(Math.min(...byWeekday));
  const lowScroll = records.filter((r) => r.scroll <= 30);
  const bigHw = records.filter((r) => r.homework >= 120);
  const smallHw = records.filter((r) => r.homework < 120);
  const highScroll = records.filter((r) => r.scroll >= 90);
  const minutes = { homework: avg(shown.map((r) => r.homework)), business: avg(shown.map((r) => r.business)), videos: avg(shown.map((r) => r.videos)), scroll: avg(shown.map((r) => r.scroll)) };
  const maxMin = Math.max(minutes.homework, minutes.business, minutes.videos, minutes.scroll, 60);
  const labels = shown.length > 1 ? [shown[0], shown[Math.floor(shown.length / 2)], shown[shown.length - 1]].map((r) => { const d = parseKey(r.date); return `${d.getDate()}/${d.getMonth() + 1}`; }) : [];

  return (
    <Screen title="Stats" scene="night" heroHeight={330} hero={<PosterTitle top="Stats" sub={`${records.length} journées suivies`} />}>
      {/* Synchronisation Google Sheets */}
      <Glass style={{ marginBottom: S.md, paddingVertical: 12 }}>
        <Row style={{ gap: 12 }}>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: sync.error ? 'rgba(255,69,58,0.18)' : 'rgba(48,209,88,0.18)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={sync.error ? 'close' : 'check'} size={15} color={sync.error ? '#FF6961' : '#30D158'} stroke={2.4} />
          </View>
          <View style={{ flex: 1 }}>
            <T v="label">Google Sheets</T>
            <T v="small" numberOfLines={2}>{sync.error && !syncing ? sync.error : `Synchronisé ${agoTxt}${sync.count ? ` · ${sync.count} journées` : ''}`}</T>
          </View>
          {syncing ? (
            <ActivityIndicator color={C.champagne} />
          ) : (
            <Btn small kind="ghost" label="Synchroniser" onPress={async () => { setSyncing(true); await syncSheet(); setSyncing(false); }} />
          )}
        </Row>
      </Glass>

      {/* Cette semaine en anneaux */}
      <Glass blur strong>
        <T v="eyebrow" style={{ marginBottom: S.md }}>Cette semaine</T>
        <Row style={{ justifyContent: 'space-between' }}>
          <RingStat label="Habitudes" ratio={habitsPct} value={`${Math.round(habitsPct * 100)}%`} tone="gold" />
          <RingStat label="Séances" ratio={sessions / 6} value={`${sessions}/6`} tone="amber" delay={120} />
          <RingStat label="Sommeil" ratio={sleepAvg / (data.settings.sleepTargetH * 60)} value={sleepAvg ? fmtDuration(sleepAvg).replace(' ', '') : '—'} tone="sage" delay={240} />
          <RingStat label="Avent" ratio={pts.earned / ADVENT_MAX} value={`${pts.balance}`} tone="garnet" delay={360} />
        </Row>
      </Glass>

      <SectionTitle eyebrow="Note de tes journées" title={`${scoreAvg}% en moyenne`} />
      <Segmented<Range> value={range} onChange={setRange} options={[{ key: '7', label: '7 jours' }, { key: '30', label: '30 jours' }, { key: 'all', label: 'Tout' }]} />
      <Glass style={{ marginTop: S.md }}>
        {fallback && <T v="small" style={{ marginBottom: 8 }}>Pas assez de bilans sur cette période : tes dernières journées connues.</T>}
        <LineChart values={shown.map((r) => r.score)} labels={labels} target={80} />
        {best && (
          <Row style={{ marginTop: S.md, gap: 8 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.berry }} />
            <T v="small" style={{ flex: 1 }}>Meilleure journée : {parseKey(best.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · {best.score}%</T>
          </Row>
        )}
        <Row style={{ gap: 8, marginTop: S.md }}>
          <Btn small kind="soft" icon="edit" label="Remplir le Sheet" onPress={() => Linking.openURL(editUrl(data.settings.sheetId))} />
          <Btn small kind="ghost" label="Noter dans l’appli" onPress={() => setJournal(true)} />
        </Row>
      </Glass>

      <SectionTitle eyebrow="Temps moyen par jour" title="Où va ton temps" />
      <Glass>
        <HBar label="Devoirs" value={minutes.homework} max={maxMin} display={fmtDuration(minutes.homework)} />
        <HBar label="Business" value={minutes.business} max={maxMin} display={fmtDuration(minutes.business)} />
        <HBar label="Vidéos pour apprendre" value={minutes.videos} max={maxMin} display={fmtDuration(minutes.videos)} color={C.amber} />
        <HBar label="Scroll" value={minutes.scroll} max={maxMin} display={fmtDuration(minutes.scroll)} color={C.berry} />
      </Glass>

      <SectionTitle eyebrow="Ce que disent tes données" title="Les leviers" />
      <Glass>
        <Insight
          big={`${Math.round(avg(lowScroll.map((r) => r.score)))}% vs ${Math.round(avg(highScroll.map((r) => r.score)))}%`}
          text={`Note moyenne les jours à 30 min de scroll ou moins (${lowScroll.length} jours) contre 1 h 30 ou plus (${highScroll.length} jours). Le scroll est ton levier n°1.`}
        />
        <Insight big={DAY_NAME[bestWd]} text={`Ton meilleur jour en moyenne (${byWeekday[bestWd]}%). Le ${DAY_NAME[worstWd].toLowerCase()} est le plus faible (${byWeekday[worstWd]}%) : c’est là qu’un bloc de travail planifié rapporte le plus.`} />
        <Insight
          big={`${Math.round(avg(bigHw.map((r) => r.score)))}% vs ${Math.round(avg(smallHw.map((r) => r.score)))}%`}
          text={`Note moyenne les jours avec 2 h de devoirs ou plus (${bigHw.length} jours) contre les autres. Tu fais ${fmtDuration(avg(records.map((r) => r.homework)))} de devoirs par jour en moyenne.`}
          last
        />
      </Glass>

      <SectionTitle eyebrow="Moyenne par jour de la semaine" title="Ton rythme" />
      <Glass>
        <Bars values={byWeekday.map((v) => Math.max(0, v - 50))} labels={DAY_SHORT} max={50} highlight={bestWd} />
        <T v="small" style={{ marginTop: 4 }}>Échelle de 50 à 100 %. En rouge : ton meilleur jour.</T>
      </Glass>

      <SectionTitle eyebrow="7 derniers jours" title="Régularité" />
      <Glass>
        <Row style={{ alignItems: 'flex-end', height: 130 }}>
          {week.map((d) => {
            const r1 = d.steps ? d.stepsDone / d.steps : 0;
            const r2 = habitsFor(data, d.date).length ? d.habitsDone / d.habits : 0;
            return (
              <View key={d.key} style={{ flex: 1, alignItems: 'center' }}>
                <Row style={{ alignItems: 'flex-end', gap: 3, height: 100 }}>
                  <View style={{ width: 9, borderRadius: 5, height: Math.max(6, r1 * 100), backgroundColor: C.champagne }} />
                  <View style={{ width: 9, borderRadius: 5, height: Math.max(6, r2 * 100), backgroundColor: C.berry }} />
                </Row>
                <Text style={{ fontFamily: F.semi, fontSize: 10, color: C.ivory50, marginTop: 6 }}>{DAY_SHORT[weekdayOf(d.date)]}</Text>
              </View>
            );
          })}
        </Row>
        <Row style={{ gap: 14, marginTop: 8 }}>
          <Row style={{ gap: 6 }}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: C.champagne }} /><T v="small">Routine</T></Row>
          <Row style={{ gap: 6 }}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: C.berry }} /><T v="small">Habitudes</T></Row>
        </Row>
      </Glass>
      <JournalSheet visible={journal} onClose={() => setJournal(false)} day={dateKey(now)} dayLabel={longDate(now)} />
    </Screen>
  );
}

function RingStat({ label, ratio, value, tone, delay }: { label: string; ratio: number; value: string; tone: 'gold' | 'garnet' | 'amber' | 'sage'; delay?: number }) {
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <AnimRing ratio={ratio} size={70} stroke={7} tone={tone} delay={delay}>
        <Text style={{ fontFamily: F.semi, fontSize: 13, color: C.ivory }}>{value}</Text>
      </AnimRing>
      <T v="small" style={{ fontSize: 11 }}>{label}</T>
    </View>
  );
}

function Insight({ big, text, last }: { big: string; text: string; last?: boolean }) {
  return (
    <View style={{ paddingBottom: last ? 0 : 14, marginBottom: last ? 0 : 14, borderBottomWidth: last ? 0 : 1, borderColor: C.ivory06 }}>
      <Text style={{ fontFamily: F.display, fontSize: 28, color: C.ivory }}>{big}</Text>
      <T v="body" style={{ marginTop: 2 }}>{text}</T>
    </View>
  );
}
