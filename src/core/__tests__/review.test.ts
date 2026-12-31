import { describe, expect, it } from 'vitest';

import { addDays, startOfDay } from '../dates';
import { seeded } from '../random';
import { knownElsewhere } from '../known';
import { dueCount, emptyStudy, markKnown, pickSession, recordAnswer, RECALL_DAYS, rightOn, waitingCount, type StudyState } from '../review';
import { WORDS } from '../words';

const NOW = new Date(2026, 10, 29, 14, 0).getTime();
const DAY = 24 * 3600_000;
const id = (w: string) => WORDS.find((x) => x.word === w)!.id;

describe('right today', () => {
  it('lists new, review and learned words answered right today, not yesterday or missed ones', () => {
    const [fresh, missed, again, learned, old] = WORDS.slice(0, 5).map((w) => w.id);
    let s = recordAnswer(emptyStudy(), old, true, NOW - DAY);
    s = recordAnswer(s, learned, true, NOW - 3 * DAY);
    s = recordAnswer(s, learned, true, NOW);
    s = recordAnswer(s, again, false, NOW - DAY);
    s = recordAnswer(s, again, true, NOW);
    s = recordAnswer(s, fresh, true, NOW);
    s = recordAnswer(s, missed, false, NOW);
    expect(rightOn(s, NOW)).toEqual([learned, again, fresh]);
    expect(rightOn(s, NOW + DAY)).toEqual([]);
    // The card of a day can be opened later, from its notice.
    s = recordAnswer(s, missed, true, NOW + DAY);
    s = recordAnswer(s, old, true, NOW + 2 * DAY);
    expect(rightOn(s, NOW)).toEqual([learned, again, fresh]);
  });
});

describe('review intervals', () => {
  it('missed -> next session -> 3 days -> 7 days -> done', () => {
    const w = id('postpone');
    let s = recordAnswer(emptyStudy(), w, false, NOW);
    expect(s.review[w]).toMatchObject({ step: 0, due: NOW, misses: 1 });
    expect(s.learned[w]).toBeUndefined();

    s = recordAnswer(s, w, true, NOW + 60_000);
    expect(s.review[w].step).toBe(1);
    expect(s.review[w].due).toBe(addDays(startOfDay(NOW), 3));

    s = recordAnswer(s, w, true, NOW + 3 * DAY);
    expect(s.review[w].step).toBe(2);
    expect(s.review[w].due).toBe(addDays(startOfDay(NOW + 3 * DAY), 7));

    s = recordAnswer(s, w, true, NOW + 10 * DAY);
    expect(s.review[w]).toBeUndefined();
    expect(s.learned[w]).toBe(NOW + 10 * DAY);
  });

  it('missing again starts over', () => {
    const w = id('comply');
    let s = recordAnswer(emptyStudy(), w, false, NOW);
    s = recordAnswer(s, w, true, NOW);
    s = recordAnswer(s, w, false, NOW + 3 * DAY);
    expect(s.review[w]).toMatchObject({ step: 0, misses: 2, due: NOW + 3 * DAY });
  });

  it('a new word answered right is asked once more 3 days later, then learned', () => {
    const w = id('deliver');
    let s = recordAnswer(emptyStudy(), w, true, NOW);
    expect(s.review).toEqual({});
    expect(s.check[w]).toBe(addDays(startOfDay(NOW), 3));
    expect(s.learned[w]).toBeUndefined();
    s = recordAnswer(s, w, true, NOW + 3 * DAY);
    expect(s.check[w]).toBeUndefined();
    expect(s.learned[w]).toBe(NOW + 3 * DAY);
  });

  it('a word missed at its check goes into review', () => {
    const w = id('deliver');
    let s = recordAnswer(emptyStudy(), w, true, NOW);
    s = recordAnswer(s, w, false, NOW + 3 * DAY);
    expect(s.check[w]).toBeUndefined();
    expect(s.review[w]).toMatchObject({ step: 0, misses: 1 });
  });

  it('a learned word missed later goes into review', () => {
    let s = recordAnswer(emptyStudy(), id('deliver'), true, NOW);
    s = recordAnswer(s, id('deliver'), true, NOW + 3 * DAY);
    s = recordAnswer(s, id('deliver'), false, NOW + 4 * DAY);
    expect(s.review[id('deliver')].step).toBe(0);
    expect(s.learned[id('deliver')]).toBeUndefined();
  });
});

describe('picking a session', () => {
  it('puts due review words first, then new words of the level', () => {
    let s: StudyState = emptyStudy();
    s = recordAnswer(s, id('liaison'), false, NOW);
    s = recordAnswer(s, id('agenda'), false, NOW);
    const picks = pickSession(s, WORDS, 'basic', 5, NOW + 1000, seeded(1));
    expect(picks).toHaveLength(5);
    expect(
      picks
        .slice(0, 2)
        .map((p) => p.wordId)
        .sort(),
    ).toEqual([id('agenda'), id('liaison')].sort());
    expect(picks.slice(0, 2).every((p) => p.review)).toBe(true);
    for (const p of picks.slice(2)) {
      expect(p.review).toBe(false);
      expect(WORDS.find((w) => w.id === p.wordId)!.level).toBe('basic');
    }
  });

  it('shows new words in the word book order (common words first), specialist terms last', () => {
    const suneung = WORDS.filter((w) => w.deck === 'suneung');
    const picks = pickSession(emptyStudy(), suneung, 'basic', 5, NOW, seeded(7));
    const firstBasic = suneung.filter((w) => w.level === 'basic' && !w.deep).slice(0, 5);
    expect(picks.map((p) => p.wordId)).toEqual(firstBasic.map((w) => w.id));

    // Everything but the specialist terms learned: only then do they come.
    const s = { ...emptyStudy(), learned: Object.fromEntries(suneung.filter((w) => !w.deep).map((w) => [w.id, NOW])) };
    const rest = pickSession(s, suneung, 'core', 5, NOW, seeded(8));
    for (const p of rest) expect(suneung.find((w) => w.id === p.wordId)!.deep).toBe(true);
  });

  it('asks due checks after due reviews, leaving room for new words', () => {
    const toeic = WORDS.filter((w) => w.deck === 'toeic');
    const [a, b, c, d, e] = toeic.slice(100, 105).map((w) => w.id);
    let s: StudyState = emptyStudy();
    for (const x of [a, b, c, d]) s = recordAnswer(s, x, true, NOW);
    s = recordAnswer(s, e, false, NOW);
    const picks = pickSession(s, toeic, 'basic', 5, NOW + 3 * DAY, seeded(9));
    expect(picks[0]).toEqual({ wordId: e, review: true });
    expect(picks.slice(1, 3).every((p) => p.check)).toBe(true);
    expect(picks.slice(3).every((p) => !p.check && !p.review)).toBe(true);
    // Not due yet: not asked.
    const early = pickSession(s, toeic, 'basic', 5, NOW + DAY, seeded(9));
    expect(early.some((p) => p.check)).toBe(false);
  });

  it('does not bring back a review word before it is due', () => {
    let s = recordAnswer(emptyStudy(), id('agenda'), false, NOW);
    s = recordAnswer(s, id('agenda'), true, NOW);
    const picks = pickSession(s, WORDS, 'core', 5, NOW + DAY, seeded(2));
    expect(picks.map((p) => p.wordId)).not.toContain(id('agenda'));
    expect(dueCount(s, NOW + DAY)).toBe(0);
    expect(dueCount(s, addDays(startOfDay(NOW), 3))).toBe(1);
  });

  it('moves to the nearest level when the chosen one runs out', () => {
    // Same as answering every basic word right once (a recordAnswer loop copies the state per answer and times out in CI).
    const basic = WORDS.filter((x) => x.level === 'basic');
    const s = { ...emptyStudy(), learned: Object.fromEntries(basic.map((w) => [w.id, NOW])) };
    const picks = pickSession(s, WORDS, 'basic', 5, NOW, seeded(3));
    for (const p of picks) expect(WORDS.find((w) => w.id === p.wordId)!.level).toBe('core');
  });

  it('never repeats a word and still fills the session when everything is learned', () => {
    // Same as answering every word right once (recordAnswer copies the state per answer, too slow for the whole list).
    const s = { ...emptyStudy(), learned: Object.fromEntries(WORDS.map((w) => [w.id, NOW])) };
    const picks = pickSession(s, WORDS, 'core', 10, NOW, seeded(4));
    expect(picks).toHaveLength(10);
    expect(new Set(picks.map((p) => p.wordId)).size).toBe(10);
  });

  it('a missed word is due right away, even against an older clock', () => {
    const s = recordAnswer(emptyStudy(), id('agenda'), false, NOW);
    expect(dueCount(s, NOW - 60_000)).toBe(1);
  });

  it('can leave out words that were just shown', () => {
    const first = pickSession(emptyStudy(), WORDS, 'basic', 5, NOW, seeded(6));
    const next = pickSession(emptyStudy(), WORDS, 'basic', 5, NOW, seeded(6), new Set(first.map((p) => p.wordId)));
    expect(next.filter((p) => first.some((f) => f.wordId === p.wordId))).toEqual([]);
  });

  it('ignores review entries for words no longer in the list', () => {
    const s = recordAnswer(emptyStudy(), 'w9999', false, NOW);
    const picks = pickSession(s, WORDS, 'basic', 5, NOW, seeded(5));
    expect(picks.map((p) => p.wordId)).not.toContain('w9999');
  });
});

describe('review round helpers', () => {
  it('lists due words, most urgent first, and caps the round', async () => {
    const { dueIds } = await import('../review');
    const a = id('postpone'),
      b = id('invoice'),
      c = id('deadline');
    const s: StudyState = {
      review: {
        [a]: { step: 0, due: NOW - 1000, misses: 1 },
        [b]: { step: 1, due: NOW + 3 * DAY, misses: 1 },
        [c]: { step: 0, due: NOW - 5000, misses: 2 },
      },
      check: {},
      learned: {},
    };
    expect(dueIds(s, NOW)).toEqual([c, a]);
    expect(dueIds(s, NOW, 1)).toEqual([c]);
    expect(dueIds(s, NOW + 4 * DAY)).toEqual([c, a, b]);
  });

  it('asks every waiting word once, then the missed ones again', async () => {
    const { roundIds } = await import('../review');
    const [a, b, c] = ['postpone', 'invoice', 'deadline'].map(id);
    let s = emptyStudy();
    for (const w of [a, b, c]) s = recordAnswer(s, w, false, NOW - DAY);
    expect(roundIds(s, new Set(), NOW)).toMatchObject({ retry: false });
    expect(roundIds(s, new Set(), NOW).ids).toHaveLength(3);
    // a right, b missed again: c is still to come, then only b.
    s = recordAnswer(recordAnswer(s, a, true, NOW), b, false, NOW);
    expect(roundIds(s, new Set([a, b]), NOW)).toEqual({ ids: [c], retry: false });
    s = recordAnswer(s, c, true, NOW);
    expect(roundIds(s, new Set([a, b, c]), NOW)).toEqual({ ids: [b], retry: true });
    s = recordAnswer(s, b, true, NOW);
    expect(roundIds(s, new Set([a, b, c]), NOW)).toEqual({ ids: [], retry: false });
    expect(roundIds(recordAnswer(s, b, false, NOW), new Set(), NOW, () => false).ids).toEqual([]);
  });

  it('orders the review list: shakiest due words first, then the rest by return date', async () => {
    const { reviewOrder } = await import('../review');
    const [a, b, c, d, e] = ['postpone', 'invoice', 'deadline', 'schedule', 'deliver'].map(id);
    const s: StudyState = {
      review: {
        [a]: { step: 1, due: NOW - 1000, misses: 1 },
        [b]: { step: 0, due: NOW - 500, misses: 1 },
        [c]: { step: 0, due: NOW, misses: 3 },
        [d]: { step: 2, due: NOW + 7 * DAY, misses: 1 },
        [e]: { step: 1, due: NOW + 3 * DAY, misses: 2 },
      },
      check: {},
      learned: {},
    };
    expect(reviewOrder(s, NOW)).toEqual([
      { id: c, due: true },
      { id: b, due: true },
      { id: a, due: true },
      { id: e, due: false },
      { id: d, due: false },
    ]);
  });

  it('tells what an answer does to a review word', async () => {
    const { reviewOutcome, rightsToGo } = await import('../review');
    expect(reviewOutcome({ step: 0, due: NOW, misses: 1 }, true)).toBe('in3');
    expect(reviewOutcome({ step: 1, due: NOW, misses: 1 }, true)).toBe('in7');
    expect(reviewOutcome({ step: 2, due: NOW, misses: 1 }, true)).toBe('done');
    expect(reviewOutcome({ step: 2, due: NOW, misses: 1 }, false)).toBe('again');
    expect(rightsToGo({ step: 0, due: NOW, misses: 1 })).toBe(3);
    expect(rightsToGo({ step: 2, due: NOW, misses: 1 })).toBe(1);
  });
});

describe('words known already', () => {
  it('"이미 알아요" learns a new word at once, and can be taken back', () => {
    const w = id('postpone');
    const right = recordAnswer(emptyStudy(), w, true, NOW);
    const known = markKnown(right, w, true, NOW);
    expect(known).toEqual({ review: {}, check: {}, learned: { [w]: NOW } });
    expect(rightOn(known, NOW)).toEqual([w]);
    expect(markKnown(known, w, false, NOW)).toEqual(right);
  });

  it('does not ask a word learned in another book as new, unless nothing else is left', () => {
    const toeic = WORDS.filter((x) => x.deck === 'toeic');
    const there = WORDS.find((x) => x.deck === 'suneung' && x.word === 'maintain')!;
    const here = toeic.find((x) => x.word === 'maintain')!;
    const s: StudyState = { ...emptyStudy(), learned: { [there.id]: NOW } };
    const known = knownElsewhere(s, 'toeic');
    expect([...known]).toEqual([here.id]);
    expect(knownElsewhere(s, 'suneung').size).toBe(0);
    const two = [here, toeic.find((x) => x.id !== here.id)!];
    const ids = (n: number) => pickSession(s, two, 'core', n, NOW, seeded(1), undefined, known).map((p) => p.wordId);
    expect(ids(1)).toEqual([two[1].id]);
    expect(ids(2)).toEqual([two[1].id, here.id]);
  });
});

describe('learned words after a month', () => {
  const book = WORDS.filter((x) => x.deck === 'toeic').slice(0, 20);
  const [a, b] = book.map((x) => x.id);
  const late = addDays(NOW, RECALL_DAYS);

  it('come back one per session, the oldest first', () => {
    const s: StudyState = { ...emptyStudy(), learned: { [a]: NOW + 1000, [b]: NOW } };
    const picks = (now: number) => pickSession(s, book, 'core', 5, now, seeded(1)).filter((p) => p.recall);
    expect(picks(addDays(late, -1))).toEqual([]);
    expect(picks(late)).toEqual([{ wordId: b, review: false, recall: true }]);
  });

  it('right: known for another month; wrong: back to review', () => {
    const s: StudyState = { ...emptyStudy(), learned: { [a]: NOW } };
    expect(recordAnswer(s, a, true, addDays(late, -1)).learned[a]).toBe(NOW);
    expect(recordAnswer(s, a, true, late).learned[a]).toBe(late);
    const wrong = recordAnswer(s, a, false, late);
    expect(wrong.learned[a]).toBeUndefined();
    expect(wrong.review[a].step).toBe(0);
  });
});

describe('words waiting', () => {
  it('counts missed words and checks due by then, in one book', () => {
    const [a, b, c, d] = WORDS.map((x) => x.id);
    let s = recordAnswer(emptyStudy(), a, false, NOW);
    s = recordAnswer(s, b, true, NOW);
    s = recordAnswer(s, c, false, NOW);
    s = { ...s, learned: { [d]: NOW } };
    expect(waitingCount(s, NOW, () => true)).toBe(2);
    expect(waitingCount(s, addDays(NOW, 3), () => true)).toBe(3);
    expect(waitingCount(s, addDays(NOW, 3), (x) => x !== a)).toBe(2);
  });
});
