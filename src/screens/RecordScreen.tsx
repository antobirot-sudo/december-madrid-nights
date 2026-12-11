import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRoute } from '@react-navigation/native';
import { C, F, S, THEME } from '../theme';
import { Head, Screen, useData } from '../components/layout';
import { Btn, Glass, IconBtn, Row, T } from '../components/ui';
import { Rise } from '../components/anim';
import { Icon } from '../components/Icon';
import { LineChart } from '../components/charts';
import { RecordDefSheet, RecordEntrySheet } from '../components/sheets';
import { Celebrate } from '../components/celebrate';
import { useStore } from '../store';
import { useNav } from '../nav';
import { bestOf, entriesOf, fmtVal } from '../lib/nival';
import { MONTHS, MONTHS_SHORT, parseKey } from '../lib/time';

export default function RecordScreen() {
  const { id } = useRoute().params as { id: string };
  const data = useData();
  const nav = useNav();
  const removeDef = useStore((s) => s.removeRecordDef);
  const removeEntry = useStore((s) => s.removeRecordEntry);
  const [add, setAdd] = useState(false);
  const [edit, setEdit] = useState(false);
  const [party, setParty] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const def = data.recordDefs.find((d) => d.id === id);
  if (!def) return <Screen title="Record" back tabs={false}><T v="body">Ce record n’existe plus.</T></Screen>;
  const es = entriesOf(data, def.id);
  const best = bestOf(def, es);
  const first = es[0];
  const vals = es.slice(-20).map((e) => e.value);
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = Math.max(1, (hi - lo) * 0.2);
  const diff = best && first && es.length > 1 ? best.value - first.value : null;
  const fmtD = (k: string) => { const d = parseKey(k); return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`; };

  return (
    <View style={{ flex: 1 }}>
      <Screen title={def.name} subtitle={def.better === 'up' ? 'Plus c’est haut, mieux c’est' : 'Plus c’est bas, mieux c’est'} k={1} heroHeight={240} back tabs={false}>
        <Rise>
          <Glass strong>
            <Row style={{ alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <T v="eyebrow">Record</T>
                <Text style={styles.best}>{best ? fmtVal(best.value, def.unit) : '—'}</Text>
                <T v="small">{best ? `le ${fmtD(best.date)}` : 'Ajoute ta première mesure'}</T>
              </View>
              {diff !== null && diff !== 0 && (
                <View style={styles.delta}>
                  <Icon name="progress" size={13} color={C.accent} />
                  <Text style={styles.deltaTxt}>{diff > 0 ? '+' : ''}{fmtVal(diff, def.unit)} depuis le début</Text>
                </View>
              )}
            </Row>
            <Btn label="Ajouter une mesure" icon="plus" style={{ marginTop: S.md }} onPress={() => setAdd(true)} />
          </Glass>
        </Rise>

        {es.length >= 2 && (
          <>
            <Head eyebrow={`${es.length} mesures`} title="Évolution" />
            <Glass>
              <LineChart values={vals} min={lo - pad} max={hi + pad} height={170} labels={[fmtD(es[Math.max(0, es.length - 20)].date).slice(0, -5), fmtD(es[es.length - 1].date).slice(0, -5)]} />
            </Glass>
          </>
        )}

        <Head title="Historique" action={<IconBtn name="edit" size={17} color={C.text2} onPress={() => setEdit(true)} />} />
        {es.length === 0 ? (
          <Glass><T v="body">Aucune mesure.</T></Glass>
        ) : (
          <Glass style={{ paddingVertical: 4 }}>
            {[...es].reverse().map((e, i) => (
              <Row key={e.id} style={[styles.row, i > 0 && styles.sep]}>
                {e.id === best?.id ? <Icon name="trophy" size={15} color={C.accent} /> : <View style={{ width: 15 }} />}
                <View style={{ flex: 1 }}>
                  <T v="label">{fmtVal(e.value, def.unit)}</T>
                  <T v="small">{fmtD(e.date)}{e.note ? ` · ${e.note}` : ''}</T>
                </View>
                <IconBtn name="trash" size={14} color={C.text3} onPress={() => removeEntry(e.id)} />
              </Row>
            ))}
          </Glass>
        )}
        {confirmDel ? (
          <Row style={{ gap: 10, marginTop: S.lg }}>
            <Btn label="Annuler" kind="ghost" style={{ flex: 1 }} onPress={() => setConfirmDel(false)} />
            <Btn label="Supprimer tout" kind="danger" style={{ flex: 1 }} onPress={() => { removeDef(def.id); nav.goBack(); }} />
          </Row>
        ) : (
          <Pressable onPress={() => setConfirmDel(true)} style={{ alignSelf: 'center', marginTop: S.lg, padding: 8 }}>
            <T v="small" style={{ color: C.bad }}>Supprimer ce record et son historique</T>
          </Pressable>
        )}
      </Screen>
      <RecordEntrySheet visible={add} def={def} onClose={() => setAdd(false)} onRecord={(isBest) => isBest && setParty(true)} />
      <RecordDefSheet visible={edit} def={def} onClose={() => setEdit(false)} />
      <Celebrate show={party} icon="trophy" title="Nouveau record" sub={def.name} onDone={() => setParty(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  best: { fontFamily: F.display, fontSize: THEME === 'A' ? 46 : 38, color: C.text, letterSpacing: THEME === 'A' ? 0 : -1, marginTop: 4 },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: C.accentSoft, maxWidth: 170 },
  deltaTxt: { fontFamily: F.semi, fontSize: 12, color: C.accent, flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep },
});
