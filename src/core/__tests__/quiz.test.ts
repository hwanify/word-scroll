import { describe, expect, it } from 'vitest';

import { choiceMeaning, hideAnswer } from '../meaning';
import { buildQuestion, buildSession, choiceWord, isPhrase, mixedDirections, overlaps, pickDistractors, senses } from '../quiz';
import { seeded } from '../random';
import { thinPos, validateWords, WORDS, type Word } from '../words';

const byWord = (w: string) => WORDS.find((x) => x.word === w)!;

describe('word list', () => {
  it('is valid', () => {
    expect(validateWords(WORDS)).toEqual([]);
  });

  it('every example sentence has its Korean meaning', () => {
    expect(WORDS.filter((w) => !w.exampleKo?.trim()).map((w) => w.id)).toEqual([]);
  });

  it('has words at every level and 4+ per part of speech', () => {
    for (const level of ['basic', 'core', 'advanced']) expect(WORDS.filter((w) => w.level === level).length).toBeGreaterThanOrEqual(10);
    expect(thinPos(WORDS)).toEqual([]);
  });

  it('every example sentence contains its word (so it can be highlighted)', () => {
    const missing = WORDS.filter((w) => {
      const stem = w.word.length > 4 && w.word.endsWith('e') ? w.word.slice(0, -1) : w.word;
      return !new RegExp(`\\b${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(w.example);
    });
    expect(missing.map((w) => w.word)).toEqual([]);
  });

  it('has no duplicate words within a word book', () => {
    const seen = new Set<string>();
    const dupes = WORDS.filter((w) => {
      const k = `${w.deck}:${w.word.toLowerCase()}`;
      if (seen.has(k)) return true;
      seen.add(k);
      return false;
    });
    expect(dupes.map((w) => w.word)).toEqual([]);
  });

  it('reports broken entries', () => {
    const errors = validateWords([{ id: 'x', word: 'a', meaning: '', pos: 'thing', example: 'b', level: 'easy', tags: [] }, { id: 'x' }]);
    expect(errors.join('\n')).toMatch(/meaning/);
    expect(errors.join('\n')).toMatch(/pos "thing"/);
    expect(errors.join('\n')).toMatch(/level "easy"/);
    expect(errors.join('\n')).toMatch(/겹쳐요/);
  });
});

describe('distractors', () => {
  it('are three words of the same part of speech, never the answer', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const word = WORDS[seed % WORDS.length];
      const d = pickDistractors(word, WORDS, 'ko-en', seeded(seed));
      expect(d).toHaveLength(3);
      expect(new Set(d).size).toBe(3);
      expect(d).not.toContain(word.word);
      for (const text of d) expect(WORDS.some((w) => w.word === text && w.pos === word.pos), text).toBe(true);
    }
  });

  it('are phrases for a phrase and single words for a single word', () => {
    const phrases = WORDS.filter(isPhrase);
    const singles = WORDS.filter((w) => !isPhrase(w));
    for (let seed = 1; seed <= 50; seed++) {
      for (const word of [phrases[(seed * 37) % phrases.length], singles[(seed * 37) % singles.length]]) {
        const d = pickDistractors(word, WORDS, 'ko-en', seeded(seed));
        for (const text of d) expect(text.includes(' '), `${word.word}: ${text}`).toBe(isPhrase(word));
      }
    }
  });

  it('fill up from other parts of speech when there are too few', () => {
    const tiny: Word[] = [byWord('schedule'), byWord('department'), byWord('deliver'), byWord('attend'), byWord('available')];
    const d = pickDistractors(tiny[0], tiny, 'en-ko', seeded(3));
    expect(d).toHaveLength(3);
    expect(d).toContain(byWord('department').meaning);
  });
});

describe('whole word list', () => {
  it('gives every word 4 distinct choices in both directions, none sharing a sense with the answer', () => {
    const rng = seeded(99);
    const bad: string[] = [];
    // Like buildSession: wrong choices come from the word's own word book.
    const pools = new Map<string | undefined, Word[]>();
    for (const w of WORDS) pools.set(w.deck, [...(pools.get(w.deck) ?? []), w]);
    // Look choices up in the same word book: another book may use the same text for a different word.
    const byText = new Map<string | undefined, Record<'en-ko' | 'ko-en', Map<string, Word>>>();
    for (const x of WORDS) {
      let m = byText.get(x.deck);
      if (!m) byText.set(x.deck, (m = { 'en-ko': new Map(), 'ko-en': new Map() }));
      if (!m['en-ko'].has(choiceMeaning(x))) m['en-ko'].set(choiceMeaning(x), x);
      if (!m['ko-en'].has(x.word)) m['ko-en'].set(x.word, x);
    }
    for (const w of WORDS) {
      for (const dir of ['en-ko', 'ko-en'] as const) {
        const q = buildQuestion(w, pools.get(w.deck)!, dir, false, rng);
        const others = q.choices.filter((_, i) => i !== q.answerIndex);
        const clash = others.some((c) => {
          const o = byText.get(w.deck)![dir].get(c);
          return !o || overlaps(o, w);
        });
        if (q.choices.length !== 4 || new Set(q.choices).size !== 4 || clash) bad.push(`${w.word} ${dir}`);
      }
    }
    expect(bad).toEqual([]);
  }, 30_000);
});

describe('synonyms', () => {
  it('never offers a wrong choice that shares a sense with the answer', () => {
    const mk = (id: string, word: string, meaning: string): Word => ({ id, word, meaning, pos: 'verb', example: word, level: 'core', tags: [] });
    const list = [
      mk('a', 'postpone', '연기하다, 미루다'),
      mk('b', 'delay', '미루다, 지연시키다'),
      mk('c', 'defer', '연기하다(나중으로)'),
      mk('d', 'attend', '참석하다'),
      mk('e', 'arrange', '준비하다'),
      mk('f', 'reserve', '예약하다'),
    ];
    for (let seed = 1; seed <= 40; seed++) {
      const d = pickDistractors(list[0], list, 'ko-en', seeded(seed));
      expect(d).toHaveLength(3);
      expect(d).not.toContain('delay');
      expect(d).not.toContain('defer');
    }
  });

  it('splits meanings into senses', () => {
    expect([...senses('연기하다, 미루다')]).toEqual(['연기하다', '미루다']);
    expect([...senses('품질 보증(서)')]).toEqual(['품질 보증']);
  });

  it('treats meanings that differ only in spacing as the same sense', () => {
    const inDeck = (w: string, deck: string) => WORDS.find((x) => x.word === w && x.deck === deck)!;
    // 교통카드 / 교통 카드: both would be right.
    expect(overlaps(inDeck('transit card', 'travel'), inDeck('travel card', 'travel'))).toBe(true);
  });

  it('counts senses the same word has in other word books', () => {
    const inDeck = (w: string, deck: string) => WORDS.find((x) => x.word === w && x.deck === deck)!;
    // 수능 sustain is 지속시키다, but 토익 sustain is 유지하다: not a fair wrong choice for 수능 maintain.
    expect(overlaps(inDeck('maintain', 'suneung'), inDeck('sustain', 'suneung'))).toBe(true);
    expect(overlaps(inDeck('maintain', 'suneung'), inDeck('attend', 'suneung'))).toBe(false);
  });
});

describe('questions', () => {
  it('en-ko shows the word and asks for its meaning', () => {
    const w = byWord('agenda');
    const q = buildQuestion(w, WORDS, 'en-ko', false, seeded(7));
    expect(q.prompt).toBe('agenda');
    expect(q.choices).toHaveLength(4);
    expect(q.choices[q.answerIndex]).toBe(choiceMeaning(w));
  });

  it('ko-en shows the meaning and asks for the word', () => {
    const w = byWord('agenda');
    const q = buildQuestion(w, WORDS, 'ko-en', true, seeded(7));
    expect(q.prompt).toBe(hideAnswer(w));
    expect(q.choices[q.answerIndex]).toBe('agenda');
    expect(q.review).toBe(true);
  });

  it('the answer is not written in the question', () => {
    const w = byWord('regardless');
    expect(buildQuestion(w, WORDS, 'ko-en', false, seeded(7)).prompt).toBe('상관없이');
    const q = buildQuestion(byWord('hustle culture'), WORDS, 'en-ko', false, seeded(7));
    expect(q.choices[q.answerIndex]).toBe('허슬 문화');
  });

  it('a session mixes both directions', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const dirs = mixedDirections(5, seeded(seed));
      expect(dirs.filter((d) => d === 'en-ko').length).toBeGreaterThanOrEqual(2);
      expect(dirs.filter((d) => d === 'ko-en').length).toBeGreaterThanOrEqual(2);
    }
  });

  it('a session has one question per picked word and skips unknown ids', () => {
    const picks = WORDS.slice(0, 5).map((w) => ({ wordId: w.id, review: false }));
    const qs = buildSession([...picks, { wordId: 'gone', review: true }], WORDS, seeded(11));
    expect(qs).toHaveLength(5);
    expect(new Set(qs.map((q) => q.wordId))).toEqual(new Set(picks.map((p) => p.wordId)));
  });
});

describe('choiceWord', () => {
  it('finds the word behind every choice, both ways', () => {
    const rng = seeded(7);
    const word = byWord('beyond');
    const pool = WORDS.filter((w) => w.deck === word.deck);
    for (const direction of ['en-ko', 'ko-en'] as const) {
      const q = buildQuestion(word, pool, direction, false, rng);
      q.choices.forEach((text, i) => {
        const w = choiceWord(q, i, WORDS);
        expect(w && (direction === 'en-ko' ? choiceMeaning(w) : w.word)).toBe(text);
        expect(w?.deck).toBe(word.deck);
      });
    }
  });

  it('finds nothing for a made-up choice', () => {
    const q = buildQuestion(byWord('beyond'), WORDS, 'en-ko', false, seeded(1));
    expect(choiceWord({ ...q, choices: ['없는 뜻'] }, 0, WORDS)).toBeUndefined();
  });
});
