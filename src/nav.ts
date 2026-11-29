import { NavigationProp, useNavigation } from '@react-navigation/native';

export type RootParams = {
  Tabs: undefined;
  Food: undefined;
  Notifications: undefined;
  Week: undefined;
  Workout: { sessionId: string; day: string };
  SessionEdit: { sessionId: string };
};

export const useNav = () => useNavigation<NavigationProp<RootParams>>();
