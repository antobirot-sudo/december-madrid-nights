import React, { useEffect, useState } from 'react';
import { Image, Platform, View } from 'react-native';
import * as FS from 'expo-file-system/legacy';
import { C } from '../theme';
import { useStore } from '../store';
import { useVault } from '../vault';
import { Archive, archives } from '../lib/archives';
import { fullDay, plural } from '../lib/format';
import { Empty, Item, Line, Press, Row, T } from '../ui/base';
import { island } from '../ui/Island';
import { Confirm, Sheet } from '../ui/Sheet';
import { Screen, useData } from '../ui/Screen';

export default function ArchivesScreen() {
  const d = useData(), vault = useVault(), [open, setOpen] = useState<Archive | null>(null), [photos, setPhotos] = useState(false), [del, setDel] = useState<string | null>(null);
  useEffect(() => { if (vault.state === 'loading') vault.load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const list = archives(d, vault.notes), pics = d.face?.photos ?? [];
  const remove = (uri: string) => { useStore.setState((s) => ({ face: { ...s.face, photos: s.face.photos.filter((p) => p.uri !== uri) } })); if (Platform.OS !== 'web' && FS.documentDirectory && uri.startsWith(FS.documentDirectory)) FS.deleteAsync(uri, { idempotent: true }).catch(() => {}); setDel(null); island('Photo supprimée', { icon: 'trash', feel: 'light' }); };
  return (
    <Screen scene="mist" line={0.3} tall={0.5} fadeFrom={0.3} back gear={false} title="Archives" sub="Ce que tu avais noté avant">
      <T v="small" style={{ marginTop: 10, marginBottom: 8 }}>Ces données viennent des versions précédentes. Elles restent sur ton téléphone et font partie de chaque export.</T>
      {list.map((a, i) => <Item key={a.id} title={a.title} value={plural(a.rows.length, 'entrée')} onPress={() => setOpen(a)} last={i === list.length - 1 && !pics.length} />)}
      {pics.length > 0 && <Item title="Photos du visage" value={plural(pics.length, 'photo')} onPress={() => setPhotos(true)} last />}
      {vault.state === 'error' && <T v="small" style={{ marginTop: 12 }}>Le journal de santé chiffré n’a pas pu être ouvert sur ce téléphone. Son contenu est conservé tel quel.</T>}
      {!list.length && !pics.length && <Empty title="Rien dans les archives" />}
      <Sheet visible={!!open} onClose={() => setOpen(null)} title={open?.title}>{open?.rows.map((r, i) => <View key={i}><View style={{ paddingVertical: 12 }}><T v="strong">{r.title}</T>{r.sub ? <T v="small">{r.sub}</T> : null}{r.text ? <T style={{ marginTop: 4, fontSize: 15, lineHeight: 22 }} selectable>{r.text}</T> : null}</View>{i < open.rows.length - 1 && <Line />}</View>)}</Sheet>
      <Sheet visible={photos && !del} onClose={() => setPhotos(false)} title="Photos du visage" sub="Visibles seulement ici"><Row style={{ flexWrap: 'wrap', gap: 10 }}>{pics.map((p) => <Press key={p.uri} onPress={() => setDel(p.uri)} label={`Photo du ${fullDay(p.date)}. Toucher pour supprimer`} style={{ width: '47%', flexGrow: 1 }}><Image source={{ uri: p.uri }} style={{ width: '100%', aspectRatio: 0.75, borderRadius: 18, backgroundColor: C.ice }} /><T v="small" style={{ marginTop: 4 }}>{fullDay(p.date)}</T></Press>)}</Row></Sheet>
      <Confirm visible={!!del} title="Supprimer cette photo ?" text="Elle sera effacée du téléphone. Cette action ne s’annule pas." action="Supprimer" onClose={() => setDel(null)} onConfirm={() => del && remove(del)} />
    </Screen>
  );
}
