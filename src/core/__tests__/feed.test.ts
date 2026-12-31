import { describe, expect, it } from 'vitest';

import { applyAnswer, batchItems, nextBatchNumber, visibleFeed, withMilestone, type FeedItem } from '../feed';
import { buildSession } from '../quiz';
import { seeded } from '../random';
import { WORDS } from '../words';

function batch(n: number, size = 3, seed = 1) {
  const picks = WORDS.slice(n * size, n * size + size).map((w) => ({ wordId: w.id, review: false }));
  return batchItems(n, buildSession(picks, WORDS, seeded(seed)));
}
const right = (item: FeedItem) => (item.kind === 'word' ? item.question.answerIndex : -1);
const wrong = (item: FeedItem) => (item.kind === 'word' ? (item.question.answerIndex + 1) % 4 : -1);

describe('word feed', () => {
  it('ends at the first unanswered card, so there is nothing to swipe to', () => {
    const items = batch(0);
    expect(visibleFeed(items)).toEqual([items[0]]);
  });

  it('records an answer once; a second tap is ignored', () => {
    const items = batch(0);
    const r = applyAnswer(items, 0, right(items[0]), 60)!;
    expect(r.correct).toBe(true);
    expect(r.batchDone).toBe(false);
    expect(applyAnswer(r.items, 0, wrong(items[0]), 0)).toBeNull();
    expect(visibleFeed(r.items)).toHaveLength(2);
  });

  it('adds a summary card with the right count and minutes when the batch ends', () => {
    let items: FeedItem[] = batch(0);
    const plan = [true, false, true];
    let last = null;
    for (let i = 0; i < plan.length; i++) {
      last = applyAnswer(items, i, plan[i] ? right(items[i]) : wrong(items[i]), plan[i] ? 60 : 0)!;
      items = last.items;
    }
    expect(last!.batchDone).toBe(true);
    const summary = items[items.length - 1];
    expect(summary).toMatchObject({ kind: 'summary', right: 2, size: 3, added: 120, results: plan });
    expect(summary).toMatchObject({ missed: [batch(0)[1].question.wordId] });
    expect(last!.shown.size).toBe(3);
    expect(nextBatchNumber(items)).toBe(1);
  });

  it('counts only the minutes actually added (time was full)', () => {
    let items: FeedItem[] = batch(0, 2);
    items = applyAnswer(items, 0, right(items[0]), 60)!.items;
    const r = applyAnswer(items, 1, right(items[1]), 0)!;
    expect(r.items[r.items.length - 1]).toMatchObject({ kind: 'summary', right: 2, added: 60 });
  });

  it('cannot answer a card that has no question', () => {
    const items: FeedItem[] = [{ kind: 'milestone', key: 'm', batch: 0, count: 10 }];
    expect(applyAnswer(items, 0, 0, 60)).toBeNull();
    expect(applyAnswer(items, 5, 0, 60)).toBeNull();
  });

  it('after a full batch, shows the summary and the first card of the next batch', () => {
    let items: FeedItem[] = batch(0, 1);
    items = applyAnswer(items, 0, right(items[0]), 60)!.items;
    expect(visibleFeed(items).map((x) => x.kind)).toEqual(['word', 'summary']);
    items = [...items, ...batch(1, 2, 2)];
    expect(visibleFeed(items).map((x) => x.kind)).toEqual(['word', 'summary', 'word']);
  });

  it('puts a celebration card right after the answered card', () => {
    const items = batch(0);
    const r = applyAnswer(items, 0, right(items[0]), 60)!;
    const next = withMilestone(r.items, 0, 100);
    expect(next[1]).toMatchObject({ kind: 'milestone', count: 100, batch: 0 });
    expect(next).toHaveLength(r.items.length + 1);
    // Still has to answer the next word card before moving past it.
    expect(visibleFeed(next).map((x) => x.kind)).toEqual(['word', 'milestone', 'word']);
  });
});
