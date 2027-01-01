import { emptyTime, type TimeState } from '../core/charge';
import { isDeckId } from '../core/decks';
import { cleanBooks } from '../core/myBooks';
import { emptyStudy, type StudyState } from '../core/review';

/** Saved-data version. Bump it and add a step below whenever the saved shape changes. */
export const STORE_VERSION = 6;

type Saved = Record<string, unknown>;

/**
 * Bring data saved by an older app version up to date, keeping all of the user's records.
 *  1 -> 2: "문제 수" setting removed (always 5 now); make sure study/time records are complete.
 *  2 -> 3: word books. Everyone so far studied TOEIC; the target score is no longer kept.
 *  3 -> 4: words answered right once wait for a check (study.check). Words already learned stay learned.
 *  4 -> 5: the most that is stored changes at once. A higher one that was waiting for tomorrow holds now.
 *  5 -> 6: word books made from photos (myBooks), and the built-in book to go back to (baseDeck).
 */
export function migrateSaved(saved: unknown, fromVersion: number): Saved {
  const s: Saved = saved && typeof saved === 'object' ? { ...(saved as Saved) } : {};
  if (fromVersion < 2) {
    delete s.questionsPerSession;
  }
  if (fromVersion < 3) {
    delete s.targetScore;
  }
  if (fromVersion < 5) {
    const max = s.maxTime as { min?: number; next?: { min?: number } } | undefined;
    if (max && typeof max.next?.min === 'number') s.maxTime = { min: max.next.min };
    else if (max && typeof max.min === 'number') s.maxTime = { min: max.min };
  }
  const books = cleanBooks(s.myBooks);
  s.myBooks = books;
  if (!isDeckId(s.baseDeck)) s.baseDeck = isDeckId(s.deck) ? s.deck : 'toeic';
  if (!isDeckId(s.deck) && !books.some((b) => b.id === s.deck)) s.deck = s.baseDeck;
  // Whatever the version: never let a half-written record crash the app.
  const study = (s.study ?? {}) as Partial<StudyState>;
  s.study = { ...emptyStudy(), ...study, review: study.review ?? {}, check: study.check ?? {}, learned: study.learned ?? {} };
  if (!Array.isArray(s.levelAsked)) s.levelAsked = [];
  const time = (s.time ?? {}) as Partial<TimeState>;
  const base = emptyTime();
  s.time = {
    ...base,
    ...time,
    remainingSec: Number.isFinite(time.remainingSec) ? Math.max(0, time.remainingSec as number) : 0,
    days: time.days ?? {},
    usedByDay: time.usedByDay ?? {},
    emergency: time.emergency ?? base.emergency,
  };
  return s;
}
