import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { C, F } from '../theme';
import { Icon } from './Icon';
import { tap } from './ui';
import { useTone } from '../signal/tone';
import { AppData } from '../lib/logic';
import { planFor, weekDates, workoutsOn } from '../lib/nival';
import { DAY_SHORT, dateKey } from '../lib/time';

/* Semaine compacte : un rond par jour, coché si une séance a été faite. */
export function WeekDots({ data, now, selected, onSelect, showDates }: { data: AppData; now: Date; selected?: string; onSelect?: (k: string) => void; showDates?: boolean }) {
  const t = useTone();
  const days = weekDates(now);
  const today = dateKey(now);
  return (
    <View style={styles.row}>
      {days.map((d, i) => {
        const k = dateKey(d);
        const done = workoutsOn(data, k).length > 0;
        const plan = planFor(data, d);
        const rest = plan.status === 'rest' || plan.status === 'cancel';
        const isSel = selected === k;
        const isToday = k === today;
        const body = (
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Text style={[styles.lbl, (isToday || isSel) && { color: C.text }]}>{DAY_SHORT[i]}</Text>
            <View style={[styles.dot, done && { backgroundColor: t.soft, borderColor: t.rim }, !done && isToday && { borderColor: t.a, borderWidth: 2 }, isSel && !done && { borderColor: C.text }]}>
              {done ? <Icon name="check" size={15} color={C.text} stroke={2.4} /> : showDates ? <Text style={[styles.num, rest && { color: C.text3 }]}>{d.getDate()}</Text> : rest ? <View style={styles.dash} /> : null}
            </View>
          </View>
        );
        return onSelect ? (
          <Pressable key={k} style={{ flex: 1 }} onPress={() => { tap(); onSelect(k); }} accessibilityLabel={`${DAY_SHORT[i]} ${d.getDate()}`}>{body}</Pressable>
        ) : (
          <View key={k} style={{ flex: 1 }}>{body}</View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  lbl: { fontFamily: F.semi, fontSize: 12, color: C.text3 },
  dot: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.4, borderColor: C.sep, alignItems: 'center', justifyContent: 'center' },
  done: { backgroundColor: C.accent, borderColor: C.accent },
  today: { borderColor: C.accent, borderWidth: 2 },
  num: { fontFamily: F.semi, fontSize: 12.5, color: C.text2 },
  dash: { width: 8, height: 2, borderRadius: 1, backgroundColor: C.text3 },
});
