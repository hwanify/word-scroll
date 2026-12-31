import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { applyEmergency, chargeAnswer, emptyTime, type TimeState } from '@/core/charge';
import type { LockBook } from '@/core/lockPlan';

import { migrateSaved, STORE_VERSION } from './migrate';
import { emptyStudy, markKnown, recordAnswer, type StudyState } from '@/core/review';
import type { DeckId } from '@/core/decks';
import type { Level } from '@/core/words';

/** Everything stays on this phone (AsyncStorage). Nothing is sent anywhere. */
export interface Settings {
  onboarded: boolean;
  /** Word book being studied (토익, 수능, 여행 영어, …). */
  deck: DeckId;
  level: Level;
}

interface Data {
  study: StudyState;
  time: TimeState;
  /** Levels ("suneung-core") another level was already offered for. */
  levelAsked: string[];
}

/** Screen Time bookkeeping (see src/core/lockPlan.ts and src/lock/sync.ts). */
export type LockSync = LockBook;

interface Actions {
  completeOnboarding(input: { deck: DeckId; level: Level }): void;
  updateSettings(patch: Partial<Settings>): void;
  /** Save one quiz answer. Returns the seconds of time it added (0 when wrong or full). */
  answer(wordId: string, correct: boolean): number;
  /** "이미 알아요" on a new word: learned at once, or back to being checked later. */
  setKnown(wordId: string, known: boolean): void;
  /** Another level was offered for the current one: don't offer again. */
  askedLevel(): void;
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
  deck: 'toeic',
  level: 'core',
  study: emptyStudy(),
  time: emptyTime(),
  levelAsked: [],
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...defaults,

      completeOnboarding: ({ deck, level }) => set({ onboarded: true, deck, level }),

      updateSettings: (patch) => set(patch),

      answer: (wordId, correct) => {
        const now = Date.now();
        const charged = chargeAnswer(get().time, correct, now);
        set({ study: recordAnswer(get().study, wordId, correct, now), time: charged.state });
        return charged.addedSec;
      },

      setKnown: (wordId, known) => set({ study: markKnown(get().study, wordId, known, Date.now()) }),

      askedLevel: () => set({ levelAsked: [...get().levelAsked, `${get().deck}-${get().level}`] }),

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
      version: STORE_VERSION,
      migrate: (saved, version) => migrateSaved(saved, version) as unknown as AppState,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ onboarded, deck, level, study, time, levelAsked, lockSince, lockCounted, lockUntil }) => ({
        lockSince,
        lockCounted,
        lockUntil,
        onboarded,
        deck,
        level,
        study,
        time,
        levelAsked,
      }),
    },
  ),
);

/** True once saved state has been loaded from storage. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    (onChange) => useAppStore.persist.onFinishHydration(onChange),
    () => useAppStore.persist.hasHydrated(),
  );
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
