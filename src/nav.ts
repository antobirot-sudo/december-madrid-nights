import { NavigationProp, NavigatorScreenParams, useNavigation } from '@react-navigation/native';

export type TabParams = {
  Home: undefined;
  Sport: { tab?: 'week' | 'records' | 'history' } | undefined;
  Progress: undefined;
  Health: undefined;
  Advent: undefined;
};

export type RootParams = {
  Tabs: NavigatorScreenParams<TabParams> | undefined;
  Session: { date: string };
  Sleep: undefined;
  Record: { id: string };
  Report: { month: string };
  Settings: undefined;
};

export const useNav = () => useNavigation<NavigationProp<RootParams>>();
