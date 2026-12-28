import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { C, F, S, TONES } from '../theme';
import { TabPage, useData } from '../components/layout';
import { Btn, Chip, Glass, IconBtn, Row, Sheet, T } from '../components/ui';
import { Press } from '../components/anim';
import { Icon } from '../components/Icon';
import { SignalChart } from '../components/controls';
import { fmtShort } from '../components/repere';
import { toast } from '../components/toast';
import { dataOf, useStore } from '../store';
import { useVault } from '../vault';
import { useNav } from '../nav';
import { engine } from '../signal/engine';
import { haptic } from '../lib/haptics';
import { EchoError } from '../echo/client';
import { ask } from '../echo/agent';
import { LOCAL_QUESTIONS, LocalAnswer, localAnswer } from '../echo/run';
import { EchoChart, EchoConversation, EchoMessage, EchoToolTrace, Weekday } from '../types';
import { monthlyReportText } from '../ai/prompts';
import { monthKey, monthSummary } from '../lib/nival';
import { addDays, dateKey, fmtDuration, uid } from '../lib/time';
import { liters } from './HomeScreen';

type Item = { kind: 'msg'; m: EchoMessage } | { kind: 'local'; id: string; q: string; a: LocalAnswer };
const chartFmt = (u: string) => (u === 'water' ? liters : u === 'energy' ? (v: number) => `${String(v).replace('.', ',')}/5` : fmtDuration);
const newConv = (): EchoConversation => ({ id: uid(), title: 'Nouvelle conversation', createdAt: new Date().toISOString(), messages: [] });

/* Annule une action d’ECHO. */
function undo(t: EchoToolTrace) {
  const s = useStore.getState(), u = t.undo; if (!u) return;
  if (u.kind === 'water') s.removeWaterEntry(u.date!, u.ref); else if (u.kind === 'workout') s.removeWorkout(u.ref); else if (u.kind === 'record') s.removeRecordEntry(u.ref); else if (u.kind === 'sleep') s.setSleep(u.date!, JSON.parse(u.ref));
}
/* Exécute une action seulement après confirmation. */
async function confirm(t: EchoToolTrace) {
  const s = useStore.getState(), i = t.input as any, now = new Date();
  if (t.name === 'saveMemory') s.saveMemory({ id: t.id, text: i.text, kind: i.kind, createdAt: now.toISOString(), source: 'echo' });
  else if (t.name === 'addHealthNote') { const v = useVault.getState(); if (v.state !== 'ready') await v.load(); await useVault.getState().save({ id: t.id, date: i.date, kind: i.kind, text: i.text }); }
  else if (t.name === 'updateRoutine') s.setProgramDay(i.weekday, { ...s.program[i.weekday], groups: i.activities });
  else if (t.name === 'createReminder') s.saveReminder({ id: t.id, title: i.title, time: i.time, days: i.weekdays as Weekday[], enabled: true });
  else if (t.name === 'createPersonalExperiment') s.saveExperiment({ id: t.id, title: i.title, hypothesis: i.hypothesis, metric: i.metric, start: dateKey(now), end: dateKey(addDays(now, i.days - 1)) });
}

export default function EchoScreen() {
  const data = useData(), nav = useNav(), { height: H, width: W } = useWindowDimensions(), insets = useSafeAreaInsets(), cfg = data.echo.settings, server = cfg.enabled && cfg.url && cfg.key ? { url: cfg.url, key: cfg.key } : null;
  const save = useStore((s) => s.saveConversation), rm = useStore((s) => s.removeConversation);
  const [conv, setConv] = useState<EchoConversation>(newConv), [locals, setLocals] = useState<{ at: number; item: Item }[]>([]), [live, setLive] = useState<EchoMessage | null>(null), [busy, setBusy] = useState(false), [text, setText] = useState(''), [priv, setPriv] = useState(false), [hist, setHist] = useState(false), [rec, setRec] = useState(false), [err, setErr] = useState<string | null>(null);
  const sc = useRef<any>(null), ctl = useRef<AbortController | null>(null), said = useRef(''), seen = useRef('');
  const open = conv.messages.length > 0 || locals.length > 0 || !!live;
  // la sphère occupe la place libre entre le titre et le texte, quelle que soit la hauteur du téléphone
  const top = insets.top + 118, low = H - insets.bottom - 404, full = 0.63 * (W / 2), fit = Math.max(0.4, Math.min(1, (low - top) / 2 / full));
  const sphere = useCallback(() => engine.setSphere(open ? 0.21 : fit, open ? H * 0.36 - insets.top - 84 : H * 0.36 - (top + low) / 2), [open, H, insets.top, fit, top, low]);
  useFocusEffect(useCallback(() => { sphere(); return () => { engine.echo('idle'); engine.setSphere(1, 0); if (rec) ExpoSpeechRecognitionModule.stop(); }; }, [sphere, rec]));
  useEffect(() => { const t = setTimeout(() => sc.current?.scrollToEnd({ animated: true }), 80); return () => clearTimeout(t); }, [conv.messages.length, live?.text.length, live?.tools?.length]);

  useSpeechRecognitionEvent('start', () => { setRec(true); engine.echo('listen'); });
  useSpeechRecognitionEvent('volumechange', (e) => engine.setVolume(Math.max(0, e.value) / 9)); // volume réel du micro
  useSpeechRecognitionEvent('result', (e) => { said.current = e.results[0]?.transcript ?? said.current; setText(said.current); });
  useSpeechRecognitionEvent('error', (e) => { setRec(false); engine.echo('idle'); if (e.error !== 'aborted' && e.error !== 'no-speech') toast(e.error === 'not-allowed' ? 'Micro non autorisé' : 'La dictée n’a pas marché', undefined, true); });
  useSpeechRecognitionEvent('end', () => { setRec(false); engine.setVolume(0); engine.echo('idle'); });
  const mic = async () => {
    if (rec) { ExpoSpeechRecognitionModule.stop(); return; }
    try { if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) { toast('Pas de dictée sur ce téléphone', undefined, true); return; } const p = await ExpoSpeechRecognitionModule.requestPermissionsAsync(); if (!p.granted) { toast('Micro non autorisé', undefined, true); return; } said.current = ''; haptic.confirm(); ExpoSpeechRecognitionModule.start({ lang: 'fr-FR', interimResults: true, continuous: false, volumeChangeEventOptions: { enabled: true, intervalMillis: 60 } }); } catch { toast('La dictée n’a pas marché', undefined, true); }
  };

  const store = (c: EchoConversation) => { setConv(c); if (!priv && c.messages.length) save(c); };
  const send = async (q0: string) => {
    const q = q0.trim(); if (!q || busy) return;
    if (!server) { nav.navigate('EchoSetup'); return; }
    haptic.confirm(); if (rec) ExpoSpeechRecognitionModule.stop(); setText(''); setErr(null); setBusy(true);
    const mine: EchoMessage = { id: uid(), role: 'user', text: q, at: new Date().toISOString() }, c = { ...conv, title: conv.messages.length ? conv.title : q.slice(0, 60), messages: [...conv.messages, mine] };
    store(c); ctl.current = new AbortController();
    try { const r = await ask(server, c, { private: priv, signal: ctl.current.signal, onUpdate: setLive, onState: (s) => engine.echo(s) }); store({ ...c, messages: [...c.messages, r.message] }); engine.echo('idle'); }
    catch (e) { const x = e as EchoError; setErr(x.message ?? 'Une erreur est survenue.'); engine.echo(x.code === 'stopped' ? 'idle' : 'error'); if (x.code !== 'stopped') haptic.error(); setText((t) => t || q); store({ ...c, messages: c.messages.filter((m) => m.id !== mine.id) }); setTimeout(() => engine.echo('idle'), 2600); }
    finally { setLive(null); setBusy(false); ctl.current = null; }
  };
  const local = (id: string, q: string) => { haptic.confirm(); engine.echo('answer'); setTimeout(() => engine.echo('idle'), 1400); setLocals((l) => [...l, { at: conv.messages.length, item: { kind: 'local', id: uid(), q, a: localAnswer(id, dataOf(useStore.getState()), new Date()) } }]); };
  const setTrace = (mid: string, t: EchoToolTrace) => { const c = { ...conv, messages: conv.messages.map((m) => (m.id === mid ? { ...m, tools: m.tools?.map((x) => (x.id === t.id ? t : x)) } : m)) }; store(c); };
  const reset = () => { ctl.current?.abort(); setConv(newConv()); setLocals([]); setErr(null); setLive(null); };

  const items: Item[] = []; for (let i = 0; i <= conv.messages.length; i++) { locals.filter((l) => l.at === i).forEach((l) => items.push(l.item)); if (conv.messages[i]) items.push({ kind: 'msg', m: conv.messages[i] }); }
  const right = <Row style={{ gap: 6 }}>{open && <IconBtn name="plus" label="Nouvelle conversation" size={19} onPress={reset} style={s.round} />}<IconBtn name="clock" label="Historique" size={19} onPress={() => setHist(true)} style={s.round} />{!open && <IconBtn name="gear" label="Mémoire et réglages d’ECHO" size={19} onPress={() => nav.navigate('EchoMemory')} style={s.round} />}</Row>;
  return (
    <TabPage route="Echo" tone="echo" scene="echo" title="ECHO" right={right} fixed>
      <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={-30} style={{ flex: 1 }}>
        {!open ? (
          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            <View style={{ paddingHorizontal: S.lg }}><Text style={s.hello}>{server ? 'Que veux-tu comprendre ?' : 'Tes chiffres, expliqués.'}</Text><T v="small" style={{ textAlign: 'center' }}>{server ? 'Je suis une intelligence artificielle. Je peux me tromper.' : 'Ces analyses sont calculées sur ton téléphone, sans IA.'}</T></View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: 14 }} contentContainerStyle={{ gap: 10, paddingHorizontal: S.lg }}>{LOCAL_QUESTIONS.map((q) => <Glass key={q.id} onPress={() => (server ? send(q.q) : local(q.id, q.q))} label={q.q} style={s.sug}><Text style={s.sugT}>{q.q}</Text></Glass>)}</ScrollView>
            {!server && <Row style={{ gap: 10, paddingHorizontal: S.lg, marginTop: 12 }}><Btn small kind="soft" label="Activer l’IA" icon="sparkle" style={{ flex: 1 }} onPress={() => nav.navigate('EchoSetup')} /><Btn small kind="ghost" label="Copier pour une IA" icon="share" style={{ flex: 1 }} onPress={() => { const d = dataOf(useStore.getState()); Share.share({ message: monthlyReportText(monthSummary(d, monthKey(new Date())), { age: d.settings.age, goals: d.goals.filter((g) => !g.done).map((g) => ({ title: g.title, date: g.date })) }) }).catch(() => {}); }} /></Row>}
          </View>
        ) : (
          <ScrollView ref={sc} style={{ flex: 1, marginTop: 18 }} contentContainerStyle={{ paddingHorizontal: S.lg, paddingBottom: 16, gap: 14 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" {...(Platform.OS === 'android' ? ({ fadingEdgeLength: 40 } as object) : {})}>
            {items.map((it) => (it.kind === 'local' ? <View key={it.id} style={{ gap: 12 }} onLayout={(e) => { const y = e.nativeEvent.layout.y; if (seen.current !== it.id && it === items[items.length - 1]) { seen.current = it.id; setTimeout(() => sc.current?.scrollTo({ y: Math.max(0, y - 8), animated: true }), 60); } }}><Me text={it.q} /><Local a={it.a} /></View> : it.m.role === 'user' ? <Me key={it.m.id} text={it.m.text} /> : <Echo key={it.m.id} m={it.m} on={(t) => setTrace(it.m.id, t)} />))}
            {live && <Echo m={live} live />}
            {busy && !live?.text && <Row style={{ gap: 10 }}><ActivityIndicator color={TONES.echo.a} /><T v="small">{live?.tools?.length ? 'Je lis tes données…' : 'Je réfléchis…'}</T></Row>}
            {!server && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -S.lg }} contentContainerStyle={{ gap: 8, paddingHorizontal: S.lg }}>{LOCAL_QUESTIONS.map((q) => <Chip key={q.id} label={q.q} onPress={() => local(q.id, q.q)} />)}</ScrollView>}
          </ScrollView>
        )}
        {err && <Glass strong style={{ marginHorizontal: S.lg, marginTop: 8, paddingVertical: 12 }}><Row style={{ gap: 10 }}><Icon name="close" size={16} color={C.bad} /><T v="small" style={{ flex: 1, color: C.text }}>{err}</T><Pressable accessibilityRole="button" accessibilityLabel="Masquer" hitSlop={10} onPress={() => setErr(null)}><T v="label" style={{ color: TONES.echo.a, fontSize: 14 }}>OK</T></Pressable></Row></Glass>}
        <View style={s.bar}>
          <LinearGradient colors={['rgba(255,255,255,0.13)', 'rgba(255,255,255,0.02)', 'rgba(160,142,255,0.16)']} style={StyleSheet.absoluteFill} pointerEvents="none" />
          <TextInput value={text} onChangeText={setText} placeholder={rec ? 'Je t’écoute…' : priv ? 'Conversation privée' : 'Écris à ECHO'} placeholderTextColor={C.text3} multiline maxLength={2000} style={s.input} accessibilityLabel="Message pour ECHO" onFocus={() => engine.setFade(0.5)} onBlur={() => engine.setFade(1)} />
          <Press scaleTo={0.88} accessibilityLabel={rec ? 'Arrêter la dictée' : 'Dicter'} onPress={mic} style={[s.ib, rec && { backgroundColor: 'rgba(216,97,162,0.45)' }]}><Icon2 name="mic" /></Press>
          <Press scaleTo={0.88} accessibilityLabel={busy ? 'Arrêter la réponse' : 'Envoyer'} disabled={!busy && !text.trim()} onPress={() => (busy ? ctl.current?.abort() : send(text))} style={[s.ib, { backgroundColor: 'rgba(160,142,255,0.55)', opacity: busy || text.trim() ? 1 : 0.4 }]}>{busy ? <View style={{ width: 13, height: 13, borderRadius: 3, backgroundColor: '#fff' }} /> : <View style={{ transform: [{ rotate: '-90deg' }] }}><Icon name="arrow" size={20} color="#fff" stroke={2} /></View>}</Press>
        </View>
      </KeyboardAvoidingView>
      <Sheet visible={hist} onClose={() => setHist(false)} title="Conversations">
        <Row style={{ gap: 8, marginBottom: 12, flexWrap: 'wrap' }}><Chip label="Nouvelle" icon="plus" onPress={() => { reset(); setPriv(false); setHist(false); }} /><Chip label="Privée, sans mémoire" icon="moon" active={priv} onPress={() => { reset(); setPriv(!priv); setHist(false); }} /></Row>
        <T v="small" style={{ marginBottom: 10 }}>Une conversation privée n’utilise pas tes souvenirs et n’est pas gardée sur le téléphone.</T>
        {data.echo.conversations.length === 0 ? <T v="body">Rien pour l’instant.</T> : data.echo.conversations.map((c) => <Row key={c.id} style={{ minHeight: 56, gap: 10, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep }}><Pressable accessibilityRole="button" style={{ flex: 1 }} onPress={() => { reset(); setPriv(false); setConv(c); setHist(false); }}><T v="label" numberOfLines={1}>{c.title}</T><T v="small">{fmtShort(dateKey(new Date(c.createdAt)))} · {c.messages.length} messages</T></Pressable><IconBtn name="trash" label="Supprimer" size={15} color={C.text3} onPress={() => { rm(c.id); if (c.id === conv.id) reset(); toast('Conversation supprimée', () => save(c)); }} /></Row>)}
      </Sheet>
    </TabPage>
  );
}
const Me = ({ text }: { text: string }) => <View style={s.me}><Text style={s.meT} selectable>{text}</Text></View>;
function Graph({ c }: { c: EchoChart }) { return <Glass strong style={{ marginTop: 10 }}><T v="label">{c.title}</T><T v="small" style={{ marginBottom: 10 }}>{c.period} · {c.n} observation{c.n > 1 ? 's' : ''}</T><SignalChart points={c.points} format={chartFmt(c.unit)} height={140} /></Glass>; }
function Local({ a }: { a: LocalAnswer }) { return <View><T v="h3" style={{ fontSize: 18 }}>{a.title}</T>{a.facts.map((f, i) => <Text key={i} style={s.txt}>{f}</Text>)}{a.note ? <Text style={[s.txt, { color: C.text2 }]}>{a.note}</Text> : null}{a.chart && <Graph c={a.chart} />}<T v="small" style={{ marginTop: 8, color: C.text3 }}>Calcul NIVAL, sans IA · {a.period} · {a.n} observation{a.n > 1 ? 's' : ''}</T></View>; }
function Echo({ m, on, live }: { m: EchoMessage; on?: (t: EchoToolTrace) => void; live?: boolean }) {
  const reads = (m.tools ?? []).filter((t) => !t.undo && t.status === 'done' && !['saveMemory', 'addHealthNote', 'updateRoutine', 'createReminder', 'createPersonalExperiment'].includes(t.name)), acts = (m.tools ?? []).filter((t) => !reads.includes(t) && t.status !== 'error');
  return <View accessibilityLiveRegion={live ? 'polite' : 'none'}>
    {reads.length > 0 && <T v="small" style={{ color: C.text3, marginBottom: 4 }}>{[...new Set(reads.map((t) => t.label))].join(' · ')}</T>}
    {m.text ? <Text style={s.txt} selectable>{m.text.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+\s*/gm, '')}</Text> : null}
    {(m.charts ?? []).map((c, i) => <Graph key={i} c={c} />)}
    {acts.map((t) => <Glass key={t.id} strong style={{ marginTop: 10, paddingVertical: 12 }}><Row style={{ gap: 10 }}><Icon name={t.status === 'done' ? 'check' : t.status === 'pending' ? 'edit' : 'close'} size={17} color={t.status === 'done' ? C.good : C.text2} stroke={2} /><T v="label" style={{ flex: 1, fontSize: 14.5 }}>{t.label}{t.status === 'undone' ? ' (annulé)' : t.status === 'refused' ? ' (refusé)' : ''}</T>{on && t.status === 'done' && t.undo && <Pressable accessibilityRole="button" hitSlop={10} onPress={() => { undo(t); haptic.confirm(); on({ ...t, status: 'undone' }); }}><T v="label" style={{ color: TONES.echo.a, fontSize: 14 }}>Annuler</T></Pressable>}</Row>{on && t.status === 'pending' && <Row style={{ gap: 10, marginTop: 12 }}><Btn small kind="ghost" label="Non" style={{ flex: 1 }} onPress={() => on({ ...t, status: 'refused' })} /><Btn small label="Confirmer" style={{ flex: 1 }} onPress={async () => { try { await confirm(t); haptic.double(); on({ ...t, status: 'done' }); } catch { toast('Impossible pour l’instant', undefined, true); } }} /></Row>}</Glass>)}
    {m.error ? <T v="small" style={{ color: C.bad, marginTop: 6 }}>{m.error}</T> : null}
  </View>;
}
const Icon2 = (_: { name: 'mic' }) => <Svg width={21} height={21} viewBox="0 0 24 24"><Path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" stroke="#fff" strokeWidth={1.8} fill="none" strokeLinecap="round" /></Svg>;
const s = StyleSheet.create({
  round: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.border, backgroundColor: 'rgba(16,15,26,0.8)' },
  hello: { fontFamily: F.display, fontSize: 27, color: C.text, textAlign: 'center', letterSpacing: -0.5, marginBottom: 6 }, sug: { width: 178, minHeight: 88, justifyContent: 'center', padding: 15 }, sugT: { fontFamily: F.medium, fontSize: 15, lineHeight: 21, color: C.text },
  me: { alignSelf: 'flex-end', maxWidth: '86%', paddingHorizontal: 17, paddingVertical: 11, borderRadius: 24, borderBottomRightRadius: 8, backgroundColor: 'rgba(120,102,214,0.36)', borderWidth: 1, borderColor: TONES.echo.line }, meT: { fontFamily: F.medium, fontSize: 16, lineHeight: 22, color: C.text }, txt: { fontFamily: F.body, fontSize: 16.5, lineHeight: 25, color: C.text, marginTop: 4 },
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginHorizontal: S.lg, marginTop: 12, marginBottom: 6, paddingLeft: 18, paddingRight: 6, paddingVertical: 6, borderRadius: 30, borderWidth: 1, borderColor: 'rgba(225,215,255,0.28)', backgroundColor: 'rgba(16,14,26,0.92)', overflow: 'hidden' }, input: { flex: 1, minHeight: 44, maxHeight: 120, fontFamily: F.medium, fontSize: 16, color: C.text, paddingVertical: 11 }, ib: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(214,205,245,0.13)' },
});
