import { sameWord } from './quiz';
import type { StudyState } from './review';
import { wordById, WORDS, type Word } from './words';

let bySpelling: Map<string, Word[]> | undefined;

/**
 * Words of book `deck` already learned in another book: 수능 and 토익 share more than half of
 * 토익's words. Only the same spelling with a meaning in common counts, and the book's own
 * records stay as they are.
 */
export function knownElsewhere(state: StudyState, deck: string): Set<string> {
  if (!bySpelling) {
    bySpelling = new Map();
    for (const w of WORDS) {
      const key = w.word.toLowerCase();
      bySpelling.set(key, [...(bySpelling.get(key) ?? []), w]);
    }
  }
  const out = new Set<string>();
  for (const id in state.learned) {
    const w = wordById(id);
    if (!w || w.deck === deck) continue;
    for (const x of bySpelling.get(w.word.toLowerCase()) ?? []) if (x.deck === deck && sameWord(w, x)) out.add(x.id);
  }
  return out;
}
