import React, { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRoute } from '@react-navigation/native';
import { C, F, S, THEME } from '../theme';
import { Head, Screen, useData } from '../components/layout';
import { Btn, Glass, Row, Sheet, T, success, tap } from '../components/ui';
import { AnimRing, Rise } from '../components/anim';
import { Icon } from '../components/Icon';
import { AdaptSheet, ExerciseSheet, LogSheet } from '../components/sheets';
import { Celebrate } from '../components/celebrate';
import { PlanExercise } from '../types';
import { exercisesFor, planFor, workoutsOn } from '../lib/nival';
import { DAY_NAME, MONTHS, parseKey } from '../lib/time';

const restLabel = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60}` : ''}` : `${s} s`);

/* « Voir ma séance » : groupes, exercices personnels, séries, répétitions, charges, repos, vidéos. */
export default function SessionScreen() {
  const route = useRoute();
  const { date } = route.params as { date: string };
  const data = useData();
  const d = parseKey(date);
  const plan = planFor(data, d);
  const blocks = exercisesFor(data, plan.groups);
  const done = workoutsOn(data, date);
  const [exSheet, setExSheet] = useState<{ group: string; ex: PlanExercise | null } | null>(null);
  const [adapt, setAdapt] = useState(false);
  const [log, setLog] = useState(false);
  const [timer, setTimer] = useState<{ name: string; sec: number } | null>(null);
  const [party, setParty] = useState<{ title: string; sub?: string; icon: string } | null>(null);
  const total = blocks.reduce((a, b) => a + b.list.length, 0);

  return (
    <View style={{ flex: 1 }}>
      <Screen title={plan.groups.length ? 'Ma séance' : 'Repos'} subtitle={`${DAY_NAME[(d.getDay() + 6) % 7]} ${d.getDate()} ${MONTHS[d.getMonth()]}${plan.status === 'light' ? ' · allégée' : plan.status === 'replace' ? ' · remplacée' : ''}`} k={2} heroHeight={270} back tabs={false}>
        <Glass strong>
          <Row style={{ gap: 14 }}>
            <View style={{ flex: 1 }}>
              <T v="eyebrow">Groupes musculaires</T>
              <View style={styles.chips}>
                {plan.groups.map((g, i) => (
                  <View key={g} style={styles.groupChip}><Text style={styles.groupIdx}>{i + 1}</Text><Text style={styles.groupTxt}>{g}</Text></View>
                ))}
              </View>
              {plan.extra ? <T v="small" style={{ marginTop: 8 }}>{plan.extra}</T> : null}
              {plan.status === 'light' && <T v="small" style={{ marginTop: 8, color: C.accent }}>Séance allégée : environ deux tiers des séries, sans aller à l’échec.</T>}
            </View>
          </Row>
          <Row style={{ gap: 10, marginTop: S.md }}>
            <Btn label="Adapter" icon="edit" kind="ghost" small onPress={() => setAdapt(true)} />
            <T v="small" style={{ flex: 1, textAlign: 'right' }}>{total} exercice{total > 1 ? 's' : ''}</T>
          </Row>
        </Glass>

        {blocks.map((b, bi) => (
          <Rise key={b.group} delay={bi * 50}>
            <Head eyebrow={`Groupe ${bi + 1}`} title={b.group} action={<Pressable hitSlop={8} onPress={() => setExSheet({ group: b.group, ex: null })}><Row style={{ gap: 4 }}><Icon name="plus" size={15} color={C.accent} /><T v="label" style={{ color: C.accent, fontSize: 14 }}>Exercice</T></Row></Pressable>} />
            {b.list.length === 0 ? (
              <Glass onPress={() => setExSheet({ group: b.group, ex: null })}>
                <Row style={{ gap: 10 }}>
                  <Icon name="plus" size={18} color={C.accent} />
                  <T v="body" style={{ flex: 1 }}>Ajoute tes exercices pour « {b.group} ». Ils reviendront chaque fois que ce groupe est au programme.</T>
                </Row>
              </Glass>
            ) : (
              <Glass style={{ paddingVertical: 4 }}>
                {b.list.map((e, i) => (
                  <Pressable key={e.id} onPress={() => setExSheet({ group: b.group, ex: e })} style={[styles.ex, i > 0 && styles.sep]}>
                    <View style={{ flex: 1 }}>
                      <T v="label">{e.name}</T>
                      <Row style={{ gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                        <Pill text={`${e.sets} × ${e.reps}`} strong />
                        <Pill text={e.kg ? `${String(e.kg).replace('.', ',')} kg` : 'Poids du corps'} />
                        <Pressable onPress={() => { tap(); setTimer({ name: e.name, sec: e.restSec }); }} hitSlop={6}><Pill text={`Repos ${restLabel(e.restSec)}`} icon="timer" /></Pressable>
                        {e.video ? <Pressable onPress={() => Linking.openURL(e.video!).catch(() => {})} hitSlop={6}><Pill text="Vidéo" icon="video" /></Pressable> : null}
                      </Row>
                      {e.note ? <T v="small" style={{ marginTop: 6 }}>{e.note}</T> : null}
                    </View>
                    <Icon name="chevron" size={15} color={C.text3} />
                  </Pressable>
                ))}
              </Glass>
            )}
          </Rise>
        ))}

        {done.length > 0 && (
          <Glass style={{ marginTop: S.lg }}>
            <Row style={{ gap: 10 }}>
              <Icon name="check" size={18} color={C.good} stroke={2.4} />
              <T v="label" style={{ flex: 1 }}>Déjà enregistrée : {done.map((w) => w.title).join(', ')}</T>
            </Row>
          </Glass>
        )}
        <Btn label="Séance terminée · Enregistrer" icon="check" style={{ marginTop: S.lg }} onPress={() => setLog(true)} />
      </Screen>

      {exSheet && <ExerciseSheet visible group={exSheet.group} ex={exSheet.ex} onClose={() => setExSheet(null)} />}
      <AdaptSheet visible={adapt} onClose={() => setAdapt(false)} date={date} groups={data.program[(d.getDay() + 6) % 7]?.groups ?? []} />
      <LogSheet visible={log} date={date} groups={plan.groups} onClose={() => setLog(false)} onSaved={({ newRecords }) => setParty(newRecords.length ? { title: 'Nouveau record', sub: newRecords.join(' · '), icon: 'trophy' } : { title: 'Séance enregistrée', sub: 'Bien joué.', icon: 'check' })} />
      <RestTimer t={timer} onClose={() => setTimer(null)} />
      <Celebrate show={!!party} title={party?.title ?? ''} sub={party?.sub} icon={party?.icon} onDone={() => setParty(null)} />
    </View>
  );
}

function Pill({ text, icon, strong }: { text: string; icon?: string; strong?: boolean }) {
  return (
    <View style={[styles.pill, strong && { backgroundColor: C.accentSoft }]}>
      {icon && <Icon name={icon} size={12} color={strong ? C.accent : C.text2} stroke={1.8} />}
      <Text style={[styles.pillTxt, strong && { color: C.accent }]}>{text}</Text>
    </View>
  );
}

/* Chrono de repos : anneau qui se vide, vibration à la fin. */
function RestTimer({ t, onClose }: { t: { name: string; sec: number } | null; onClose: () => void }) {
  const [left, setLeft] = useState(0);
  const end = useRef(0);
  useEffect(() => {
    if (!t) return;
    end.current = Date.now() + t.sec * 1000;
    setLeft(t.sec);
    const i = setInterval(() => {
      const l = Math.max(0, Math.round((end.current - Date.now()) / 1000));
      setLeft(l);
      if (l === 0) { clearInterval(i); success(); }
    }, 250);
    return () => clearInterval(i);
  }, [t]);
  if (!t) return null;
  return (
    <Sheet visible onClose={onClose} title="Repos">
      <View style={{ alignItems: 'center', paddingVertical: S.md }}>
        <AnimRing ratio={t.sec ? left / t.sec : 0} size={200} stroke={12}>
          <Text style={{ fontFamily: F.display, fontSize: THEME === 'A' ? 56 : 48, color: C.text, fontVariant: ['tabular-nums'] }}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</Text>
        </AnimRing>
        <T v="small" style={{ marginTop: S.md }}>{left === 0 ? 'C’est reparti.' : t.name}</T>
      </View>
      <Row style={{ gap: 10 }}>
        <Btn label="+ 30 s" kind="ghost" style={{ flex: 1 }} onPress={() => { end.current += 30000; }} />
        <Btn label={left === 0 ? 'Fermer' : 'Passer'} style={{ flex: 1 }} onPress={onClose} />
      </Row>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  groupChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 6, paddingRight: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: C.fill },
  groupIdx: { fontFamily: F.semi, fontSize: 11, color: C.onAccent, backgroundColor: C.accent, width: 20, height: 20, borderRadius: 10, textAlign: 'center', lineHeight: 20, overflow: 'hidden' },
  groupTxt: { fontFamily: F.semi, fontSize: 13.5, color: C.text },
  ex: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: C.fill },
  pillTxt: { fontFamily: F.semi, fontSize: 12, color: C.text2 },
});
