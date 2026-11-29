import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { DEFAULT_QUESTIONS } from '@/constants';
import { buildSession, type Question } from '@/core/quiz';
import { pickSession } from '@/core/review';
import { WORDS } from '@/core/words';
import { planDailySummaries } from '@/features/summary/schedule';
import { syncLock } from '@/lock/sync';
import { answerFeedback } from '@/platform/feedback';
import { useAppStore } from '@/store/app-store';

/** One page of the feed: a word card, or the short summary shown after each batch. */
export type FeedItem =
  | { kind: 'locked'; key: string }
  | { kind: 'word'; key: string; batch: number; pos: number; size: number; question: Question; picked: number | null; added: number }
  | { kind: 'summary'; key: string; batch: number; right: number; size: number; added: number };

/** After a right answer, open the apps this long later (one restart for a burst of answers). */
const SYNC_AFTER_MS = 15_000;

function nextBatch(batch: number, shown: ReadonlySet<string>): FeedItem[] {
  const { study, level } = useAppStore.getState();
  const picks = pickSession(study, WORDS, level, DEFAULT_QUESTIONS, Date.now(), Math.random, shown);
  const qs = buildSession(picks, WORDS, Math.random);
  return qs.map((question, pos) => ({ kind: 'word', key: `${batch}-${pos}-${question.wordId}`, batch, pos, size: qs.length, question, picked: null, added: 0 }));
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
      const correct = choice === item.question.answerIndex;
      const added = answer(item.question.wordId, correct);
      answerFeedback(correct);
      const next = [...list];
      next[at] = { ...item, picked: choice, added };
      // Batch finished: add its summary card and the next batch behind it.
      const batchItems = next.filter((x): x is Extract<FeedItem, { kind: 'word' }> => x.kind === 'word' && x.batch === item.batch);
      if (batchItems.every((x) => x.picked !== null)) {
        const right = batchItems.filter((x) => x.picked === x.question.answerIndex).length;
        const sum = batchItems.reduce((n, x) => n + x.added, 0);
        const shown = new Set(batchItems.map((x) => x.question.wordId));
        next.push({ kind: 'summary', key: `sum-${item.batch}`, batch: item.batch, right, size: batchItems.length, added: sum });
        next.push(...nextBatch(item.batch + 1, shown));
        syncSoon(1000);
      } else if (added > 0) {
        syncSoon(SYNC_AFTER_MS);
      }
      itemsRef.current = next;
      setItems(next);
    },
    [answer, syncSoon],
  );

  // Cards are shown up to the first unanswered one, followed by a dimmed "answer first" card.
  // Swiping onto that card bounces back (see the feed screen), so the scroll never hits a hard
  // stop but you can't skip a word either.
  const firstOpen = items.findIndex((x) => x.kind === 'word' && x.picked === null);
  const visible: FeedItem[] = firstOpen < 0 ? items : [...items.slice(0, firstOpen + 1), { kind: 'locked', key: `locked-${firstOpen}` }];
  /** Last page you may rest on. */
  const lastOpen = firstOpen < 0 ? visible.length - 1 : firstOpen;

  return { items: visible, index, setIndex, choose, lastOpen };
}
