import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, AppState, Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DarkTheme, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { useFonts, CormorantGaramond_400Regular, CormorantGaramond_500Medium_Italic, CormorantGaramond_600SemiBold } from '@expo-google-fonts/cormorant-garamond';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';

import { C } from './src/theme';
import { dataOf, useStore } from './src/store';
import { RootParams, TabParams } from './src/nav';
import { TabBar } from './src/components/TabBar';
import TodayScreen from './src/screens/TodayScreen';
import RoutinesScreen from './src/screens/RoutinesScreen';
import SportScreen from './src/screens/SportScreen';
import BoxingScreen from './src/screens/BoxingScreen';
import HabitsScreen from './src/screens/HabitsScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import FoodScreen from './src/screens/FoodScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import StatsScreen from './src/screens/StatsScreen';
import AdventScreen from './src/screens/AdventScreen';
import WorkoutScreen from './src/screens/WorkoutScreen';
import SessionEditScreen from './src/screens/SessionEditScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import { NOTIF_SUPPORTED, configureNotifications, reschedule, snooze } from './src/lib/notifications';
import { setupBackgroundSync } from './src/lib/background';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { updateAllWidgets } from './src/widgets/handler';
import WidgetsScreen from './src/screens/WidgetsScreen';

const Stack = createNativeStackNavigator<RootParams>();
const Tab = createBottomTabNavigator<TabParams>();
const navRef = createNavigationContainerRef<RootParams>();

const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: C.night, card: C.night, primary: C.champagne, text: C.ivory, border: 'transparent' } };

function Tabs() {
  return (
    <Tab.Navigator tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, lazy: true, freezeOnBlur: true, animation: 'fade', sceneStyle: { backgroundColor: C.night } }}>
      <Tab.Screen name="Today" component={TodayScreen} />
      <Tab.Screen name="Routines" component={RoutinesScreen} />
      <Tab.Screen name="Sport" component={BoxingScreen} />
      <Tab.Screen name="Habits" component={HabitsScreen} />
      <Tab.Screen name="Stats" component={StatsScreen} />
    </Tab.Navigator>
  );
}

/** Reprogramme les notifications à chaque changement de données (anti-rebond) et au retour dans l’appli. */
function useNotificationEngine(enabled: boolean) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!enabled || !NOTIF_SUPPORTED) return;
    configureNotifications();
    const run = () => reschedule(dataOf(useStore.getState())).catch(() => {});
    run();
    const unsub = useStore.subscribe((s, prev) => {
      if (s.settings === prev.settings && s.modes === prev.modes && s.logs === prev.logs && s.habits === prev.habits && s.sessions === prev.sessions) return;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(run, 900);
    });
    const appSub = AppState.addEventListener('change', (st) => st === 'active' && run());

    const handle = async (resp: Notifications.NotificationResponse) => {
      const content = resp.notification.request.content;
      const d = content.data as { stepId?: string; habitId?: string; day?: string } | undefined;
      const a = resp.actionIdentifier;
      if (a === 'snooze5' || a === 'snooze15' || a === 'snooze30') {
        await snooze(content, a === 'snooze5' ? 5 : a === 'snooze15' ? 15 : 30);
      } else if (a === 'done' && d?.day) {
        const st = useStore.getState();
        if (d.stepId && !st.logs[d.day]?.done[d.stepId]) st.toggleStep(d.day, d.stepId);
        if (d.habitId && !st.logs[d.day]?.habits[d.habitId]) st.toggleHabit(d.day, d.habitId);
      }
      if (Platform.OS === 'android') Notifications.dismissNotificationAsync(resp.notification.request.identifier).catch(() => {});
    };
    const respSub = Notifications.addNotificationResponseReceivedListener(handle);
    // réponse qui a ouvert l’appli à froid
    Notifications.getLastNotificationResponseAsync().then((r) => {
      if (r) {
        handle(r);
        Notifications.clearLastNotificationResponseAsync?.().catch(() => {});
      }
    }).catch(() => {});

    return () => {
      unsub();
      appSub.remove();
      respSub.remove();
    };
  }, [enabled]);
}

/** Rafraîchit les widgets de l’écran d’accueil quand les données changent ou quand on revient dans l’appli. */
function useWidgetSync(enabled: boolean) {
  useEffect(() => {
    if (!enabled || Platform.OS !== 'android') return;
    let t: ReturnType<typeof setTimeout> | null = null;
    const later = () => {
      if (t) clearTimeout(t);
      t = setTimeout(() => updateAllWidgets(), 1200);
    };
    later();
    const unsub = useStore.subscribe(later);
    const sub = AppState.addEventListener('change', (st) => st !== 'active' && updateAllWidgets());
    const tick = setInterval(() => updateAllWidgets(), 5 * 60 * 1000);
    return () => {
      unsub();
      sub.remove();
      clearInterval(tick);
      if (t) clearTimeout(t);
    };
  }, [enabled]);
}

/** Lit le Google Sheet à l’ouverture, à chaque retour dans l’appli, et enregistre la tâche de fond. */
function useSheetSync(enabled: boolean) {
  const auto = useStore((s) => s.settings.sheetAuto);
  useEffect(() => {
    if (!enabled) return;
    setupBackgroundSync(auto);
    if (!auto) return;
    const run = () => {
      const last = useStore.getState().sheetSync.lastAt;
      // pas plus d’une lecture toutes les 10 minutes
      if (!last || Date.now() - new Date(last).getTime() > 10 * 60 * 1000) useStore.getState().syncSheet();
    };
    run();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && run());
    return () => sub.remove();
  }, [enabled, auto]);
}

function Root() {
  const [fonts] = useFonts({ CormorantGaramond_400Regular, CormorantGaramond_500Medium_Italic, CormorantGaramond_600SemiBold, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  const hydrated = useStore((s) => s.hydrated);
  const onboarded = useStore((s) => s.settings.onboarded);
  useNotificationEngine(hydrated && onboarded);
  useSheetSync(hydrated && onboarded);
  useWidgetSync(hydrated && onboarded);

  if (!fonts || !hydrated) {
    return (
      <View style={{ flex: 1, backgroundColor: C.night, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={C.champagne} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {!onboarded ? (
        <OnboardingScreen />
      ) : (
        <NavigationContainer theme={theme} ref={navRef}>
          <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.night }, animation: 'slide_from_right', gestureEnabled: true, fullScreenGestureEnabled: true, animationMatchesGesture: true }}>
            <Stack.Screen name="Tabs" component={Tabs} />
            <Stack.Screen name="Food" component={FoodScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="Profile" component={ProfileScreen} />
            <Stack.Screen name="Advent" component={AdventScreen} />
            <Stack.Screen name="Widgets" component={WidgetsScreen} />
            <Stack.Screen name="Training" component={SportScreen} />
            <Stack.Screen name="SessionEdit" component={SessionEditScreen} />
            <Stack.Screen name="Workout" component={WorkoutScreen} options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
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
