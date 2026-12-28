/* Coffre : le journal de santé est chiffré (XChaCha20-Poly1305) avant d’être écrit.
   La clé vit dans le magasin sécurisé d’Android (Keystore). Si elle devient illisible, le contenu chiffré est conservé, jamais écrasé. */
import { create } from 'zustand';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { bytesToHex, bytesToUtf8, hexToBytes, utf8ToBytes } from '@noble/ciphers/utils.js';
import { HealthNote } from './types';

const KEY = 'nival-vault-key', BOX = 'nival-vault';
const getKey = async () => (Platform.OS === 'web' ? AsyncStorage.getItem(KEY) : SecureStore.getItemAsync(KEY));
const putKey = async (v: string) => (Platform.OS === 'web' ? AsyncStorage.setItem(KEY, v) : SecureStore.setItemAsync(KEY, v));

export function seal(text: string, key: Uint8Array, nonce: Uint8Array) { return `${bytesToHex(nonce)}.${bytesToHex(xchacha20poly1305(key, nonce).encrypt(utf8ToBytes(text)))}`; }
export function unseal(box: string, key: Uint8Array) { const [n, c] = box.split('.'); return bytesToUtf8(xchacha20poly1305(key, hexToBytes(n)).decrypt(hexToBytes(c))); }

interface Vault { notes: HealthNote[]; state: 'loading' | 'ready' | 'error'; load: () => Promise<void>; save: (n: HealthNote) => Promise<void>; remove: (id: string) => Promise<void>; merge: (n: HealthNote[]) => Promise<void> }
let key: Uint8Array | null = null;
export const useVault = create<Vault>()((set, get) => {
  const write = async (notes: HealthNote[]) => {
    if (get().state !== 'ready' || !key) throw new Error('Coffre indisponible');
    await AsyncStorage.setItem(BOX, seal(JSON.stringify(notes), key, Crypto.getRandomBytes(24)));
    set({ notes });
  };
  return {
    notes: [], state: 'loading',
    load: async () => {
      try {
        const [k, box] = await Promise.all([getKey(), AsyncStorage.getItem(BOX)]);
        if (k) key = hexToBytes(k);
        else if (box) { await AsyncStorage.setItem(`${BOX}-${Date.now()}`, box); await AsyncStorage.removeItem(BOX); key = null; }
        if (!key) { key = Crypto.getRandomBytes(32); await putKey(bytesToHex(key)); }
        set({ notes: k && box ? JSON.parse(unseal(box, key)) : [], state: 'ready' });
      } catch (e) { console.warn('NIVAL · coffre', String(e)); set({ state: 'error' }); }
    },
    save: (n) => write([n, ...get().notes.filter((x) => x.id !== n.id)].sort((a, b) => b.date.localeCompare(a.date))),
    remove: (id) => write(get().notes.filter((x) => x.id !== id)),
    merge: (list) => { const ids = new Set(get().notes.map((n) => n.id)); return write([...get().notes, ...list.filter((n) => !ids.has(n.id))]); },
  };
});
