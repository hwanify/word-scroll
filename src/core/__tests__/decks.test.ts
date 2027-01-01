import { describe, expect, it } from 'vitest';

import { DECKS, deckById, isDeckId } from '../decks';
import { choiceMeaning } from '../meaning';
import { buildSession } from '../quiz';
import { seeded } from '../random';
import { thinPos, wordsOf, WORDS } from '../words';

describe('word books', () => {
  it('every word belongs to a known word book', () => {
    expect(WORDS.every((w) => isDeckId(w.deck))).toBe(true);
    expect(wordsOf('toeic').length).toBeGreaterThanOrEqual(1000);
  });

  it('every filled word book has enough words per part of speech and level', () => {
    for (const d of DECKS) {
      const list = wordsOf(d.id);
      if (list.length === 0) continue;
      expect(thinPos(list), d.id).toEqual([]);
      for (const lv of ['basic', 'core', 'advanced'] as const) expect(list.filter((w) => w.level === lv).length, `${d.id} ${lv}`).toBeGreaterThanOrEqual(20);
    }
  });

  it('word ids say their word book (w = TOEIC, s/t/b/d = the others)', () => {
    const prefix = { toeic: 'w', suneung: 's', travel: 't', business: 'b', daily: 'd' } as const;
    for (const w of WORDS) expect(w.id.startsWith(prefix[w.deck as keyof typeof prefix]), w.id).toBe(true);
  });

  it('the sample words of a level are words of that level', () => {
    for (const d of DECKS)
      for (const l of d.levels) {
        const has = new Set(wordsOf(d.id).filter((w) => w.level === l.level && !w.deep).map((w) => w.word));
        const words = l.words.split(', ');
        expect(words.length).toBe(3);
        for (const w of words) expect(has.has(w), `${d.id} ${l.level}: ${w}`).toBe(true);
      }
  });

  it('wrong choices come from the same word book', () => {
    const decks = DECKS.filter((d) => wordsOf(d.id).length > 0);
    const picks = decks.map((d) => ({ wordId: wordsOf(d.id)[0].id, review: true }));
    const qs = buildSession(picks, WORDS, seeded(3));
    for (const q of qs) {
      const deck = WORDS.find((w) => w.id === q.wordId)!.deck;
      const pool = wordsOf(deck!);
      const texts = new Set(pool.flatMap((w) => [w.word, choiceMeaning(w)]));
      for (const c of q.choices) expect(texts.has(c), `${q.wordId}: ${c}`).toBe(true);
    }
  });

  it('unknown ids fall back to TOEIC', () => {
    expect(deckById('nope' as never).id).toBe('toeic');
    expect(isDeckId('travel')).toBe(true);
    expect(isDeckId('x')).toBe(false);
  });
});
