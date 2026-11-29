import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C, F, S } from '../theme';
import { Btn, Row, Sheet, T, success, tap } from './ui';
import { Icon } from './Icon';
import { useStore } from '../store';
import { HABIT_GUIDE, KIND_GUIDE } from '../data/guides';
import { Habit } from '../types';
import { DayStep } from '../lib/logic';

function Steps({ items }: { items: string[] }) {
  return (
    <View style={{ gap: 12, marginTop: 10 }}>
      {items.map((t, i) => (
        <Row key={i} style={{ gap: 12, alignItems: 'flex-start' }}>
          <View style={styles.n}><Text style={styles.nTxt}>{i + 1}</Text></View>
          <T v="body" style={{ flex: 1, color: C.ivory }}>{t}</T>
        </Row>
      ))}
    </View>
  );
}

/* Fiche « comment faire » d'une habitude */
export function HabitGuideSheet({ habit, day, onClose }: { habit: Habit | null; day: string; onClose: () => void }) {
  const on = useStore((s) => (habit ? !!s.logs[day]?.habits?.[habit.id] : false));
  const toggleHabit = useStore((s) => s.toggleHabit);
  const g = habit ? HABIT_GUIDE[habit.id] : undefined;
  return (
    <Sheet visible={!!habit} onClose={onClose} title={habit?.title}>
      {g ? (
        <>
          <T v="eyebrow">Pourquoi</T>
          <T v="body" style={{ marginTop: 6 }}>{g.why}</T>
          <T v="eyebrow" style={{ marginTop: S.lg }}>Comment faire</T>
          <Steps items={g.how} />
          <View style={styles.done}>
            <Icon name="check" size={16} color={C.sage} stroke={2.4} />
            <T v="small" style={{ flex: 1, color: C.ivory }}><Text style={{ fontFamily: F.semi }}>À cocher quand : </Text>{g.done}</T>
          </View>
        </>
      ) : (
        <T v="body">Habitude perso : modifie-la depuis l’onglet Habitudes (crayon).</T>
      )}
      {habit && (
        <Btn
          label={on ? 'Décocher' : 'C’est fait'}
          icon={on ? undefined : 'check'}
          kind={on ? 'ghost' : 'primary'}
          style={{ marginTop: S.lg }}
          onPress={() => { toggleHabit(day, habit.id); if (!on) success(); onClose(); }}
        />
      )}
    </Sheet>
  );
}

/* Fiche d'une étape de la journée */
export function StepGuideSheet({ step, day, onClose, onPostpone }: { step: DayStep | null; day: string; onClose: () => void; onPostpone: (s: DayStep) => void }) {
  const toggleStep = useStore((s) => s.toggleStep);
  const tips = step ? KIND_GUIDE[step.kind] ?? [] : [];
  return (
    <Sheet visible={!!step} onClose={onClose} title={step?.title}>
      {step && (
        <>
          <Row style={{ gap: 8 }}>
            <Icon name="clock" size={15} color={C.champagne} />
            <T v="label" style={{ color: C.champagne }}>{step.time}{step.postponed ? ` · reportée (prévue ${step.originalTime})` : ''}</T>
          </Row>
          {step.desc ? <T v="body" style={{ marginTop: 10, color: C.ivory }}>{step.desc}</T> : null}
          {tips.length > 0 && (
            <>
              <T v="eyebrow" style={{ marginTop: S.lg }}>Comment faire</T>
              <Steps items={tips} />
            </>
          )}
          <Row style={{ gap: 10, marginTop: S.lg }}>
            <Btn label={step.done ? 'Annuler' : 'Fait'} icon={step.done ? undefined : 'check'} kind={step.done ? 'ghost' : 'primary'} style={{ flex: 1 }} onPress={() => { toggleStep(day, step.id); if (!step.done) success(); onClose(); }} />
            {!step.done && <Btn label="Reporter" icon="snooze" kind="ghost" style={{ flex: 1 }} onPress={() => { tap(); onClose(); onPostpone(step); }} />}
          </Row>
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  n: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.champagneSoft, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  nTxt: { fontFamily: F.bold, fontSize: 12, color: C.champagne },
  done: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: S.lg, padding: 14, borderRadius: 16, backgroundColor: 'rgba(120,160,130,0.12)' },
});
