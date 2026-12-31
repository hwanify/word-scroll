import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

let reduced = false;
let watching = false;
const listeners = new Set<() => void>();

function set(on: boolean) {
  if (on === reduced) return;
  reduced = on;
  listeners.forEach((l) => l());
}

function onChange(listener: () => void) {
  if (!watching) {
    watching = true;
    AccessibilityInfo.isReduceMotionEnabled().then(set, () => {});
    AccessibilityInfo.addEventListener('reduceMotionChanged', set);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** iOS 설정 > 손쉬운 사용 > 동작 > 동작 줄이기: fade instead of turning and sliding. */
export function useReduceMotion(): boolean {
  return useSyncExternalStore(onChange, () => reduced, () => false);
}
