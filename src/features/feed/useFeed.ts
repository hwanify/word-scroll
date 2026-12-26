import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { DEFAULT_QUESTIONS } from '@/constants';
import { applyAnswer, batchItems, nextBatchNumber, visibleFeed, withMilestone, type FeedItem } from '@/core/feed';
import { isMilestone, learnedIn } from '@/core/progress';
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

function nextBatch(batch: number, shown: ReadonlySet<string>): FeedItem[] {
  const { study, level, deck } = useAppStore.getState();
  const words = wordsOf(deck);
  const picks = pickSession(study, words, level, DEFAULT_QUESTIONS, Date.now(), Math.random, shown);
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
      const before = learnedNow();
      const added = answer(item.question.wordId, choice === item.question.answerIndex);
      const r = applyAnswer(list, at, choice, added);
      if (!r) return;
      answerFeedback(r.correct);
      const after = learnedNow();
      const items = after > before && isMilestone(after) ? withMilestone(r.items, at, after) : r.items;
      const next = r.batchDone ? [...items, ...nextBatch(nextBatchNumber(items), r.shown)] : items;
      if (r.batchDone) syncSoon(1000);
      else if (added > 0) syncSoon(SYNC_AFTER_MS);
      itemsRef.current = next;
      setItems(next);
    },
    [answer, syncSoon],
  );

  const { visible, lastOpen } = visibleFeed(items);

  return { items: visible, index, setIndex, choose, lastOpen };
}
