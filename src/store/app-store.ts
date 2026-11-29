import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_QUESTIONS } from '@/constants';
import { applyEmergency, chargeAnswer, emptyTime, type TimeState } from '@/core/charge';
import { emptyStudy, recordAnswer, type StudyState } from '@/core/review';
import { levelForScore, type Level } from '@/core/words';

/** Everything stays on this phone (AsyncStorage). Nothing is sent anywhere. */
export interface Settings {
  onboarded: boolean;
  /** TOEIC target score picked in onboarding. */
  targetScore: number;
  level: Level;
  questionsPerSession: number;
}

interface Data {
  study: StudyState;
  time: TimeState;
}

/** Screen Time bookkeeping (see src/lock/sync.ts). */
export interface LockSync {
  /** When the OS usage monitor was last (re)started. */
  lockSince: number;
  /** Seconds of that monitor's usage already taken off the remaining time. */
  lockCounted: number;
  /** When the usage window ends (0 = none running, -1 = unknown, e.g. after an update). */
  lockUntil: number;
}

interface Actions {
  completeOnboarding(input: { targetScore: number }): void;
  updateSettings(patch: Partial<Settings>): void;
  /** Save one quiz answer. Returns the seconds of time it added (0 when wrong or full). */
  answer(wordId: string, correct: boolean): number;
  /** Once a day: 5 more minutes. False when already used today. */
  emergencyUnlock(): boolean;
  resetAll(): void;
}

export type AppState = Settings & Data & LockSync & Actions;

const defaults: Settings & Data & LockSync = {
  lockSince: 0,
  lockCounted: 0,
  lockUntil: -1,
  onboarded: false,
  targetScore: 700,
  level: 'core',
  questionsPerSession: DEFAULT_QUESTIONS,
  study: emptyStudy(),
  time: emptyTime(),
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...defaults,

      completeOnboarding: ({ targetScore }) => set({ onboarded: true, targetScore, level: levelForScore(targetScore) }),

      updateSettings: (patch) => set(patch),

      answer: (wordId, correct) => {
        const now = Date.now();
        const charged = chargeAnswer(get().time, correct, now);
        set({ study: recordAnswer(get().study, wordId, correct, now), time: charged.state });
        return charged.addedSec;
      },

      emergencyUnlock: () => {
        try {
          set({ time: applyEmergency(get().time, Date.now()) });
          return true;
        } catch {
          return false;
        }
      },

      resetAll: () => set({ ...defaults, study: emptyStudy(), time: emptyTime() }),
    }),
    {
      name: 'wordscroll-v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ onboarded, targetScore, level, questionsPerSession, study, time, lockSince, lockCounted, lockUntil }) => ({
        lockSince,
        lockCounted,
        lockUntil,
        onboarded,
        targetScore,
        level,
        questionsPerSession,
        study,
        time,
      }),
    },
  ),
);

/** True once saved state has been loaded from storage. */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(() => useAppStore.persist.hasHydrated());
  useEffect(() => {
    const unsub = useAppStore.persist.onFinishHydration(() => setHydrated(true));
    setHydrated(useAppStore.persist.hasHydrated());
    return unsub;
  }, []);
  return hydrated;
}

/** Re-render every `ms` milliseconds; returns the current time. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}
