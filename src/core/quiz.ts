import { shuffle, type Rng } from './random';
import type { Word } from './words';

/** en-ko: show the English word, pick the meaning. ko-en: show the meaning, pick the word. */
export type Direction = 'en-ko' | 'ko-en';

export interface Question {
  wordId: string;
  direction: Direction;
  prompt: string;
  choices: string[];
  answerIndex: number;
  /** True when the word came back for review (it was missed before). */
  review: boolean;
}

export const CHOICES = 4;

function answerText(w: Word, direction: Direction): string {
  return direction === 'en-ko' ? w.meaning : w.word;
}

/**
 * Three wrong choices: random words of the same part of speech. If there aren't enough of
 * those, other words fill the rest. Never two choices with the same text.
 */
export function pickDistractors(word: Word, all: readonly Word[], direction: Direction, rng: Rng): string[] {
  const answer = answerText(word, direction);
  const used = new Set([answer]);
  const out: string[] = [];
  const take = (pool: readonly Word[]) => {
    for (const w of shuffle(pool, rng)) {
      if (out.length >= CHOICES - 1) return;
      const text = answerText(w, direction);
      if (w.id === word.id || used.has(text)) continue;
      used.add(text);
      out.push(text);
    }
  };
  take(all.filter((w) => w.pos === word.pos));
  take(all.filter((w) => w.pos !== word.pos));
  return out;
}

export function buildQuestion(word: Word, all: readonly Word[], direction: Direction, review: boolean, rng: Rng): Question {
  const answer = answerText(word, direction);
  const choices = shuffle([answer, ...pickDistractors(word, all, direction, rng)], rng);
  return {
    wordId: word.id,
    direction,
    prompt: direction === 'en-ko' ? word.word : word.meaning,
    choices,
    answerIndex: choices.indexOf(answer),
    review,
  };
}

/**
 * Directions for a session: half each way (the odd one decided at random), in random order,
 * so a session always mixes both kinds when it has two or more questions.
 */
export function mixedDirections(n: number, rng: Rng): Direction[] {
  const firstEnKo = rng() < 0.5;
  const list = Array.from({ length: n }, (_, i): Direction => ((i % 2 === 0) === firstEnKo ? 'en-ko' : 'ko-en'));
  return shuffle(list, rng);
}

/** Questions for the picked words, in random order, directions mixed. */
export function buildSession(
  picks: readonly { wordId: string; review: boolean }[],
  all: readonly Word[],
  rng: Rng,
): Question[] {
  const byId = new Map(all.map((w) => [w.id, w]));
  const words = picks.flatMap((p) => {
    const w = byId.get(p.wordId);
    return w ? [{ w, review: p.review }] : [];
  });
  const order = shuffle(words, rng);
  const directions = mixedDirections(order.length, rng);
  return order.map(({ w, review }, i) => buildQuestion(w, all, directions[i], review, rng));
}
