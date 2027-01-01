import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { applyEmergency, chargeAnswer, emptyTime, type TimeState } from '@/core/charge';
import type { LockBook } from '@/core/lockPlan';
import { changeRule, DEFAULT_RULES, ruleAt, type TimeRules } from '@/core/timeRules';

import { migrateSaved, STORE_VERSION } from './migrate';
import { emptyStudy, markKnown, recordAnswer, type StudyState } from '@/core/review';
import { isMyDeck, type BuiltInDeck, type DeckId, type MyDeck } from '@/core/decks';
import { dropRecords, makeBook, nextBookId, registerBooks, type DraftWord, type MyBook } from '@/core/myBooks';
import type { Level } from '@/core/words';

/** Everything stays on this phone (AsyncStorage). Nothing is sent anywhere. */
export interface Settings extends TimeRules {
  onboarded: boolean;
  /** Word book being studied (토익, 수능, 여행 영어, …). */
  deck: DeckId;
  /** The built-in book studied last: where the app goes back to when a book of the user's own is removed. */
  baseDeck: BuiltInDeck;
  level: Level;
  /** Say the English word by itself as it shows. Tapping a word says it either way. */
  sayWords: boolean;
}

interface Data {
  study: StudyState;
  time: TimeState;
  /** Levels ("suneung-core") another level was already offered for. */
  levelAsked: string[];
  /** Word books made from photos. */
  myBooks: MyBook[];
  /** Goes up whenever a book is saved or removed: the word feed starts over. Not saved. */
  booksChanged: number;
}

/** Screen Time bookkeeping (see src/core/lockPlan.ts and src/lock/sync.ts). */
export type LockSync = LockBook;

interface Actions {
  completeOnboarding(input: { deck: BuiltInDeck; level: Level; wordMin: number }): void;
  updateSettings(patch: Partial<Omit<Settings, keyof TimeRules | 'baseDeck'>>): void;
  /** Save a new book (no id) or the changed words of one. Records of words taken out go with them. Returns its id. */
  saveBook(input: { id?: MyDeck; name: string; words: readonly DraftWord[] }): MyDeck;
  /** Remove a book and the records of its words. */
  removeBook(id: MyDeck): void;
  /** Minutes per word (more of them starts tomorrow), or most minutes stored (at once). */
  setRule(rule: keyof TimeRules, min: number): void;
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
  baseDeck: 'toeic',
  level: 'core',
  sayWords: false,
  ...DEFAULT_RULES,
  study: emptyStudy(),
  time: emptyTime(),
  levelAsked: [],
  myBooks: [],
  booksChanged: 0,
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...defaults,

      completeOnboarding: ({ deck, level, wordMin }) => set({ onboarded: true, deck, baseDeck: deck, level, perWord: { min: wordMin } }),

      updateSettings: (patch) => set(patch.deck && !isMyDeck(patch.deck) ? { ...patch, baseDeck: patch.deck } : patch),

      saveBook: ({ id, name, words }) => {
        const books = get().myBooks;
        const old = books.find((b) => b.id === id);
        const book = makeBook(old?.id ?? nextBookId(books), name, words, old);
        const kept = new Set(book.words.map((w) => w.id));
        const myBooks = old ? books.map((b) => (b.id === old.id ? book : b)) : [...books, book];
        registerBooks(myBooks);
        set({
          myBooks,
          study: old ? dropRecords(get().study, (w) => w.startsWith(`${old.id}-`) && !kept.has(w)) : get().study,
          booksChanged: get().booksChanged + 1,
        });
        return book.id;
      },

      removeBook: (id) => {
        const myBooks = get().myBooks.filter((b) => b.id !== id);
        registerBooks(myBooks);
        set({
          myBooks,
          study: dropRecords(get().study, (w) => w.startsWith(`${id}-`)),
          booksChanged: get().booksChanged + 1,
          ...(get().deck === id ? { deck: get().baseDeck } : {}),
        });
      },

      setRule: (rule, min) => set({ [rule]: changeRule(rule, get()[rule], min, Date.now()) } as Partial<TimeRules>),

      answer: (wordId, correct) => {
        const now = Date.now();
        const charged = chargeAnswer(get().time, correct, now, { wordMin: ruleAt(get().perWord, now), maxMin: ruleAt(get().maxTime, now) });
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

      // The books the user made are not records: they stay.
      resetAll: () => set({ ...defaults, study: emptyStudy(), time: emptyTime(), myBooks: get().myBooks, booksChanged: get().booksChanged + 1 }),
    }),
    {
      name: 'wordscroll-v1',
      version: STORE_VERSION,
      migrate: (saved, version) => migrateSaved(saved, version) as unknown as AppState,
      storage: createJSONStorage(() => AsyncStorage),
      // The quiz looks words up by book and by id (src/core/words.ts): the user's books go there
      // as soon as they are read from storage. A book that is gone can't stay the one studied.
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        registerBooks(state.myBooks);
        if (isMyDeck(state.deck) && !state.myBooks.some((b) => b.id === state.deck)) useAppStore.setState({ deck: state.baseDeck });
      },
      partialize: ({ onboarded, deck, baseDeck, level, sayWords, perWord, maxTime, study, time, levelAsked, myBooks, lockSince, lockCounted, lockUntil }) => ({
        lockSince,
        lockCounted,
        lockUntil,
        onboarded,
        deck,
        baseDeck,
        level,
        sayWords,
        perWord,
        maxTime,
        study,
        time,
        levelAsked,
        myBooks,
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

/** Most seconds that can be stored right now (a higher number picked today starts tomorrow). */
export function useMaxSec(): number {
  const now = useNow(60_000);
  return useAppStore((s) => ruleAt(s.maxTime, now)) * 60;
}
