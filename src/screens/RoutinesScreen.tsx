import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { C, F, S } from '../theme';
import { PosterTitle, Screen, Tagline, useData } from '../components/layout';
import { Btn, Chip, Glass, Row, Segmented, SectionTitle, T, TimePill, TimeSheet, Toggle, tap, IconBtn } from '../components/ui';
import { Icon } from '../components/Icon';
import { ModePicker, SleepSheet, StepSheet } from '../components/sheets';
import { useStore } from '../store';
import { Block, Mode, Step } from '../types';
import { logFor, plannedSleep, resolveMode, sportFor, stepsFor } from '../lib/logic';
import { addMin, dateKey, fmtDuration, sleepDuration, uid, DAY_SHORT } from '../lib/time';
import { MODE_LABEL } from '../data/defaults';

const SCENE: Record<Block, 'dawn' | 'plaza' | 'night'> = { morning: 'dawn', day: 'plaza', night: 'night' };
const TITLES: Record<Block, { top: string; gold: string; sub: string; tag: string; tagSub?: string }> = {
  morning: { top: 'Morning', gold: 'Routine', sub: 'Décembre — focus & énergie', tag: 'Sommeil avant entraînement.', tagSub: 'Pas de devoirs le matin pendant les semaines chargées.' },
  day: { top: 'Après', gold: 'les cours', sub: 'Devoirs, puis ton projet', tag: 'Le plus dur d’abord.' },
  night: { top: 'Night', gold: 'Routine', sub: 'Décembre — ralentir', tag: 'Objectif : 8 à 10 h de sommeil', tagSub: 'Avancer le coucher quand c’est possible.' },
};

export default function RoutinesScreen() {
  const data = useData();
  const now = new Date();
  const key = dateKey(now);
  const todayMode = resolveMode(data.settings, now);
  const [block, setBlock] = useState<Block>(now.getHours() >= 15 ? 'night' : 'morning');
  const [mode, setMode] = useState<Mode>(todayMode);
  const [edit, setEdit] = useState<{ step: Step; isNew?: boolean } | null>(null);
  const [timeFor, setTimeFor] = useState<Step | null>(null);
  const [sleepOpen, setSleepOpen] = useState(false);

  const updateStep = useStore((s) => s.updateStep);
  const updateLog = useStore((s) => s.updateLog);
  const setSettings = useStore((s) => s.setSettings);

  const steps = useMemo(() => [...data.modes[mode].steps].filter((s) => s.block === block).sort((a, b) => a.time.localeCompare(b.time)), [data, mode, block]);
  const todaysEffective = useMemo(() => stepsFor(data, now), [data]); // eslint-disable-line react-hooks/exhaustive-deps
  const log = logFor(data, key);
  const sport = sportFor(data, now);
  const planned = plannedSleep(data, now);
  const st = data.settings;

  const sleepStep = data.modes[mode].steps.find((s) => s.kind === 'sleep');
  const wakeStep = data.modes[mode].steps.find((s) => s.kind === 'wake');
  const inBed = sleepStep && wakeStep ? sleepDuration(sleepStep.time, wakeStep.time) : 0;

  const t = TITLES[block];

  const earlier = () => {
    // avance coucher + déconnexion + préparation de 15 min
    data.modes[mode].steps.filter((s) => ['sleep', 'winddown', 'prep'].includes(s.kind)).forEach((s) => updateStep(mode, s.id, { time: addMin(s.time, -15) }));
  };

  return (
    <Screen title={block === 'morning' ? 'Matin' : block === 'day' ? 'Après-midi' : 'Soir'} scene={SCENE[block]} heroHeight={380} hero={<PosterTitle top={t.top} gold={t.gold} sub={block === 'night' && mode === 'intense' ? '2 semaines intenses' : t.sub} />}>
      <Segmented<Block>
        value={block}
        onChange={setBlock}
        options={[
          { key: 'morning', label: 'Matin' },
          { key: 'day', label: 'Après-midi' },
          { key: 'night', label: 'Soir' },
        ]}
      />
      <Row style={{ gap: 8, marginTop: S.md, flexWrap: 'wrap' }}>
        <T v="small" style={{ marginRight: 4 }}>Routine du mode</T>
        {(['normal', 'intense', 'weekend'] as Mode[]).map((m) => (
          <Chip key={m} label={MODE_LABEL[m] + (m === todayMode ? ' · auj.' : '')} active={mode === m} onPress={() => setMode(m)} />
        ))}
      </Row>

      {block === 'morning' && mode === todayMode && mode !== 'weekend' && (
        <Glass style={{ marginTop: S.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <T v="h3">Matin chargé (aujourd’hui)</T>
              <T v="small" style={{ marginTop: 2 }}>Séance raccourcie à 12 min facultatives. Réveil et petit-déjeuner intacts.</T>
            </View>
            <Toggle value={!!log.busyMorning} onChange={(v) => updateLog(key, (l) => ({ ...l, busyMorning: v }))} />
          </Row>
          <Row style={{ justifyContent: 'space-between', marginTop: S.md }}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <T v="h3">Réveil plus tard sans séance</T>
              <T v="small" style={{ marginTop: 2 }}>Les jours sans sport le matin, +{st.lateWakeMinutes} min de sommeil.</T>
            </View>
            <Toggle value={st.lateWakeOnRestDays} onChange={(v) => setSettings({ lateWakeOnRestDays: v })} />
          </Row>
          <Pressable onPress={() => setSleepOpen(true)} style={styles.inline}>
            <Icon name="bed" size={17} color={C.champagne} />
            <T v="label" style={{ flex: 1 }}>
              {log.sleep ? `Nuit : ${log.sleep.bed} → ${log.sleep.wake} (${fmtDuration(sleepDuration(log.sleep.bed, log.sleep.wake))})` : 'Enregistrer ma vraie nuit'}
            </T>
            <Icon name="chevron" size={14} color={C.ivory50} />
          </Pressable>
          <T v="small" style={{ marginTop: S.sm }}>
            Aujourd’hui : {sport.session ? `${sport.session.title}${sport.morning ? ' · le matin' : ''}` : 'récupération'}
            {log.restInstead ? ' (repos choisi)' : ''}.
          </T>
        </Glass>
      )}

      {block === 'night' && (
        <Glass style={{ marginTop: S.md }}>
          <T v="eyebrow">Fenêtre de sommeil · {MODE_LABEL[mode]}</T>
          <Row style={{ marginTop: 8, alignItems: 'flex-end', gap: 10 }}>
            <T v="title">{sleepStep?.time ?? '—'} → {wakeStep?.time ?? '—'}</T>
            <T v="small" style={{ paddingBottom: 5 }}>{fmtDuration(inBed)} au lit</T>
          </Row>
          <T v="body" style={{ marginTop: 6 }}>
            {inBed <= 480
              ? '8 h au lit ne font pas 8 h de sommeil : le temps d’endormissement et les réveils en retirent. Dès que la charge le permet, couche-toi plus tôt.'
              : 'Belle marge de sommeil. Garde cette heure les soirs de semaine.'}
          </T>
          <Btn small kind="soft" icon="moon" label="Avancer le coucher de 15 min" style={{ marginTop: S.md, alignSelf: 'flex-start' }} onPress={earlier} />
        </Glass>
      )}

      {block === 'night' && (
        <>
          <SectionTitle eyebrow="Période" title="Mode de la semaine" />
          <ModePicker />
        </>
      )}

      <SectionTitle
        eyebrow={`${steps.length} étapes · mode ${MODE_LABEL[mode]}`}
        title="Programme"
        action={
          <IconBtn
            name="plus"
            color={C.champagne}
            onPress={() =>
              setEdit({
                isNew: true,
                step: { id: uid(), time: block === 'morning' ? '07:30' : block === 'day' ? '17:00' : '21:30', title: 'Nouvelle étape', desc: '', block, kind: 'other', days: mode === 'weekend' ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4], notify: false },
              })
            }
          />
        }
      />
      <Glass style={{ paddingVertical: 6 }}>
        {steps.length === 0 && <T v="body" style={{ paddingVertical: S.md }}>Aucune étape. Ajoute-en une avec +.</T>}
        {steps.map((s, i) => {
          const eff = mode === todayMode ? todaysEffective.find((x) => x.id === s.id) : undefined;
          const hiddenToday = mode === todayMode && !eff && s.days.includes(((now.getDay() + 6) % 7) as never);
          return (
            <View key={s.id} style={[styles.step, i > 0 && styles.sep]}>
              <T style={styles.num}>{String(i + 1).padStart(2, '0')}</T>
              <Pressable style={{ flex: 1 }} onPress={() => { tap(); setEdit({ step: s }); }}>
                <T v="h3" numberOfLines={1}>{s.title}</T>
                <T v="small" numberOfLines={2}>
                  {s.sportOnly ? 'Jours de séance · ' : ''}
                  {s.days.length === 7 ? 'Tous les jours' : s.days.map((d) => DAY_SHORT[d]).join(' ')}
                  {eff && eff.time !== s.time ? ` · aujourd’hui ${eff.time}` : ''}
                  {hiddenToday ? ' · pas aujourd’hui' : ''}
                </T>
              </Pressable>
              <TimePill value={s.time} onPress={() => setTimeFor(s)} />
              <IconBtn name={s.notify ? 'bell' : 'belloff'} size={18} color={s.notify ? C.champagne : C.ivory30} onPress={() => updateStep(mode, s.id, { notify: !s.notify })} />
            </View>
          );
        })}
      </Glass>
      <T v="small" style={{ marginTop: S.sm, textAlign: 'center' }}>Touche l’heure pour la changer, la ligne pour tout modifier, la cloche pour le rappel.</T>
      <Tagline text={t.tag} sub={t.tagSub} />

      <StepSheet visible={!!edit} step={edit?.step ?? null} isNew={edit?.isNew} mode={mode} onClose={() => setEdit(null)} />
      <TimeSheet visible={!!timeFor} value={timeFor?.time ?? '07:00'} title={timeFor?.title} onClose={() => setTimeFor(null)} onPick={(tm) => timeFor && updateStep(mode, timeFor.id, { time: tm })} />
      <SleepSheet visible={sleepOpen} onClose={() => setSleepOpen(false)} day={key} plannedBed={planned.bed} plannedWake={planned.wake} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  num: { fontFamily: F.displayItalic, fontSize: 30, color: C.champagne, width: 40 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.ivory12 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: S.md, paddingTop: S.md, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.ivory12 },
});
