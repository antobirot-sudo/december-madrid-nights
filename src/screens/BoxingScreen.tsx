import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { C, F, S } from '../theme';
import { PosterTitle, Screen, useData } from '../components/layout';
import { Btn, Glass, Row, SectionTitle, T, useNow } from '../components/ui';
import { AnimRing, Rise } from '../components/anim';
import { Icon } from '../components/Icon';
import { Dots, EffortSheet, ReflexTest, RoundTimer, TestSheet } from '../components/boxing';
import { useStore } from '../store';
import { boxingPlan, bestOf, daysToFight, goalsProgress, qualityPoints, sessionsCount, testHistory } from '../lib/boxing';
import { Block, BoxSession, QUALITIES, TESTS, TestId } from '../data/boxing';
import { dateKey } from '../lib/time';
import { useNav } from '../nav';

export default function BoxingScreen() {
  const now = useNow();
  const data = useData();
  const nav = useNav();
  const key = dateKey(now);
  const setCheckin = useStore((s) => s.setCheckin);
  const removeBoxing = useStore((s) => s.removeBoxing);
  const plan = useMemo(() => boxingPlan(data, now), [data, now]);
  const pts = useMemo(() => qualityPoints(data, now), [data, now]);
  const goals = useMemo(() => goalsProgress(data), [data]);
  const j = daysToFight(data, now);
  const done = data.boxing.sessions.find((s) => s.date === key);
  const check = data.boxing.checkins[key];
  const [timer, setTimer] = useState<Block | null>(null);
  const [reflex, setReflex] = useState(false);
  const [test, setTest] = useState<TestId | null>(null);
  const [effort, setEffort] = useState<BoxSession | null>(null);
  const maxPts = Math.max(30, ...Object.values(pts));
  const r = plan.ready;

  return (
    <Screen title="Road to Boxing" scene="night" heroHeight={360} hero={<PosterTitle top="Road to" gold="Boxing" sub={j > 0 ? `J-${j} avant le ring avec ton oncle` : 'C’est le moment. Garde haute.'} />}>
      <Pressable onPress={() => nav.navigate('Training')} accessibilityLabel="Ma muscu">
        <Glass style={{ marginBottom: S.md }}>
          <Row style={{ gap: 12 }}>
            <Icon name="sport" size={22} color={C.champagne} />
            <View style={{ flex: 1 }}>
              <T v="h3">Ma muscu</T>
              <T v="small">Noter ma séance · mes records</T>
            </View>
            <Icon name="chevron" size={18} color={C.ivory50} />
          </Row>
        </Glass>
      </Pressable>

      {/* Forme du jour */}
      <Rise>
        <Glass blur strong>
          <Row style={{ gap: S.md, alignItems: 'center' }}>
            <AnimRing ratio={r.score / 100} size={86} stroke={8} tone={r.score >= 60 ? 'sage' : r.score >= 40 ? 'gold' : 'garnet'}>
              <Text style={styles.ringNum}>{r.score}</Text>
            </AnimRing>
            <View style={{ flex: 1 }}>
              <T v="eyebrow">Forme du jour</T>
              <T v="h2" style={{ marginTop: 2 }}>{r.label}</T>
              <T v="small" style={{ marginTop: 4 }} numberOfLines={2}>{r.reasons.join(' · ')}</T>
            </View>
          </Row>
          <Row style={{ gap: S.lg, marginTop: S.md }}>
            <View style={{ flex: 1 }}>
              <T v="label" style={{ fontSize: 13, marginBottom: 8 }}>Énergie</T>
              <Dots value={check?.energy} onChange={(n) => setCheckin(key, { energy: n })} tone={C.champagne} labels={['Vide', 'À fond']} />
            </View>
            <View style={{ flex: 1 }}>
              <T v="label" style={{ fontSize: 13, marginBottom: 8 }}>Courbatures</T>
              <Dots value={check?.soreness} onChange={(n) => setCheckin(key, { soreness: n })} tone={C.berry} labels={['Aucune', 'Fortes']} />
            </View>
          </Row>
        </Glass>
      </Rise>

      {/* Séance du jour */}
      <SectionTitle eyebrow="Ta préparation du jour" title={plan.session.title} />
      <Glass>
        <T v="body" style={{ color: C.ivory }}>{plan.why}</T>
        <T v="small" style={{ marginTop: 4, color: C.champagne }}>{plan.session.tagline}</T>
        {plan.session.blocks.map((b, i) => (
          <Pressable key={i} disabled={!b.rounds && !b.title.startsWith('Test')} onPress={() => (b.rounds ? setTimer(b) : setReflex(true))} style={[styles.block, i === 0 && { borderTopWidth: 0, marginTop: 6 }]}>
            <View style={styles.blockNum}><Text style={styles.blockNumTxt}>{i + 1}</Text></View>
            <View style={{ flex: 1 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="h3" style={{ flex: 1 }}>{b.title}</T>
                {b.min > 0 && <T v="small">{b.min} min</T>}
              </Row>
              <T v="small" style={{ marginTop: 3 }}>{b.detail}</T>
              {b.rounds && <Row style={{ gap: 6, marginTop: 8 }}><Icon name="play" size={13} color={C.champagne} /><T v="small" style={{ color: C.champagne }}>Lancer le chrono</T></Row>}
              {b.title.startsWith('Test') && <Row style={{ gap: 6, marginTop: 8 }}><Icon name="bolt" size={13} color={C.champagne} /><T v="small" style={{ color: C.champagne }}>Faire le test</T></Row>}
            </View>
          </Pressable>
        ))}
        {plan.session.blocks.some((b) => b.title.startsWith('Shadow')) && (
          <View style={styles.themes}>
            <T v="eyebrow" style={{ marginBottom: 6 }}>Thèmes des rounds</T>
            {plan.themes.slice(0, 6).map((t, i) => <T key={i} v="small" style={{ color: C.ivory, marginTop: 3 }}>{i + 1}. {t}</T>)}
          </View>
        )}
        {done ? (
          <Row style={{ gap: 10, marginTop: S.md }}>
            <Icon name="check" size={18} color={C.sage} stroke={2.4} />
            <T v="label" style={{ flex: 1, color: C.sage }}>Faite · {done.minutes} min · effort {done.effort}/10</T>
            <Pressable onPress={() => removeBoxing(key)} hitSlop={8}><T v="small">Annuler</T></Pressable>
          </Row>
        ) : (
          <Btn label={plan.session.focus === 'recup' ? 'Récupération faite' : 'Séance faite'} icon="check" style={{ marginTop: S.md }} onPress={() => setEffort(plan.session)} />
        )}
      </Glass>

      {/* Profil */}
      <SectionTitle eyebrow={`${sessionsCount(data)} séances depuis le début`} title="Profil du boxeur" />
      <Glass>
        <T v="small" style={{ marginBottom: 10 }}>Travail des 14 derniers jours, par qualité.</T>
        {QUALITIES.map((q) => (
          <Row key={q.id} style={{ gap: 10, marginTop: 8 }}>
            <T v="label" style={{ width: 100, fontSize: 13 }}>{q.label}</T>
            <View style={styles.track}><View style={[styles.fill, { width: `${Math.max(3, (pts[q.id] / maxPts) * 100)}%` }]} /></View>
          </Row>
        ))}
      </Glass>

      {/* Objectifs */}
      <SectionTitle eyebrow="Mesurés sur tes tests" title="Objectifs de Noël" />
      <Glass style={{ paddingVertical: 6 }}>
        {goals.map((g, i) => (
          <View key={g.test} style={[{ paddingVertical: 12 }, i > 0 && styles.sep]}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="label">{g.label}</T>
              <T v="small" style={{ color: g.ratio >= 1 ? C.sage : C.ivory70 }}>{g.base === null ? 'Test de départ à faire' : `${g.best} / ${g.target} ${g.unit}`}</T>
            </Row>
            <View style={[styles.track, { marginTop: 8 }]}><View style={[styles.fill, { width: `${Math.max(2, g.ratio * 100)}%`, backgroundColor: g.ratio >= 1 ? C.sage : C.champagne }]} /></View>
          </View>
        ))}
      </Glass>

      {/* Tests */}
      <SectionTitle eyebrow="Départ le 10 · final le 21" title="Tests" />
      <Glass style={{ paddingVertical: 6 }}>
        {TESTS.map((t, i) => {
          const h = testHistory(data, t.id);
          const best = bestOf(data, t.id);
          return (
            <Pressable key={t.id} onPress={() => (t.id === 'reflex' ? setReflex(true) : setTest(t.id))} style={[styles.testRow, i > 0 && styles.sep]}>
              <View style={{ flex: 1 }}>
                <T v="label">{t.label}</T>
                <T v="small">{h.length ? `Départ ${h[0].value} · record ${best} ${t.unit}` : 'Pas encore fait'}</T>
              </View>
              <View style={styles.testBtn}><T v="small" style={{ color: C.ink, fontFamily: F.semi }}>{h.length ? 'Refaire' : 'Faire'}</T></View>
            </Pressable>
          );
        })}
      </Glass>

      <Glass style={{ marginTop: S.md }}>
        <Row style={{ gap: 12 }}>
          <Icon name="flag" size={18} color={C.ivory50} />
          <T v="small" style={{ flex: 1 }}>En janvier : HYROX Youngstars Madrid en ligne de mire. Le cardio et la force que tu construis ici serviront aussi là-bas.</T>
        </Row>
      </Glass>

      <Btn label="Ma muscu" icon="sport" kind="ghost" style={{ marginTop: S.md }} onPress={() => nav.navigate('Training')} />

      <RoundTimer visible={!!timer} onClose={() => setTimer(null)} title={timer?.title ?? ''} rounds={timer?.rounds ?? null} themes={timer?.title.startsWith('Shadow') ? plan.themes : undefined} />
      <ReflexTest visible={reflex} onClose={() => setReflex(false)} day={key} />
      <TestSheet id={test} day={key} onClose={() => setTest(null)} />
      <EffortSheet session={effort} day={key} onClose={() => setEffort(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  ringNum: { fontFamily: F.bold, fontSize: 26, color: C.ivory, letterSpacing: -0.8 },
  block: { flexDirection: 'row', gap: 12, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.separator, alignItems: 'flex-start' },
  blockNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.garnetSoft, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  blockNumTxt: { fontFamily: F.bold, fontSize: 12, color: C.berry },
  themes: { marginTop: 8, padding: 12, borderRadius: 16, backgroundColor: C.fill },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: C.fill, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: C.berry },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.separator },
  testRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  testBtn: { backgroundColor: C.champagne, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
});
