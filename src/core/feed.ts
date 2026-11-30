import type { Question } from './quiz';

/** One page of the word feed: a word card, the summary after a batch, or the "answer first" card. */
export type FeedItem =
  | { kind: 'locked'; key: string }
  | { kind: 'word'; key: string; batch: number; pos: number; size: number; question: Question; picked: number | null; added: number }
  | { kind: 'summary'; key: string; batch: number; right: number; size: number; added: number };

export type WordItem = Extract<FeedItem, { kind: 'word' }>;

/** Word cards for one batch of questions. */
export function batchItems(batch: number, questions: readonly Question[]): WordItem[] {
  return questions.map((question, pos) => ({
    kind: 'word',
    key: `${batch}-${pos}-${question.wordId}`,
    batch,
    pos,
    size: questions.length,
    question,
    picked: null,
    added: 0,
  }));
}

export interface AnswerResult {
  items: FeedItem[];
  correct: boolean;
  /** The batch is complete: a summary card was added and the next batch is needed. */
  batchDone: boolean;
  /** Words of the finished batch (to leave out of the next one). */
  shown: Set<string>;
}

/**
 * Record an answer on card `at`. Returns null when it can't be answered (not a word card, or
 * already answered). When it completes its batch, the summary card is appended.
 */
export function applyAnswer(items: readonly FeedItem[], at: number, choice: number, addedSec: number): AnswerResult | null {
  const item = items[at];
  if (!item || item.kind !== 'word' || item.picked !== null) return null;
  const correct = choice === item.question.answerIndex;
  const next = [...items];
  next[at] = { ...item, picked: choice, added: addedSec };
  const batch = next.filter((x): x is WordItem => x.kind === 'word' && x.batch === item.batch);
  const batchDone = batch.every((x) => x.picked !== null);
  const shown = new Set(batch.map((x) => x.question.wordId));
  if (batchDone) {
    next.push({
      kind: 'summary',
      key: `sum-${item.batch}`,
      batch: item.batch,
      right: batch.filter((x) => x.picked === x.question.answerIndex).length,
      size: batch.length,
      added: batch.reduce((n, x) => n + x.added, 0),
    });
  }
  return { items: next, correct, batchDone, shown };
}

/**
 * What the feed shows: everything up to the first unanswered card, then a dimmed "answer first"
 * card (resting on it springs back). `lastOpen` is the last page you may rest on.
 */
export function visibleFeed(items: readonly FeedItem[]): { visible: FeedItem[]; lastOpen: number } {
  const firstOpen = items.findIndex((x) => x.kind === 'word' && x.picked === null);
  if (firstOpen < 0) return { visible: [...items], lastOpen: items.length - 1 };
  return { visible: [...items.slice(0, firstOpen + 1), { kind: 'locked', key: `locked-${firstOpen}` }], lastOpen: firstOpen };
}

/** Next batch number after the last one in the list. */
export function nextBatchNumber(items: readonly FeedItem[]): number {
  let max = -1;
  for (const x of items) if (x.kind !== 'locked' && x.batch > max) max = x.batch;
  return max + 1;
}
