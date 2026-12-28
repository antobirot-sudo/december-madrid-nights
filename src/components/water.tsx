import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { C, S } from '../theme';
import { Btn, Chip, Field, IconBtn, Row, Sheet, T } from './ui';
import { Label, NumField } from './forms';
import { useData } from './layout';
import { useStore } from '../store';
import { engine } from '../signal/engine';
import { haptic } from '../lib/haptics';
import { toast } from './toast';
import { dateKey, uid } from '../lib/time';

/** Ajoute de l’eau : la goutte tombe, le niveau monte, et tu peux annuler. */
export function pour(ml: number, label?: string, date = dateKey(new Date())) {
  const s = useStore.getState(), id = s.addWater(date, ml, label);
  engine.addDrop(); haptic.confirm();
  toast(`+ ${ml} ml${label ? ` · ${label}` : ''}`, () => useStore.getState().removeWaterEntry(date, id));
}
export function WaterSheet({ visible, onClose, date }: { visible: boolean; onClose: () => void; date?: string }) {
  const data = useData(), setContainers = useStore((s) => s.setContainers);
  const [ml, setMl] = useState<number | undefined>(), [edit, setEdit] = useState(false), [nl, setNl] = useState(''), [nm, setNm] = useState<number | undefined>(), [k, setK] = useState(0);
  const go = (v: number, l?: string) => { pour(v, l, date); onClose(); };
  return (
    <Sheet visible={visible} onClose={() => { setEdit(false); onClose(); }} title={edit ? 'Mes contenants' : 'Ajouter de l’eau'}>
      {!edit ? <>
        <View style={st.grid}>{data.containers.map((c) => <Btn key={c.id} kind="soft" label={`${c.ml} ml`} style={{ flexBasis: '47%', flexGrow: 1 }} onPress={() => go(c.ml, c.label)} />)}</View>
        <Label>Autre quantité</Label>
        <Row style={{ gap: 10 }}><View style={{ flex: 1 }}><NumField key={String(visible)} value={undefined} onChange={setMl} placeholder="Ex. 400" suffix="ml" /></View><Btn small label="Ajouter" disabled={!ml || ml <= 0 || ml > 3000} onPress={() => go(Math.round(ml!))} /></Row>
        <Chip label="Modifier mes contenants" icon="edit" onPress={() => setEdit(true)} />
      </> : <>
        {data.containers.map((c) => <Row key={c.id} style={{ minHeight: 52, gap: 10 }}><T v="label" style={{ flex: 1 }}>{c.label}</T><T v="body">{c.ml} ml</T><IconBtn name="trash" label={`Supprimer ${c.label}`} size={16} color={C.text3} onPress={() => setContainers(data.containers.filter((x) => x.id !== c.id))} /></Row>)}
        <Label>Nouveau contenant</Label>
        <Field value={nl} onChangeText={setNl} placeholder="Nom (ex. Gourde de sport)" /><View style={{ height: 8 }} /><NumField key={k} value={nm} onChange={setNm} placeholder="Contenance" suffix="ml" />
        <Btn label="Ajouter ce contenant" kind="soft" style={{ marginTop: S.md }} disabled={!nl.trim() || !nm || nm > 3000} onPress={() => { setContainers([...data.containers, { id: uid(), label: nl.trim(), ml: Math.round(nm!) }]); setNl(''); setNm(undefined); setK((x) => x + 1); }} />
        <Btn label="Terminé" style={{ marginTop: 10 }} onPress={() => setEdit(false)} />
      </>}
    </Sheet>
  );
}
const st = StyleSheet.create({ grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 } });
