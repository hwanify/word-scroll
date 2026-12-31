import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** A short vibration for right / wrong answers (iPhone only; quiet on the web). */
export function answerFeedback(correct: boolean): void {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {
    // no haptics on this device
  });
}

/** The small tick of a wheel passing a number. */
export function tickFeedback(): void {
  if (Platform.OS === 'web') return;
  Haptics.selectionAsync().catch(() => {
    // no haptics on this device
  });
}
