// Small touches of vibration. Silently does nothing where haptics aren't available (web, some Androids).
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const on = Platform.OS === 'ios' || Platform.OS === 'android';

/** A button press. */
export const tap = () => {
  if (on) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

/** Picking one option out of several (a ladder rung, a date, an amount). */
export const select = () => {
  if (on) Haptics.selectionAsync().catch(() => {});
};

/** Something good happened (a hunch was locked in). */
export const success = () => {
  if (on) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};
