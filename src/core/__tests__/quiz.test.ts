import { describe, expect, it } from 'vitest';

import { buildQuestion, buildSession, mixedDirections, pickDistractors } from '../quiz';
import { seeded } from '../random';
import { thinPos, validateWords, WORDS, type Word } from '../words';

const byWord = (w: string) => WORDS.find((x) => x.word === w)!;

describe('word list', () => {
  it('is valid', () => {
    expect(validateWords(WORDS)).toEqual([]);
  });

  it('has 30 sample words, 10 per level, 4+ per part of speech', () => {
    expect(WORDS).toHaveLength(30);
    for (const level of ['basic', 'core', 'advanced']) expect(WORDS.filter((w) => w.level === level)).toHaveLength(10);
    expect(thinPos(WORDS)).toEqual([]);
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
      for (const text of d) expect(WORDS.find((w) => w.word === text)!.pos).toBe(word.pos);
    }
  });

  it('fill up from other parts of speech when there are too few', () => {
    const tiny: Word[] = [byWord('schedule'), byWord('department'), byWord('deliver'), byWord('attend'), byWord('available')];
    const d = pickDistractors(tiny[0], tiny, 'en-ko', seeded(3));
    expect(d).toHaveLength(3);
    expect(d).toContain(byWord('department').meaning);
  });
});

describe('questions', () => {
  it('en-ko shows the word and asks for its meaning', () => {
    const w = byWord('agenda');
    const q = buildQuestion(w, WORDS, 'en-ko', false, seeded(7));
    expect(q.prompt).toBe('agenda');
    expect(q.choices).toHaveLength(4);
    expect(q.choices[q.answerIndex]).toBe(w.meaning);
  });

  it('ko-en shows the meaning and asks for the word', () => {
    const w = byWord('agenda');
    const q = buildQuestion(w, WORDS, 'ko-en', true, seeded(7));
    expect(q.prompt).toBe(w.meaning);
    expect(q.choices[q.answerIndex]).toBe('agenda');
    expect(q.review).toBe(true);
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
