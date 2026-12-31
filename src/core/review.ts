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
 *
 * A new word answered right could be a lucky guess (1 in 4), so it is asked once more
 * CHECK_DAYS later ("check"). Right again -> learned; wrong -> review from step 0.
 */
export const REVIEW_DAYS = [0, 3, 7] as const;
export const CHECK_DAYS = 3;
/** New words a session keeps room for when checks are due (checks never fill a whole session). */
const NEW_PER_SESSION = 2;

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
  /** New words answered right once, waiting to be asked again: word id -> due (ms). */
  check: Record<string, number>;
  /** Words learned (right again after the check, or out of review), by word id -> when. */
  learned: Record<string, number>;
}

export function emptyStudy(): StudyState {
  return { review: {}, check: {}, learned: {} };
}

export function recordAnswer(state: StudyState, wordId: string, correct: boolean, now: number): StudyState {
  const item = state.review[wordId];
  const review = { ...state.review };
  const check = { ...state.check };
  const learned = { ...state.learned };
  if (!correct) {
    review[wordId] = { step: 0, due: now, misses: (item?.misses ?? 0) + 1 };
    delete check[wordId];
    delete learned[wordId];
    return { review, check, learned };
  }
  if (!item) {
    if (check[wordId] !== undefined) {
      // Right twice: not a guess.
      delete check[wordId];
      learned[wordId] = now;
    } else if (learned[wordId] === undefined) {
      check[wordId] = addDays(startOfDay(now), CHECK_DAYS);
    }
    return { review, check, learned };
  }
  if (item.step >= 2) {
    delete review[wordId];
    learned[wordId] = now;
    return { review, check, learned };
  }
  const step = (item.step + 1) as 1 | 2;
  review[wordId] = { ...item, step, due: addDays(startOfDay(now), REVIEW_DAYS[step]) };
  return { review, check, learned };
}

export interface Pick {
  wordId: string;
  review: boolean;
  /** Asked again to check a word answered right once (see CHECK_DAYS). */
  check?: boolean;
}

/** Levels to fall back to when `level` runs out of new words: nearest first. */
function levelOrder(level: Level): Level[] {
  const i = LEVELS.indexOf(level);
  return [...LEVELS].sort((a, b) => Math.abs(LEVELS.indexOf(a) - i) - Math.abs(LEVELS.indexOf(b) - i));
}

/**
 * Words for the next session:
 *  1. review words that are due (oldest first),
 *  2. checks that are due, leaving room for NEW_PER_SESSION new words,
 *  3. new words of the chosen level, then of the nearest other levels, in the word book's
 *     order (common words first, see scripts/wordbook.py); specialist terms (`deep`) last,
 *  4. the rest of the due checks,
 *  5. if the list is used up: learned words, then checks and review words that aren't due yet.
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
  const add = (id: string, review: boolean, check = false, max = count) => {
    if (out.length >= max || taken.has(id) || !known.has(id)) return;
    taken.add(id);
    out.push(check ? { wordId: id, review, check } : { wordId: id, review });
  };

  const reviewIds = Object.entries(state.review)
    .filter(([id]) => known.has(id))
    .sort(([, a], [, b]) => a.due - b.due || b.misses - a.misses);
  for (const [id, item] of reviewIds) if (item.step === 0 || item.due <= now) add(id, true);

  const checkIds = Object.entries(state.check)
    .filter(([id]) => known.has(id))
    .sort(([, a], [, b]) => a - b);
  const dueChecks = checkIds.filter(([, due]) => due <= now);
  for (const [id] of dueChecks) add(id, false, true, count - NEW_PER_SESSION);

  const fresh = words.filter((w) => !state.review[w.id] && state.check[w.id] === undefined && state.learned[w.id] === undefined);
  for (const deep of [false, true]) {
    for (const lv of levelOrder(level)) {
      for (const w of fresh) if (!!w.deep === deep && w.level === lv) add(w.id, false);
    }
  }

  for (const [id] of dueChecks) add(id, false, true);
  for (const id of shuffle(Object.keys(state.learned), rng)) add(id, false);
  for (const [id] of checkIds) add(id, false, true);
  for (const [id] of reviewIds) add(id, true);
  return out;
}

/** Review words due now (shown on the home screen). Missed words (step 0) are always due. */
export function dueCount(state: StudyState, now: number): number {
  return Object.values(state.review).filter((r) => r.step === 0 || r.due <= now).length;
}

/** Most words one review round asks. */
export const REVIEW_ROUND_MAX = 10;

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

/**
 * Words for the next review round, most urgent first: those due now that this visit hasn't asked
 * yet. Once every one was asked, the ones still due are those missed: `retry` asks them again.
 */
export function roundIds(
  state: StudyState,
  asked: ReadonlySet<string>,
  now: number,
  /** Leaves out words no word book has any more. */
  known: (id: string) => boolean = () => true,
): { ids: string[]; retry: boolean } {
  const due = dueIds(state, now).filter(known);
  const fresh = due.filter((id) => !asked.has(id));
  const retry = fresh.length === 0 && due.length > 0;
  return { ids: (retry ? due : fresh).slice(0, REVIEW_ROUND_MAX), retry };
}

/**
 * Words answered right on the day of `at`, read back from when they come up next (a right answer
 * always sets that from the start of the day). Words learned before and asked again aren't in it.
 */
export function rightOn(state: StudyState, at: number): string[] {
  const day = startOfDay(at);
  const nextDay = addDays(day, 1);
  const has = (map: Record<string, number>, hit: (t: number) => boolean) => Object.keys(map).filter((id) => hit(map[id]));
  return [
    ...has(state.learned, (t) => t >= day && t < nextDay),
    ...Object.keys(state.review).filter((id) => {
      const { step, due } = state.review[id];
      return step > 0 && due === addDays(day, REVIEW_DAYS[step]);
    }),
    ...has(state.check, (t) => t === addDays(day, CHECK_DAYS)),
  ];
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
  again: '또 나와요',
  in3: '3일 뒤',
  in7: '7일 뒤',
  done: '외웠어요',
};
