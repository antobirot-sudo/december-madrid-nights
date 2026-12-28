import React, { useCallback, useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { C, S } from '../theme';
import { Head, LineRow, Screen, useData } from '../components/layout';
import { Btn, Field, Glass, Row, SettingRow, T, Toggle } from '../components/ui';
import { Label } from '../components/forms';
import { toast } from '../components/toast';
import { useStore } from '../store';
import { haptic } from '../lib/haptics';
import { EchoError, Status, cleanUrl, hasSession, login, logout, status, validUrl } from '../echo/client';

/* Connexion d’ECHO : adresse du serveur et compte. La clé du fournisseur d’IA ne passe jamais par ici. */
export default function EchoSetupScreen() {
  const data = useData(), cfg = data.echo.settings, set = useStore((s) => s.setEcho);
  const [url, setUrl] = useState(cfg.url ?? ''), [key, setKey] = useState(cfg.key ?? ''), [mail, setMail] = useState(''), [pw, setPw] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [st, setSt] = useState<Status | null>(null), [inn, setInn] = useState(false);
  const check = useCallback(async (u = cfg.url, k = cfg.key) => { if (!u || !k || !(await hasSession())) { setInn(false); return; } setInn(true); try { setSt(await status({ url: u, key: k })); setMsg(null); } catch (e) { setSt(null); setMsg((e as EchoError).message); if ((e as EchoError).code === 'auth') setInn(false); } }, [cfg.url, cfg.key]);
  useEffect(() => { check(); }, [check]);
  const go = async () => { setBusy(true); setMsg(null); try { const sv = { url: cleanUrl(url), key: key.trim() }; await login(sv, mail, pw); setPw(''); set({ url: sv.url, key: sv.key, enabled: true }); haptic.double(); await check(sv.url, sv.key); } catch (e) { haptic.error(); setMsg((e as EchoError).message); } finally { setBusy(false); } };
  const f = (v: number) => `${v.toFixed(v < 1 ? 3 : 2).replace('.', ',')} $`;
  return (
    <Screen title="Activer ECHO" subtitle="L’intelligence artificielle est facultative" tone="echo" scene="echo">
      {inn && st ? <>
        <Glass strong><T v="h3">{st.ready ? 'ECHO est prêt' : st.provider ? 'Connecté, budget à 0' : 'Connecté, aucun modèle configuré'}</T><T v="body" style={{ marginTop: 6 }}>{st.ready ? 'Tu peux lui parler depuis l’onglet Conseiller.' : 'Le titulaire du compte doit terminer la configuration du serveur : clé du fournisseur et plafond mensuel.'}</T></Glass>
        <Glass style={{ marginTop: 12, paddingVertical: 4 }}><LineRow label="Modèle" value={st.model ?? '—'} /><LineRow label="Dépensé ce mois" value={`${f(st.spent)} sur ${f(st.budget)}`} /><LineRow label="Demandes aujourd’hui" value={`${st.today} sur ${st.daily}`} last /></Glass>
        <T v="small" style={{ marginTop: 8, color: C.text3 }}>Coût estimé à partir des tarifs publics. Le serveur bloque tout seul au plafond.</T>
        <Glass style={{ marginTop: 14 }}><SettingRow label="ECHO actif" right={<Toggle value={cfg.enabled} onChange={(v) => set({ enabled: v })} />} /></Glass>
        <Btn label="Se déconnecter" kind="ghost" small style={{ marginTop: 14 }} onPress={async () => { await logout(); set({ enabled: false }); setSt(null); setInn(false); toast('Déconnecté'); }} />
      </> : <>
        <Glass strong><T v="body" style={{ color: C.text }}>Pour discuter vraiment, ECHO a besoin d’un serveur et d’un compte chez un fournisseur d’IA. Ce compte doit être ouvert par un adulte : montre ce guide à un de tes parents.</T><Btn small kind="soft" label="Ouvrir le guide (10 min)" icon="book" style={{ marginTop: 12, alignSelf: 'flex-start' }} onPress={() => Linking.openURL('https://github.com/antobirot-sudo/december-madrid-nights/blob/main/docs/ECHO.md').catch(() => {})} /></Glass>
        <Head title="Connexion" />
        <Glass><Label first>Adresse du serveur</Label><Field value={url} onChangeText={setUrl} placeholder="https://xxxx.supabase.co" keyboardType="url" /><Label>Clé publique (publishable ou anon)</Label><Field value={key} onChangeText={setKey} placeholder="sb_publishable_…" /><Label>E-mail</Label><Field value={mail} onChangeText={setMail} placeholder="Compte créé dans Supabase" keyboardType="email-address" /><Label>Mot de passe</Label><Field value={pw} onChangeText={setPw} placeholder="••••••••" secure />{msg && <T v="small" style={{ color: C.bad, marginTop: 12 }}>{msg}</T>}<Btn label="Se connecter" busy={busy} style={{ marginTop: S.lg }} disabled={!validUrl(url) || key.trim().length < 20 || !mail.includes('@') || !pw} onPress={go} /></Glass>
        {/^sb_secret_|service_role/.test(key.trim()) && <T v="small" style={{ color: C.bad, marginTop: 8 }}>C’est une clé secrète. Ne la mets jamais dans l’application : utilise la clé publique.</T>}
      </>}
      {inn && msg && <Glass style={{ marginTop: 12 }}><T v="body" style={{ color: C.text }}>{msg}</T><Btn small kind="ghost" label="Réessayer" style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={() => check()} /></Glass>}
      <Head title="Ce qui est transmis" />
      <Glass><T v="body">À chaque question : ton message, les derniers échanges, tes souvenirs autorisés, et seulement les chiffres utiles à la réponse. Le reste ne quitte pas ton téléphone. Ton journal de santé et tes photos ne partent jamais.</T><Row style={{ height: 6 }}><View /></Row><T v="small">ECHO est une IA, pas un médecin. Sans serveur, les analyses calculées restent disponibles.</T></Glass>
    </Screen>
  );
}
