import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, AppState, Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DarkTheme, DefaultTheme, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { updateAllWidgets } from './src/widgets/handler';
import { useFonts, Newsreader_400Regular, Newsreader_400Regular_Italic, Newsreader_500Medium } from '@expo-google-fonts/newsreader';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';

import { C, IS_DARK } from './src/theme';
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

const base = IS_DARK ? DarkTheme : DefaultTheme;
const theme = { ...base, colors: { ...base.colors, background: C.bg, card: C.bg, primary: C.accent, text: C.text, border: 'transparent' } };

function Tabs() {
  return (
    <Tab.Navigator tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, lazy: true, freezeOnBlur: true, animation: 'fade', sceneStyle: { backgroundColor: C.bg } }}>
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Sport" component={SportScreen} />
      <Tab.Screen name="Progress" component={ProgressScreen} />
      <Tab.Screen name="Health" component={HealthScreen} />
      <Tab.Screen name="Advent" component={AdventScreen} />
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
      if (s.settings === prev.settings && s.program === prev.program && s.overrides === prev.overrides && s.workouts === prev.workouts && s.advent === prev.advent) return;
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
    const sub = AppState.addEventListener('change', (st) => st === 'active' && run());
    return () => { unsub(); sub.remove(); if (t) clearTimeout(t); };
  }, [enabled]);
}

function Root() {
  const [fonts] = useFonts({ Newsreader_400Regular, Newsreader_400Regular_Italic, Newsreader_500Medium, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  const hydrated = useStore((s) => s.hydrated);
  const onboarded = useStore((s) => s.settings.onboarded);
  useNotificationEngine(hydrated && onboarded);
  useWidgetSync(hydrated);

  if (!fonts || !hydrated) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={C.accent} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style={IS_DARK ? 'light' : 'dark'} />
      {!onboarded ? (
        <OnboardingScreen />
      ) : (
        <NavigationContainer theme={theme} ref={navRef}>
          <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right', gestureEnabled: true, fullScreenGestureEnabled: true, animationMatchesGesture: true }}>
            <Stack.Screen name="Tabs" component={Tabs} />
            <Stack.Screen name="Session" component={SessionScreen} />
            <Stack.Screen name="Sleep" component={SleepScreen} />
            <Stack.Screen name="Record" component={RecordScreen} />
            <Stack.Screen name="Report" component={ReportScreen} options={{ animation: 'fade_from_bottom' }} />
            <Stack.Screen name="Settings" component={SettingsScreen} />
          </Stack.Navigator>
        </NavigationContainer>
      )}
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
