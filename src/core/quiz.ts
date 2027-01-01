import { choiceMeaning, hideAnswer } from './meaning';
import { shuffle, type Rng } from './random';
import { isMyDeck } from './decks';
import { WORDS, wordsOf, type Word } from './words';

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
  /** True when a word answered right once is asked again, to be sure it wasn't a guess. */
  check?: boolean;
  /** True when a word learned a month ago or more is asked again. */
  recall?: boolean;
}

export const CHOICES = 4;

/** "take turns", "you look great": more than one word. */
export function isPhrase(w: Pick<Word, 'word'>): boolean {
  return w.word.trim().includes(' ');
}

function answerText(w: Word, direction: Direction): string {
  return direction === 'en-ko' ? choiceMeaning(w) : w.word;
}

/** The separate senses of a meaning: "연기하다, 미루다" -> {연기하다, 미루다}. Notes in () are ignored. */
export function senses(meaning: string): Set<string> {
  return new Set(
    meaning
      .replace(/\([^)]*\)/g, '')
      .split(/[,;/·]/)
      .map((x) => x.trim())
      .filter(Boolean),
  );
}

/** "교통 카드" and "교통카드", "~ 없이 지내다" and "없이 지내다" are the same answer. */
const sameSense = (s: string) => s.replace(/[\s~]/g, '');

/** The same spelling with a sense in common: knowing one is knowing the other. */
export function sameWord(a: Word, b: Word): boolean {
  if (a.word.toLowerCase() !== b.word.toLowerCase()) return false;
  const sa = new Set([...senses(a.meaning)].map(sameSense));
  return [...senses(b.meaning)].some((x) => sa.has(sameSense(x)));
}

/** Every sense a spelling has in any word book: "decline" is 거절하다 in 토익 and 감소하다 in 수능. */
let sensesByText: Map<string, Set<string>> | undefined;
const sensesCache = new WeakMap<Word, Set<string>>();
function allSenses(w: Word): Set<string> {
  const cached = sensesCache.get(w);
  if (cached) return cached;
  if (!sensesByText) {
    sensesByText = new Map();
    for (const x of WORDS) {
      const key = x.word.toLowerCase();
      const set = sensesByText.get(key) ?? new Set<string>();
      for (const s of senses(x.meaning)) set.add(sameSense(s));
      sensesByText.set(key, set);
    }
  }
  const out = new Set([...[...senses(w.meaning)].map(sameSense), ...(sensesByText.get(w.word.toLowerCase()) ?? [])]);
  sensesCache.set(w, out);
  return out;
}

/**
 * True when two words share a sense, so one could pass for the other's answer. Senses from
 * other word books count too: 수능 "sustain" (지속시키다) is still 유지하다 to someone who
 * learned it in 토익, so it can't be a wrong choice for "maintain".
 */
export function overlaps(a: Word, b: Word): boolean {
  if (a.word.toLowerCase() === b.word.toLowerCase()) return true;
  const sa = allSenses(a);
  for (const x of allSenses(b)) if (sa.has(x)) return true;
  return false;
}

let spare: Word[] | undefined;
/** Everyday school words: wrong choices for a book of the user's own that is too small to give three. */
function spareWords(): Word[] {
  return (spare ??= wordsOf('suneung').filter((w) => !w.deep && w.level !== 'advanced'));
}

/**
 * Three wrong choices: random words of the same part of speech, phrases for a phrase and single
 * words for a single word. If there aren't enough of those, other words fill the rest. Never
 * two choices with the same text, and never a word that shares a sense with the answer
 * (postpone / delay both "미루다"), which would make two choices right.
 * `more` fills what `all` can't give.
 */
export function pickDistractors(word: Word, all: readonly Word[], direction: Direction, rng: Rng, more: readonly Word[] = []): string[] {
  const answer = answerText(word, direction);
  const used = new Set([answer]);
  const picked: Word[] = [];
  const out: string[] = [];
  const take = (from: readonly Word[], fits: (w: Word) => boolean) => {
    // Enough already: don't sort through thousands of words for nothing.
    if (out.length >= CHOICES - 1) return;
    for (const w of shuffle(from.filter(fits), rng)) {
      if (out.length >= CHOICES - 1) return;
      const text = answerText(w, direction);
      if (w.id === word.id || used.has(text) || overlaps(w, word) || picked.some((p) => overlaps(p, w))) continue;
      picked.push(w);
      used.add(text);
      out.push(text);
    }
  };
  // A phrase among single words (or the other way round) gives the answer away, so look at
  // choices of the same shape first.
  const phrase = isPhrase(word);
  for (const from of [all, more]) {
    take(from, (w) => w.pos === word.pos && isPhrase(w) === phrase);
    take(from, (w) => w.pos === word.pos && isPhrase(w) !== phrase);
    take(from, (w) => w.pos !== word.pos);
  }
  return out;
}

export function buildQuestion(word: Word, all: readonly Word[], direction: Direction, review: boolean, rng: Rng, more: readonly Word[] = []): Question {
  const answer = answerText(word, direction);
  const choices = shuffle([answer, ...pickDistractors(word, all, direction, rng, more)], rng);
  return {
    wordId: word.id,
    direction,
    prompt: direction === 'en-ko' ? word.word : hideAnswer(word),
    choices,
    answerIndex: choices.indexOf(answer),
    review,
  };
}

/** The word behind a wrong choice, to show what the picked word or meaning really was. */
export function choiceWord(q: Question, choice: number, all: readonly Word[]): Word | undefined {
  const asked = all.find((w) => w.id === q.wordId);
  if (!asked) return undefined;
  const fits = all.filter((w) => (w.deck ?? '') === (asked.deck ?? '') && answerText(w, q.direction) === q.choices[choice]);
  return fits.find((w) => w.pos === asked.pos && isPhrase(w) === isPhrase(asked)) ?? fits[0];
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
  picks: readonly { wordId: string; review: boolean; check?: boolean; recall?: boolean }[],
  all: readonly Word[],
  rng: Rng,
): Question[] {
  const byId = new Map(all.map((w) => [w.id, w]));
  const words = picks.flatMap((p) => {
    const w = byId.get(p.wordId);
    return w ? [{ w, review: p.review, extra: { ...(p.check && { check: true }), ...(p.recall && { recall: true }) } }] : [];
  });
  const order = shuffle(words, rng);
  const directions = mixedDirections(order.length, rng);
  // Wrong choices come from the same word book (a travel word gets travel distractors). A book
  // of the user's own can be three words long: then school words fill in.
  const pools = new Map<string, Word[]>();
  const poolOf = (w: Word) => {
    const key = w.deck ?? '';
    if (!pools.has(key))
      pools.set(
        key,
        all.filter((x) => (x.deck ?? '') === key),
      );
    return pools.get(key)!;
  };
  return order.map(({ w, review, extra }, i) => ({
    ...buildQuestion(w, poolOf(w), directions[i], review, rng, isMyDeck(w.deck) ? spareWords() : []),
    ...extra,
  }));
}
