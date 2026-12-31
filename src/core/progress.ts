import { reviewOrder, type StudyState } from './review';
import type { Level, Word } from './words';

/** Learned-word counts worth a celebration card; after the last one, every 500. */
export const MILESTONES = [10, 30, 50, 100, 200, 300, 500, 700, 1000];
const MILESTONE_STEP = 500;

export function isMilestone(n: number): boolean {
  const last = MILESTONES[MILESTONES.length - 1];
  return MILESTONES.includes(n) || (n > last && n % MILESTONE_STEP === 0);
}

/** The next count to aim for after `n` learned words. */
export function nextMilestone(n: number): number {
  const next = MILESTONES.find((m) => m > n);
  if (next !== undefined) return next;
  return (Math.floor(n / MILESTONE_STEP) + 1) * MILESTONE_STEP;
}

export interface Progress {
  /** Learned words of this word book. */
  learned: number;
  /** Answered right once, waiting to be asked again. */
  checking: number;
  /** Words of the chosen level (specialist terms not counted). */
  levelTotal: number;
  /** Of those, answered right at least once (moves from the first day on), and learned for good. */
  levelRight: number;
  levelLearned: number;
  /** Specialist terms of the book (they come after everything else). */
  deep: number;
}

/** How far the user is in one word book (`words`: that book's words). */
export function progressOf(state: StudyState, words: readonly Word[], level: Level): Progress {
  const p: Progress = { learned: 0, checking: 0, levelTotal: 0, levelRight: 0, levelLearned: 0, deep: 0 };
  for (const w of words) {
    const learned = state.learned[w.id] !== undefined;
    if (learned) p.learned++;
    if (state.check[w.id] !== undefined) p.checking++;
    if (w.deep) p.deep++;
    else if (w.level === level) {
      p.levelTotal++;
      if (learned) p.levelLearned++;
      if (learned || state.check[w.id] !== undefined || (state.review[w.id]?.step ?? 0) > 0) p.levelRight++;
    }
  }
  return p;
}

export interface MyWord {
  word: Word;
  /** Right answers in a row, for a missed word. */
  step?: number;
}

export interface MyWords {
  /** Learned words, newest first. */
  learned: MyWord[];
  /** Answered right once, the ones asked again soonest first. */
  once: MyWord[];
  /** Missed words, in the order of the review tab. */
  missed: MyWord[];
}

/** Every word of one book (`words`) answered so far, by how well it is known. */
export function myWords(state: StudyState, words: readonly Word[], now = Date.now()): MyWords {
  const byId = new Map(words.map((w) => [w.id, w]));
  const pick = (ids: string[]): MyWord[] => ids.flatMap((id) => (byId.has(id) ? { word: byId.get(id)!, step: state.review[id]?.step } : []));
  const ids = (at: Record<string, number>, sign: 1 | -1) => Object.keys(at).sort((a, b) => sign * (at[a] - at[b]));
  return { learned: pick(ids(state.learned, -1)), once: pick(ids(state.check, 1)), missed: pick(reviewOrder(state, now).map((x) => x.id)) };
}

/** For every book with an answered word: how many are learned, and how many were right at least once. */
export function countsByBook(state: StudyState, deckOf: (id: string) => string | undefined): Record<string, { learned: number; right: number }> {
  const out: Record<string, { learned: number; right: number }> = {};
  const add = (ids: object, learned: number, right: (id: string) => boolean) => {
    for (const id in ids) {
      const deck = deckOf(id);
      if (!deck) continue;
      const c = (out[deck] ??= { learned: 0, right: 0 });
      c.learned += learned;
      if (right(id)) c.right++;
    }
  };
  add(state.learned, 1, () => true);
  add(state.check, 0, () => true);
  add(state.review, 0, (id) => state.review[id].step > 0);
  return out;
}

/** Learned words of one book, counted from the study state (cheap enough to run per answer). */
export function learnedIn(state: StudyState, deckOf: (id: string) => string | undefined, deck: string): number {
  let n = 0;
  for (const id in state.learned) if (deckOf(id) === deck) n++;
  return n;
}
