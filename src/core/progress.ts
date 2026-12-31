import type { StudyState } from './review';
import { LEVELS, type Level, type Word } from './words';

/** Learned-word counts worth a celebration card; after the last one, every 500. */
export const MILESTONES = [10, 30, 50, 100, 200, 300, 500, 700, 1000];
const MILESTONE_STEP = 500;

export function isMilestone(n: number): boolean {
  const last = MILESTONES[MILESTONES.length - 1];
  return MILESTONES.includes(n) || (n > last && n % MILESTONE_STEP === 0);
}

/** The highest milestone passed on the way from `before` to `after` learned words, if any. */
export function milestonePassed(before: number, after: number): number | null {
  for (let n = after; n > before; n--) if (isMilestone(n)) return n;
  return null;
}

/** The next count to aim for after `n` learned words. */
export function nextMilestone(n: number): number {
  const next = MILESTONES.find((m) => m > n);
  if (next !== undefined) return next;
  return (Math.floor(n / MILESTONE_STEP) + 1) * MILESTONE_STEP;
}

/** Enough words of a level answered to tell whether it fits, and too many to still ask. */
const HINT_FROM = 30;
const HINT_TO = 80;

export interface LevelHint {
  to: Level;
  /** Words of the level answered so far, and those known (not missed). */
  size: number;
  known: number;
}

/** Another level to offer: almost nothing was missed in the first words of this one, or half of them were. */
export function levelHint(state: StudyState, words: readonly Word[], level: Level): LevelHint | null {
  let known = 0;
  let missed = 0;
  for (const w of words) {
    if (w.level !== level || w.deep) continue;
    if (state.review[w.id]) missed++;
    else if (state.learned[w.id] !== undefined || state.check[w.id] !== undefined) known++;
  }
  const size = known + missed;
  if (size < HINT_FROM || size > HINT_TO) return null;
  const step = missed <= size * 0.05 ? 1 : missed >= size * 0.5 ? -1 : 0;
  const to = LEVELS[LEVELS.indexOf(level) + step];
  return step !== 0 && to ? { to, size, known } : null;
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

/** Learned words of one book (`words`), newest first. */
export function learnedWords(state: StudyState, words: readonly Word[]): Word[] {
  return words.filter((w) => state.learned[w.id] !== undefined).sort((a, b) => state.learned[b.id] - state.learned[a.id]);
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
