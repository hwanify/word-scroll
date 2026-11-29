import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_QUESTIONS, SECONDS_PER_WORD } from '@/constants';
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
}

interface Actions {
  completeOnboarding(input: { targetScore: number }): void;
  updateSettings(patch: Partial<Settings>): void;
  /** Save one quiz answer. Returns the seconds of time it added (0 when wrong). */
  answer(wordId: string, correct: boolean): number;
  resetAll(): void;
}

export type AppState = Settings & Data & Actions;

const defaults: Settings & Data = {
  onboarded: false,
  targetScore: 700,
  level: 'core',
  questionsPerSession: DEFAULT_QUESTIONS,
  study: emptyStudy(),
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...defaults,

      completeOnboarding: ({ targetScore }) => set({ onboarded: true, targetScore, level: levelForScore(targetScore) }),

      updateSettings: (patch) => set(patch),

      answer: (wordId, correct) => {
        set({ study: recordAnswer(get().study, wordId, correct, Date.now()) });
        return correct ? SECONDS_PER_WORD : 0;
      },

      resetAll: () => set({ ...defaults, study: emptyStudy() }),
    }),
    {
      name: 'wordscroll-v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ onboarded, targetScore, level, questionsPerSession, study }) => ({
        onboarded,
        targetScore,
        level,
        questionsPerSession,
        study,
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
