import React, { useEffect, useRef, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DarkTheme, LinkingOptions, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { updateAllWidgets } from './src/widgets/handler';
import { useFonts, Figtree_500Medium, Figtree_600SemiBold } from '@expo-google-fonts/figtree';
import { Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold } from '@expo-google-fonts/manrope';
import { GeistMono_500Medium } from '@expo-google-fonts/geist-mono';

import { C } from './src/theme';
import { FieldRoot } from './src/signal/Field';
import { engine } from './src/signal/engine';
import { ToastHost } from './src/components/toast';
import TimerScreen, { MiniTimer } from './src/screens/TimerScreen';
import EchoScreen from './src/screens/EchoScreen';
import EchoSetupScreen from './src/screens/EchoSetupScreen';
import EchoMemoryScreen from './src/screens/EchoMemoryScreen';
import RetroScreen from './src/screens/RetroScreen';
import { useTimer } from './src/timers';
import { setHaptics } from './src/lib/haptics';
import { dataOf, useStore } from './src/store';
import { RootParams, TabParams } from './src/nav';
import { TabBar } from './src/components/TabBar';
import HomeScreen from './src/screens/HomeScreen';
import SportScreen from './src/screens/SportScreen';
import ProgressScreen from './src/screens/ProgressScreen';
import HealthScreen from './src/screens/HealthScreen';
import AdventScreen from './src/screens/AdventScreen';
import SessionScreen from './src/screens/SessionScreen';
import SleepScreen from './src/screens/SleepScreen';
import RecordScreen from './src/screens/RecordScreen';
import ReportScreen from './src/screens/ReportScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import { NOTIF_SUPPORTED, configureNotifications, reschedule, snooze } from './src/lib/notifications';
import { cleanupBackgroundTask } from './src/lib/background';
import { ErrorBoundary } from './src/components/ErrorBoundary';

const Stack = createNativeStackNavigator<RootParams>();
const Tab = createBottomTabNavigator<TabParams>();
const navRef = createNavigationContainerRef<RootParams>();

// fonds transparents : la toile de particules reste visible derrière chaque écran
const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: 'transparent', card: 'transparent', primary: C.accent, text: C.text, border: 'transparent' } };
const linking: LinkingOptions<RootParams> = { prefixes: ['nival://'], config: { screens: { Tabs: { screens: { Home: 'accueil', Sport: 'sport', Health: 'sante', Progress: 'evolution', Echo: 'echo' } }, Timer: 'minuteur', Session: 'seance' } } };

function Tabs() {
  return (
    <Tab.Navigator tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, lazy: true, freezeOnBlur: true, animation: 'fade', sceneStyle: { backgroundColor: 'transparent' } }}>
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Sport" component={SportScreen} />
      <Tab.Screen name="Health" component={HealthScreen} />
      <Tab.Screen name="Progress" component={ProgressScreen} />
      <Tab.Screen name="Echo" component={EchoScreen} />
    </Tab.Navigator>
  );
}

/* Reprogramme les rappels quand les données changent (anti-rebond) et au retour dans l’appli. */
function useNotificationEngine(enabled: boolean) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!enabled || !NOTIF_SUPPORTED) return;
    configureNotifications();
    cleanupBackgroundTask();
    const run = () => reschedule(dataOf(useStore.getState())).catch(() => {});
    run();
    const unsub = useStore.subscribe((s, prev) => {
      if (s.settings === prev.settings && s.program === prev.program && s.overrides === prev.overrides && s.workouts === prev.workouts && s.advent === prev.advent && s.reminders === prev.reminders) return;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(run, 900);
    });
    const appSub = AppState.addEventListener('change', (st) => st === 'active' && run());
    const handle = async (resp: Notifications.NotificationResponse) => {
      const a = resp.actionIdentifier;
      if (a === 'snooze5' || a === 'snooze15' || a === 'snooze30') await snooze(resp.notification.request.content, a === 'snooze5' ? 5 : a === 'snooze15' ? 15 : 30);
      if (Platform.OS === 'android') Notifications.dismissNotificationAsync(resp.notification.request.identifier).catch(() => {});
    };
    const respSub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => {
      unsub();
      appSub.remove();
      respSub.remove();
    };
  }, [enabled]);
}

/* Garde les widgets de l’écran d’accueil à jour (anti-rebond) et au retour dans l’appli. */
function useWidgetSync(enabled: boolean) {
  useEffect(() => {
    if (!enabled || Platform.OS !== 'android') return;
    let t: ReturnType<typeof setTimeout> | null = null;
    const run = () => updateAllWidgets();
    run();
    const unsub = useStore.subscribe(() => {
      if (t) clearTimeout(t);
      t = setTimeout(run, 1500);
    });
    const unT = useTimer.subscribe((a, b) => { if (a.timer !== b.timer || a.done !== b.done) updateAllWidgets(['Minuteur']); });
    const sub = AppState.addEventListener('change', (st) => st === 'active' && run());
    return () => { unsub(); unT(); sub.remove(); if (t) clearTimeout(t); };
  }, [enabled]);
}

function Root() {
  const [fonts, fontError] = useFonts({ Figtree_500Medium, Figtree_600SemiBold, Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, GeistMono_500Medium });
  const hydrated = useStore((s) => s.hydrated);
  const onboarded = useStore((s) => s.settings.onboarded);
  const [route, setRoute] = useState('Tabs');
  const [intro, setIntro] = useState(true);
  const ready = (fonts || !!fontError) && hydrated;
  useNotificationEngine(hydrated && onboarded);
  useWidgetSync(hydrated);
  useEffect(() => { if (hydrated) { setHaptics(useStore.getState().settings.haptics !== false); useTimer.getState().restore(); engine.preload(['home', 'sport', 'drop', 'evo', 'echo', 'timer', 'moon', 'face', 'body', 'calm']); } }, [hydrated]);
  // ouverture : les points forment le N, puis la montagne (moins d’une seconde et demie, une fois par lancement)
  useEffect(() => { if (!ready || !onboarded) return; const t = setTimeout(() => setIntro(false), engine.reduce ? 0 : 950); return () => clearTimeout(t); }, [ready, onboarded]);
  useEffect(() => { engine.navShow(ready && onboarded && !intro && route === 'Tabs'); }, [ready, onboarded, intro, route]);
  const sync = () => { const r = navRef.getRootState(); if (r) setRoute(r.routes[r.index].name); };

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <FieldRoot>
        {!ready ? null : !onboarded ? <OnboardingScreen /> : intro ? <View style={{ flex: 1 }} /> : (
          <>
            <NavigationContainer theme={theme} ref={navRef} linking={linking} onReady={sync} onStateChange={sync}>
              <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' }, animation: 'fade', animationDuration: 220, gestureEnabled: true }}>
                <Stack.Screen name="Tabs" component={Tabs} />
                <Stack.Screen name="Session" component={SessionScreen} />
                <Stack.Screen name="Sleep" component={SleepScreen} />
                <Stack.Screen name="Record" component={RecordScreen} />
                <Stack.Screen name="Report" component={ReportScreen} />
                <Stack.Screen name="Retro" component={RetroScreen} />
                <Stack.Screen name="Timer" component={TimerScreen} />
                <Stack.Screen name="Settings" component={SettingsScreen} />
                <Stack.Screen name="EchoSetup" component={EchoSetupScreen} />
                <Stack.Screen name="EchoMemory" component={EchoMemoryScreen} />
                <Stack.Screen name="Advent" component={AdventScreen} />
              </Stack.Navigator>
            </NavigationContainer>
            {route !== 'Timer' && <MiniTimer onPress={() => navRef.navigate('Timer', {})} />}
            <ToastHost />
          </>
        )}
      </FieldRoot>
    </SafeAreaProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <Root />
    </ErrorBoundary>
  );
}
