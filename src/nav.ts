import { NavigationProp, NavigatorScreenParams, useNavigation } from '@react-navigation/native';

export type TabParams = {
  Today: undefined;
  Routines: undefined;
  Sport: undefined;
  Habits: undefined;
  Stats: undefined;
};

export type RootParams = {
  Tabs: NavigatorScreenParams<TabParams> | undefined;
  Profile: undefined;
  Advent: undefined;
  Widgets: undefined;
  Food: undefined;
  Notifications: undefined;
  Workout: { sessionId: string; day: string };
  SessionEdit: { sessionId: string };
};

export const useNav = () => useNavigation<NavigationProp<RootParams>>();
