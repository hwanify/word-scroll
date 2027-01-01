import { sameWord } from './quiz';
import type { StudyState } from './review';
import { spelled, wordById } from './words';

/**
 * Words of book `deck` already learned in another book: 수능 and 토익 share more than half of
 * 토익's words. Only the same spelling with a meaning in common counts, and the book's own
 * records stay as they are.
 */
export function knownElsewhere(state: StudyState, deck: string): Set<string> {
  const out = new Set<string>();
  for (const id in state.learned) {
    const w = wordById(id);
    if (!w || w.deck === deck) continue;
    for (const x of spelled(w.word)) if (x.deck === deck && sameWord(w, x)) out.add(x.id);
  }
  return out;
}
