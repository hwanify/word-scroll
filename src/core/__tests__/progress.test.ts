import { describe, expect, it } from 'vitest';

import { countsByBook, isMilestone, learnedIn, learnedWords, nextMilestone, progressOf } from '../progress';
import { emptyStudy } from '../review';
import { wordById, WORDS } from '../words';

describe('progress', () => {
  it('celebrates 10, 30, 50, 100, … then every 500', () => {
    expect([10, 30, 50, 100, 1000, 1500, 2000].every(isMilestone)).toBe(true);
    expect([1, 11, 150, 1200].some(isMilestone)).toBe(false);
    expect(nextMilestone(0)).toBe(10);
    expect(nextMilestone(10)).toBe(30);
    expect(nextMilestone(1000)).toBe(1500);
    expect(nextMilestone(1499)).toBe(1500);
  });

  it('counts one word book: learned, waiting for a check, and the chosen level', () => {
    const travel = WORDS.filter((w) => w.deck === 'travel');
    const [a, b, c, d, e] = travel.filter((w) => w.level === 'basic');
    const other = WORDS.find((w) => w.deck === 'toeic')!;
    const s = { ...emptyStudy(), learned: { [a.id]: 1, [b.id]: 1, [other.id]: 1 }, check: { [c.id]: 5 }, review: { [d.id]: { step: 1 as const, due: 9, misses: 1 }, [e.id]: { step: 0 as const, due: 9, misses: 1 } } };
    const p = progressOf(s, travel, 'basic');
    expect(p).toMatchObject({ learned: 2, checking: 1, levelLearned: 2 });
    // Right at least once: learned, waiting for a check, or right once in the review (not a missed one).
    expect(p.levelRight).toBe(4);
    expect(p.levelTotal).toBe(travel.filter((w) => w.level === 'basic' && !w.deep).length);
    expect(learnedIn(s, (id) => wordById(id)?.deck, 'travel')).toBe(2);
  });

  it('keeps every book: learned words newest first, and the numbers of each', () => {
    const travel = WORDS.filter((w) => w.deck === 'travel');
    const toeic = WORDS.filter((w) => w.deck === 'toeic');
    const [a, b, c, d, e] = travel;
    const s = {
      learned: { [a.id]: 1, [toeic[0].id]: 9, [b.id]: 5 },
      check: { [c.id]: 20 },
      review: { [d.id]: { step: 2 as const, due: 50, misses: 1 }, [e.id]: { step: 0 as const, due: 9, misses: 3 } },
    };
    expect(learnedWords(s, travel).map((w) => w.id)).toEqual([b.id, a.id]);
    // Another book has its own words; going back brings these back.
    expect(learnedWords(s, toeic).map((w) => w.id)).toEqual([toeic[0].id]);
    expect(countsByBook(s, (id) => wordById(id)?.deck)).toEqual({ travel: { learned: 2, right: 4 }, toeic: { learned: 1, right: 1 } });
  });
});
