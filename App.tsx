import React, { useEffect, useRef, useState } from 'react';
import { AppState, Keyboard, Linking, Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DefaultTheme, LinkingOptions, NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { Manrope_300Light, Manrope_400Regular, useFonts } from '@expo-google-fonts/manrope';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { C } from './src/theme';
import { MS, setReduced } from './src/motion';
import { RootParams, TabParams } from './src/nav';
import { dataOf, useStore } from './src/store';
import { onSaveError } from './src/lib/persist';
import { setHaptics } from './src/lib/haptics';
import { NOTIF_SUPPORTED, configureNotifications, reschedule, snooze } from './src/lib/notifications';
import { updateAllWidgets } from './src/widgets/handler';
import { ErrorBoundary, Trouble } from './src/ui/ErrorBoundary';
import { Island, island } from './src/ui/Island';
import { NavBar, TABS, TabKey } from './src/ui/NavBar';
import { tabScene, useTab } from './src/ui/Screen';
import HomeScreen from './src/screens/HomeScreen';
import SportScreen from './src/screens/SportScreen';
import HealthScreen from './src/screens/HealthScreen';
import EvolutionScreen from './src/screens/EvolutionScreen';
import PickScreen from './src/screens/PickScreen';
import EntryScreen from './src/screens/EntryScreen';
import ActivityScreen from './src/screens/ActivityScreen';
import WeekScreen from './src/screens/WeekScreen';
import WaterScreen from './src/screens/WaterScreen';
import SleepScreen from './src/screens/SleepScreen';
import FaceScreen, { RoutineEditScreen } from './src/screens/FaceScreen';
import MarkScreen from './src/screens/MarkScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import ArchivesScreen from './src/screens/ArchivesScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';

const Stack = createNativeStackNavigator<RootParams>();
const Tab = createBottomTabNavigator<TabParams>();
const ref = createNavigationContainerRef<RootParams>();
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.bg, card: C.bg, primary: C.blue, text: C.ink, border: C.line } };
const linking: LinkingOptions<RootParams> = {
  prefixes: ['nival://'],
  config: { initialRouteName: 'Tabs', screens: { Tabs: { screens: { Home: 'accueil', Sport: 'sport', Health: 'sante', Evolution: 'evolution' } }, Pick: 'ajouter', Week: 'semaine', Water: 'eau', Sleep: 'sommeil', Face: 'visage', Settings: 'reglages', Archives: 'archives' } },
};
/** Écrans ouverts par-dessus : onglet auquel ils appartiennent. Absents d’ici, ils masquent la navigation. */
const OWNER: Partial<Record<keyof RootParams, TabKey>> = { Pick: 'Sport', Entry: 'Sport', Activity: 'Sport', Week: 'Home', Water: 'Health', Sleep: 'Health', Face: 'Health', Mark: 'Evolution' };

const T0 = tabScene(HomeScreen, 0), T1 = tabScene(SportScreen, 1), T2 = tabScene(HealthScreen, 2), T3 = tabScene(EvolutionScreen, 3);
function Tabs() {
  // l’accueil s’affiche d’abord, les autres onglets se préparent juste après
  const [warm, setWarm] = useState(false);
  useEffect(() => { const t = setTimeout(() => setWarm(true), 900); return () => clearTimeout(t); }, []);
  return (
    <Tab.Navigator tabBar={() => null} screenOptions={{ headerShown: false, lazy: !warm, freezeOnBlur: true, animation: 'none', sceneStyle: { backgroundColor: C.bg } }}>
      <Tab.Screen name="Home" component={T0} /><Tab.Screen name="Sport" component={T1} /><Tab.Screen name="Health" component={T2} /><Tab.Screen name="Evolution" component={T3} />
    </Tab.Navigator>
  );
}

/* Rappels : reprogrammés quand les données utiles changent et au retour dans l’application. */
function useReminders(on: boolean) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!on || !NOTIF_SUPPORTED) return;
    configureNotifications();
    const run = () => { reschedule(dataOf(useStore.getState())).catch(() => {}); };
    run();
    const un = useStore.subscribe((s, p) => { if (s.settings === p.settings && s.workouts === p.workouts && s.reminders === p.reminders) return; if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(run, 900); });
    const app = AppState.addEventListener('change', (st) => st === 'active' && run());
    const resp = Notifications.addNotificationResponseReceivedListener(async (r) => {
      const min = { snooze5: 5, snooze15: 15, snooze30: 30 }[r.actionIdentifier as 'snooze5'], uri = r.notification.request.content.data?.uri;
      if (min) await snooze(r.notification.request.content, min); else if (typeof uri === 'string' && uri.startsWith('nival://')) Linking.openURL(uri).catch(() => {});
      if (Platform.OS === 'android') Notifications.dismissNotificationAsync(r.notification.request.identifier).catch(() => {});
    });
    return () => { un(); app.remove(); resp.remove(); };
  }, [on]);
}
function useWidgets(on: boolean) {
  useEffect(() => {
    if (!on || Platform.OS !== 'android') return;
    let t: ReturnType<typeof setTimeout> | null = null; const run = () => updateAllWidgets();
    run();
    const un = useStore.subscribe(() => { if (t) clearTimeout(t); t = setTimeout(run, 1500); }), sub = AppState.addEventListener('change', (st) => st === 'active' && run());
    return () => { un(); sub.remove(); if (t) clearTimeout(t); };
  }, [on]);
}

function Root() {
  const [fonts, fontError] = useFonts({ Manrope_300Light, Manrope_400Regular, Inter_400Regular, Inter_500Medium, Inter_600SemiBold });
  const hydrated = useStore((s) => s.hydrated), loadError = useStore((s) => s.loadError), onboarded = useStore((s) => s.settings.onboarded);
  const [top, setTop] = useState<keyof RootParams>('Tabs'), tab = useTab((s) => s.index), [typing, setTyping] = useState(false);
  const ready = (fonts || !!fontError) && hydrated;
  useReminders(hydrated && onboarded);
  useWidgets(hydrated);
  useEffect(() => { if (!hydrated) return; const s = useStore.getState().settings; setHaptics(s.haptics !== false); setReduced(!!s.reduceMotion); }, [hydrated]);
  useEffect(() => onSaveError(() => island('Erreur de sauvegarde', { icon: 'alert', feel: 'error' })), []);
  useEffect(() => { const a = Keyboard.addListener('keyboardDidShow', () => setTyping(true)), b = Keyboard.addListener('keyboardDidHide', () => setTyping(false)); return () => { a.remove(); b.remove(); }; }, []);
  const sync = () => { const s = ref.getRootState(); if (s) setTop(s.routes[s.index].name as keyof RootParams); };
  const active = OWNER[top] ?? TABS[tab].key;
  const go = (k: TabKey, again: boolean) => { if (!ref.isReady()) return; if (again && top === 'Tabs') return; ref.navigate('Tabs', { screen: k } as RootParams['Tabs']); };
  if (loadError) return <Trouble title="Lecture impossible" detail={loadError} onRetry={() => { useStore.setState({ loadError: null }); useStore.persist.rehydrate(); }} />;
  if (!ready) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  if (!onboarded) return <OnboardingScreen />;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <NavigationContainer theme={theme} ref={ref} linking={linking} onReady={sync} onStateChange={sync}>
        <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'fade_from_bottom', animationDuration: MS.sheet }}>
          <Stack.Screen name="Tabs" component={Tabs} />
          <Stack.Screen name="Pick" component={PickScreen} /><Stack.Screen name="Entry" component={EntryScreen} /><Stack.Screen name="Activity" component={ActivityScreen} options={({ route: r }) => ({ animation: r.params.fresh ? 'fade' : 'fade_from_bottom' })} />
          {/* ces écrans dessinent eux-mêmes leur ouverture quand on sait d’où ils partent */}
          <Stack.Screen name="Week" component={WeekScreen} options={({ route: r }) => ({ animation: r.params?.from ? 'none' : 'fade_from_bottom' })} /><Stack.Screen name="Water" component={WaterScreen} options={({ route: r }) => ({ animation: r.params?.from ? 'none' : 'fade_from_bottom' })} /><Stack.Screen name="Sleep" component={SleepScreen} options={({ route: r }) => ({ animation: r.params?.from ? 'none' : 'fade_from_bottom' })} /><Stack.Screen name="Face" component={FaceScreen} options={({ route: r }) => ({ animation: r.params?.from ? 'none' : 'fade_from_bottom' })} />
          <Stack.Screen name="RoutineEdit" component={RoutineEditScreen} /><Stack.Screen name="Mark" component={MarkScreen} /><Stack.Screen name="Settings" component={SettingsScreen} /><Stack.Screen name="Archives" component={ArchivesScreen} />
        </Stack.Navigator>
      </NavigationContainer>
      <NavBar active={active} onGo={go} visible={!typing && (top === 'Tabs' || !!OWNER[top])} />
      <Island />
    </View>
  );
}
export default function App() {
  return <ErrorBoundary><GestureHandlerRootView style={{ flex: 1, backgroundColor: C.bg }}><SafeAreaProvider><StatusBar style="dark" /><Root /></SafeAreaProvider></GestureHandlerRootView></ErrorBoundary>;
}
