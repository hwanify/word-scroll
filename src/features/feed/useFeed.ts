import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { DEFAULT_QUESTIONS } from '@/constants';
import { applyAnswer, batchItems, nextBatchNumber, visibleFeed, withMilestone, type FeedItem } from '@/core/feed';
import { isMyDeck, levelFor } from '@/core/decks';
import { knownElsewhere } from '@/core/known';
import { learnedIn, levelHint, milestonePassed } from '@/core/progress';
import { buildSession } from '@/core/quiz';
import { pickSession } from '@/core/review';
import { wordById, wordsOf } from '@/core/words';
import { planDailySummaries } from '@/features/summary/schedule';
import { syncLock } from '@/lock/sync';
import { answerFeedback } from '@/platform/feedback';
import { useAppStore } from '@/store/app-store';

export type { FeedItem } from '@/core/feed';

/** After a right answer, open the apps this long later (one restart for a burst of answers). */
const SYNC_AFTER_MS = 15_000;

const deckOf = (id: string) => wordById(id)?.deck;

/** Learned words of the word book being studied. */
function learnedNow(): number {
  const { study, deck } = useAppStore.getState();
  return learnedIn(study, deckOf, deck);
}

/** The offer of another level, once for each level. */
function levelOffer(batch: number): FeedItem[] {
  const { study, level, deck, levelAsked, askedLevel } = useAppStore.getState();
  // The user's own books have no levels.
  const hint = isMyDeck(deck) || levelAsked.includes(`${deck}-${level}`) ? null : levelHint(study, wordsOf(deck), level);
  if (!hint) return [];
  askedLevel();
  return [{ kind: 'level', key: `level-${batch}`, batch, hint }];
}

function nextBatch(batch: number, shown: ReadonlySet<string>): FeedItem[] {
  const { study, level, deck } = useAppStore.getState();
  const words = wordsOf(deck);
  const picks = pickSession(study, words, levelFor(deck, level), DEFAULT_QUESTIONS, Date.now(), Math.random, shown, knownElsewhere(study, deck));
  return batchItems(batch, buildSession(picks, words, Math.random));
}

/**
 * The word feed (the app's main screen): cards come in batches of "questions per session";
 * after each batch a summary card, then the next batch. A card can be swiped away only once
 * it's answered.
 */
export function useFeed() {
  const answer = useAppStore((s) => s.answer);
  const [items, setItems] = useState<FeedItem[]>(() => nextBatch(0, new Set()));
  const [index, setIndex] = useState(0);
  /** Learned words up to the last celebration check: "이미 알아요" and review rounds add some in between. */
  const learned = useRef<number | null>(null);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const syncSoon = useCallback((delay: number) => {
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => {
      syncTimer.current = null;
      void syncLock();
      void planDailySummaries();
    }, delay);
  }, []);

  // Leaving the app (e.g. to the unlocked app) applies the new time right away.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active' && syncTimer.current) syncSoon(0);
    });
    return () => {
      sub.remove();
      if (syncTimer.current) {
        clearTimeout(syncTimer.current);
        void syncLock();
      }
    };
  }, [syncSoon]);

  // Latest list for event handlers (side effects must run once, outside state updaters).
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const choose = useCallback(
    (at: number, choice: number) => {
      const list = itemsRef.current;
      const item = list[at];
      if (!item || item.kind !== 'word' || item.picked !== null) return;
      const before = learned.current ?? learnedNow();
      const added = answer(item.question.wordId, choice === item.question.answerIndex);
      const r = applyAnswer(list, at, choice, added);
      if (!r) return;
      answerFeedback(r.correct);
      const after = learnedNow();
      const goal = r.correct ? milestonePassed(before, after) : null;
      learned.current = r.correct ? after : Math.min(before, after);
      const items = goal !== null ? withMilestone(r.items, at, goal) : r.items;
      const next = r.batchDone ? [...items, ...levelOffer(item.batch), ...nextBatch(nextBatchNumber(items), r.shown)] : items;
      if (r.batchDone) syncSoon(1000);
      else if (added > 0) syncSoon(SYNC_AFTER_MS);
      itemsRef.current = next;
      setItems(next);
    },
    [answer, syncSoon],
  );

  return { items: visibleFeed(items), index, setIndex, choose };
}
