import type { Word } from './words';

const HANGUL = /[가-힣]/;
const LATIN = /[A-Za-z]/;

/**
 * A meaning and the note after it: "허슬 문화(쉬지 않고 일하는 걸 미덕으로 여기는 분위기)", "상관없이
 * (regardless of)". Short additions are part of the meaning: "통근(길)", "염소 (화학 원소)".
 */
export function splitNote(meaning: string): { text: string; note?: string } {
  const m = meaning.endsWith(')') ? /^(.*\S)\s*\(([^()]*)\)$/.exec(meaning) : null;
  if (!m) return { text: meaning };
  const english = LATIN.test(m[2]) && !HANGUL.test(m[2]);
  return english || meaning.length > 16 ? { text: m[1], note: m[2] } : { text: meaning };
}

/** The English words in a text. Single letters keep their case: the B of "plan B" is not "b". */
const englishIn = (s: string) => (s.match(/[A-Za-z]+/g) ?? []).map((x) => (x.length > 1 ? x.toLowerCase() : x));

/**
 * The meaning as a question or a choice, without the parts that say the English word: notes like
 * "(regardless of)" or "(UX)", and one of several senses ("DNA, 유전자 물질" -> "유전자 물질").
 * Kept when nothing else is left ("QR 코드").
 */
export function hideAnswer(w: Pick<Word, 'word' | 'meaning'>): string {
  if (!LATIN.test(w.meaning)) return w.meaning;
  const own = new Set(englishIn(w.word));
  const tells = (s: string) => englishIn(s).some((x) => own.has(x));
  const bare = w.meaning
    .replace(/\s*\(([^()]*)\)/g, (all: string, note: string, at: number) =>
      tells(note) || (at > 0 && LATIN.test(note) && !HANGUL.test(note)) ? '' : all,
    )
    .trim();
  // Commas inside a note don't separate senses.
  const parts = bare.split(/[,;]\s*(?![^()]*\))/);
  const kept = parts.filter((p) => !tells(p));
  return kept.length > 0 && kept.length < parts.length ? kept.join(', ') : bare;
}

/** The meaning on a choice: no note either. The one long choice would be the answer. */
export function choiceMeaning(w: Pick<Word, 'word' | 'meaning'>): string {
  return splitNote(hideAnswer(w)).text;
}
