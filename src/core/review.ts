import { addDays, startOfDay } from './dates';
import { shuffle, type Rng } from './random';
import type { Level, Word } from './words';
import { LEVELS } from './words';

/**
 * Missed-word review.
 *
 *   missed            -> step 0, comes back in the next session
 *   right once more   -> step 1, comes back 3 days later
 *   right twice more  -> step 2, comes back 7 days later
 *   right a third time -> done reviewing (counts as learned)
 *
 * Missing it again at any step starts over at step 0.
 */
export const REVIEW_DAYS = [0, 3, 7] as const;

export interface ReviewItem {
  step: 0 | 1 | 2;
  /** Due from this time on (ms). Step 0 is due right away, i.e. in the next session. */
  due: number;
  /** How many times this word was missed in total. */
  misses: number;
}

export interface StudyState {
  /** Words being reviewed, by word id. */
  review: Record<string, ReviewItem>;
  /** Words answered right (first time, or after review), by word id -> when. */
  learned: Record<string, number>;
}

export function emptyStudy(): StudyState {
  return { review: {}, learned: {} };
}

export function recordAnswer(state: StudyState, wordId: string, correct: boolean, now: number): StudyState {
  const item = state.review[wordId];
  const review = { ...state.review };
  const learned = { ...state.learned };
  if (!correct) {
    review[wordId] = { step: 0, due: now, misses: (item?.misses ?? 0) + 1 };
    delete learned[wordId];
    return { review, learned };
  }
  if (!item) {
    // New (or already learned) word, answered right: nothing to review.
    learned[wordId] ??= now;
    return { review, learned };
  }
  if (item.step >= 2) {
    delete review[wordId];
    learned[wordId] = now;
    return { review, learned };
  }
  const step = (item.step + 1) as 1 | 2;
  review[wordId] = { ...item, step, due: addDays(startOfDay(now), REVIEW_DAYS[step]) };
  return { review, learned };
}

export interface Pick {
  wordId: string;
  review: boolean;
}

/** Levels to fall back to when `level` runs out of new words: nearest first. */
function levelOrder(level: Level): Level[] {
  const i = LEVELS.indexOf(level);
  return [...LEVELS].sort((a, b) => Math.abs(LEVELS.indexOf(a) - i) - Math.abs(LEVELS.indexOf(b) - i));
}

/**
 * Words for the next session:
 *  1. review words that are due (oldest first),
 *  2. new words of the chosen level, then of the nearest other levels,
 *  3. if the list is used up: learned words, then review words that aren't due yet.
 */
export function pickSession(
  state: StudyState,
  words: readonly Word[],
  level: Level,
  count: number,
  now: number,
  rng: Rng,
  /** Words to leave out (e.g. the batch just shown in the feed). */
  exclude: ReadonlySet<string> = new Set(),
): Pick[] {
  const known = new Set(words.map((w) => w.id));
  const out: Pick[] = [];
  const taken = new Set<string>(exclude);
  const add = (id: string, review: boolean) => {
    if (out.length >= count || taken.has(id) || !known.has(id)) return;
    taken.add(id);
    out.push({ wordId: id, review });
  };

  const reviewIds = Object.entries(state.review)
    .filter(([id]) => known.has(id))
    .sort(([, a], [, b]) => a.due - b.due || b.misses - a.misses);
  for (const [id, item] of reviewIds) if (item.step === 0 || item.due <= now) add(id, true);

  const fresh = words.filter((w) => !state.review[w.id] && state.learned[w.id] === undefined);
  for (const lv of levelOrder(level)) {
    for (const w of shuffle(
      fresh.filter((x) => x.level === lv),
      rng,
    ))
      add(w.id, false);
  }

  for (const id of shuffle(Object.keys(state.learned), rng)) add(id, false);
  for (const [id] of reviewIds) add(id, true);
  return out;
}

/** Review words due now (shown on the home screen). Missed words (step 0) are always due. */
export function dueCount(state: StudyState, now: number): number {
  return Object.values(state.review).filter((r) => r.step === 0 || r.due <= now).length;
}

/** Most words one review round asks. */
export const REVIEW_ROUND_MAX = 10;

/** Review words due now, most urgent first (oldest due, then most missed). */
/**
 * Every review word in the order the review tab lists them: words due now first, the
 * shakiest first (most misses, then fewest right answers in a row, then waiting longest),
 * then the rest by when they come back.
 */
export function reviewOrder(state: StudyState, now: number): { id: string; due: boolean }[] {
  const isDue = (r: ReviewItem) => r.step === 0 || r.due <= now;
  return Object.entries(state.review)
    .map(([id, r]) => ({ id, r, due: isDue(r) }))
    .sort((a, b) => {
      if (a.due !== b.due) return a.due ? -1 : 1;
      if (a.due) return b.r.misses - a.r.misses || a.r.step - b.r.step || a.r.due - b.r.due;
      return a.r.due - b.r.due || b.r.misses - a.r.misses;
    })
    .map(({ id, due }) => ({ id, due }));
}

/** Words due now, in the same order the review tab shows them. */
export function dueIds(state: StudyState, now: number, max = Infinity): string[] {
  return reviewOrder(state, now)
    .filter((x) => x.due)
    .slice(0, max)
    .map((x) => x.id);
}

/** How many more right answers until the word leaves review (3, 2 or 1). */
export function rightsToGo(item: ReviewItem): number {
  return 3 - item.step;
}

export type ReviewOutcome = 'again' | 'in3' | 'in7' | 'done';

/** What happens to a review word after this answer (before it is recorded). */
export function reviewOutcome(item: ReviewItem | undefined, correct: boolean): ReviewOutcome {
  if (!correct) return 'again';
  const step = item?.step ?? 0;
  return step === 0 ? 'in3' : step === 1 ? 'in7' : 'done';
}

export const OUTCOME_LABEL: Record<ReviewOutcome, string> = {
  again: '다음 복습에 또 나와요',
  in3: '3일 뒤에 한 번 더',
  in7: '7일 뒤에 한 번 더',
  done: '외웠어요!',
};
