/* Fichiers : partage des exports, lecture d’un import. */
import { Platform } from 'react-native';
import * as FS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';

export async function shareFile(name: string, text: string, mime: string) {
  if (Platform.OS === 'web') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; a.click(); return; }
  const uri = `${FS.cacheDirectory}${name}`; await FS.writeAsStringAsync(uri, text); await Sharing.shareAsync(uri, { mimeType: mime, dialogTitle: name });
}
export async function pickText(): Promise<string | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', 'application/octet-stream', '*/*'], copyToCacheDirectory: true });
  if (r.canceled || !r.assets?.[0]) return null; const a = r.assets[0];
  if ((a.size ?? 0) > 40e6) throw new Error('Fichier trop lourd');
  return Platform.OS === 'web' ? (await fetch(a.uri)).text() : FS.readAsStringAsync(a.uri);
}
