import { isMyDeck, type MyDeck } from './decks';
import { englishNear, englishStep, lettersApart, lettersIn, lettersUnshared } from './english';
import { sameWord } from './quiz';
import type { StudyState } from './review';
import { setMyWords, spelled, WORDS, type Word } from './words';

/** A word of a book the user made: what the page said, nothing more. */
export interface MyWord {
  id: string;
  word: string;
  meaning: string;
}

/** A word book made from photos of the user's own word book. Kept on this phone with everything else. */
export interface MyBook {
  id: MyDeck;
  name: string;
  words: MyWord[];
  /** Number of the next new word. Never goes back, so the record of a removed word can't pass to another. */
  next: number;
}

/** A word on the list that is looked over before it is saved. */
export interface DraftWord {
  /** Set for a word the book already has. */
  id?: string;
  word: string;
  meaning: string;
  /** The reading was doubtful: shown marked until the user touches it. */
  unsure?: boolean;
  /** Another reading of the meaning, offered while the word is being corrected. Not saved. */
  alt?: string;
}

export const BOOK_NAME = '내 단어장';
export const BOOK_NAME_MAX = 20;
export const BOOK_WORDS_MAX = 500;
/** Fewer can't make a question with four different choices of the book's own. */
export const BOOK_WORDS_MIN = 1;

const tidy = (s: string) => s.replace(/\s+/g, ' ').trim();
const key = (word: string) => tidy(word).toLowerCase();

/** The name as it is saved: trimmed, never empty, never longer than fits a line. */
export function bookName(raw: string | undefined): string {
  return tidy(raw ?? '').slice(0, BOOK_NAME_MAX).trim() || BOOK_NAME;
}

/** Words that can be saved: both sides filled in, each spelling once (the first stays). */
export function savable(draft: readonly DraftWord[]): DraftWord[] {
  const seen = new Set<string>();
  const out: DraftWord[] = [];
  for (const d of draft) {
    const word = tidy(d.word);
    const meaning = tidy(d.meaning);
    if (!word || !meaning || seen.has(key(word))) continue;
    seen.add(key(word));
    out.push({ ...d, word, meaning });
  }
  return out.slice(0, BOOK_WORDS_MAX);
}

/** Words of more pages added to the list: a spelling already there is left as it is. */
export function addDraft(draft: readonly DraftWord[], more: readonly DraftWord[]): DraftWord[] {
  const seen = new Set(draft.map((d) => key(d.word)));
  const out = [...draft];
  for (const d of more) {
    // A meaning whose word the reader missed stays, to be given its word.
    if (!tidy(d.word) && d.unsure && tidy(d.meaning)) out.push(d);
    if (!tidy(d.word) || seen.has(key(d.word))) continue;
    seen.add(key(d.word));
    out.push(d);
  }
  return out;
}

/** An id no book has had: one above the highest. */
export function nextBookId(books: readonly MyBook[]): MyDeck {
  const n = books.reduce((max, b) => Math.max(max, Number(b.id.slice(3)) || 0), 0);
  return `my-${n + 1}`;
}

/**
 * The book to save from the checked list: a new one, or `old` with its words changed. A word
 * keeps its id (and so its record) through any correction; a new word gets a new id.
 */
export function makeBook(id: MyDeck, name: string, draft: readonly DraftWord[], old?: MyBook): MyBook {
  const had = new Set(old?.words.map((w) => w.id));
  let next = old?.next ?? 1;
  const words = savable(draft).map((d): MyWord => ({ id: d.id && had.has(d.id) ? d.id : `${id}-${next++}`, word: d.word, meaning: d.meaning }));
  return { id, name: bookName(name), words, next };
}

/** Records without the words `gone` (removed words, or a removed book). */
export function dropRecords(study: StudyState, gone: (id: string) => boolean): StudyState {
  const keep = <T>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).filter(([id]) => !gone(id)));
  return { review: keep(study.review), check: keep(study.check), learned: keep(study.learned) };
}

/**
 * The words as the quiz takes them. A built-in book with the same word in the same sense lends
 * its part of speech and its example sentence; otherwise the card shows the word and the meaning only.
 */
export function wordsOfBook(book: MyBook): Word[] {
  return book.words.map((w): Word => {
    const base: Word = { id: w.id, word: w.word, meaning: w.meaning, example: '', level: 'core', tags: [], deck: book.id };
    const twin = spelled(w.word).find((x) => sameWord(x, base));
    return twin ? { ...base, pos: twin.pos, example: twin.example, ...(twin.exampleKo ? { exampleKo: twin.exampleKo } : {}) } : base;
  });
}

let names = new Map<string, string>();

/** Tell the rest of the app about the books: call whenever they change. */
export function registerBooks(books: readonly MyBook[]): void {
  names = new Map(books.map((b) => [b.id, b.name]));
  setMyWords(new Map(books.map((b) => [b.id, wordsOfBook(b)])));
}

/** The name of one of the user's books ('' when it is gone). */
export function myBookName(id: string): string {
  return names.get(id) ?? '';
}

/** Books as they come out of storage: anything that isn't a book is dropped, never a crash. */
export function cleanBooks(saved: unknown): MyBook[] {
  if (!Array.isArray(saved)) return [];
  const out: MyBook[] = [];
  const ids = new Set<string>();
  for (const raw of saved as Partial<MyBook>[]) {
    if (!raw || !isMyDeck(raw.id) || ids.has(raw.id) || !Array.isArray(raw.words)) continue;
    ids.add(raw.id);
    const seen = new Set<string>();
    const words = raw.words.filter((w): w is MyWord => {
      const ok = !!w && typeof w.id === 'string' && typeof w.word === 'string' && typeof w.meaning === 'string' && !seen.has(w.id);
      if (ok) seen.add(w.id);
      return ok;
    });
    const highest = words.reduce((max, w) => Math.max(max, Number(w.id.slice(raw.id!.length + 1)) || 0), 0);
    out.push({ id: raw.id, name: bookName(raw.name), words, next: Math.max(Number(raw.next) || 1, highest + 1) });
  }
  return out;
}

/**
 * The meaning a built-in book gives a word, for a page that prints only the words. School
 * vocabulary first: that is what a printed word list usually is.
 */
export function builtInMeaning(word: string): string | undefined {
  const found = spelled(word);
  return (found.find((w) => w.deck === 'suneung') ?? found[0])?.meaning.replaceAll('\u00A0', ' ');
}

/** Letters only: "packing slip" and "packingslip" are the same to a reader that loses a space. */
const lettersOf = (word: string) => word.toLowerCase().replace(/[^a-z]/g, '');

export { lettersApart };

let byLength: Map<number, { key: string; word: string; has: number }[]> | undefined;

/**
 * The words of the built-in books spelled almost like this one (two letters apart at most),
 * nearest first: what a misread word on a photographed page may have been.
 */
export function builtInNear(word: string): string[] {
  if (!byLength) {
    byLength = new Map();
    const seen = new Set<string>();
    for (const w of WORDS) {
      const key = lettersOf(w.word);
      if (key.length < 2 || seen.has(key)) continue;
      seen.add(key);
      const list = byLength.get(key.length) ?? [];
      list.push({ key, word: w.word, has: lettersIn(key) });
      byLength.set(key.length, list);
    }
  }
  const key = lettersOf(word);
  const has = lettersIn(key);
  const found: { word: string; d: number }[] = [];
  for (let n = key.length - 2; n <= key.length + 2; n++) {
    for (const o of byLength.get(n) ?? []) {
      if (lettersUnshared(has, o.has) > 4) continue;
      const d = lettersApart(key, o.key, 2);
      // The same letters with a space in another place is another spelling: "sensa tion".
      if (d <= 2 && o.word.toLowerCase() !== word.toLowerCase()) found.push({ word: o.word, d });
    }
  }
  return found.sort((a, b) => a.d - b.d).map((f) => f.word);
}

let bySense: Map<string, string[]> | undefined;

/**
 * The built-in words that have this sense ("채용하다" is "recruit", "hire", "employ"): what a
 * word the reader could not spell may be, told from its meaning. The sense bare: no spaces,
 * no brackets.
 */
export function builtInWithSense(sense: string): string[] {
  if (!bySense) {
    bySense = new Map();
    for (const w of WORDS) {
      if (/\s/.test(w.word.trim()) && w.word.trim().split(/\s+/).length > 3) continue;
      for (const part of w.meaning.replace(/\([^)]*\)|\[[^\]]*\]/g, '').split(/[,;·/]/)) {
        const key = part.replace(/[^가-힣A-Za-z]/g, '');
        if (!key) continue;
        const list = bySense.get(key) ?? [];
        if (!list.includes(w.word)) list.push(w.word);
        bySense.set(key, list);
      }
    }
  }
  return bySense.get(sense.replace(/[^가-힣A-Za-z]/g, '')) ?? [];
}

let bySize: Map<number, string[]> | null = null;

/** Every sense of the built-in books that has so many letters, as the books write it ("책임이 있는"). */
export function builtInSensesSized(size: number): readonly string[] {
  if (!bySize) {
    bySize = new Map();
    const seen = new Set<string>();
    for (const w of WORDS) {
      for (const part of w.meaning.replace(/\([^)]*\)|\[[^\]]*\]/g, '').split(/[,;·/]/)) {
        const key = part.replace(/[^가-힣]/g, '');
        if (!key || seen.has(key) || /[A-Za-z~]/.test(part)) continue;
        seen.add(key);
        const list = bySize.get(key.length) ?? [];
        list.push(part.trim());
        bySize.set(key.length, list);
      }
    }
  }
  return bySize.get(size) ?? [];
}

let pairs: Set<string> | null = null;
const pairsOf = (korean: string) => (korean.match(/[가-힣]+/g) ?? []).flatMap((run) => [...run].slice(0, -1).map((ch, i) => ch + run[i + 1]));

/**
 * Whether Korean reads like Korean: every two letters that stand together do so somewhere
 * in the meanings or the example sentences of the built-in books. "민천대상자" does not
 * ("민천"). About one real meaning in five fails too, so this is a reason to look, not a verdict.
 */
export function readsLikeKorean(korean: string): boolean {
  if (!pairs) {
    pairs = new Set();
    for (const w of WORDS) {
      for (const p of pairsOf(w.meaning)) pairs.add(p);
      if (w.exampleKo) for (const p of pairsOf(w.exampleKo)) pairs.add(p);
    }
  }
  return pairsOf(korean).every((p) => pairs!.has(p));
}

const plain = (w: string) => w.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
let accented: Map<string, Word[]> | null = null;

const letters = (text: string) => text.replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/[^가-힣A-Za-z]/g, '');

/**
 * What to offer while a word is being corrected, a tap each. For a meaning without a word,
 * the built-in words that mean all of it; for a word, the other reading of its meaning and
 * what the built-in books say it means. Nothing that is there already.
 */
export function offersFor(draft: DraftWord): { word?: string; meaning?: string }[] {
  const word = tidy(draft.word);
  const meaning = tidy(draft.meaning);
  if (!word) {
    const named = meaning
      .replace(/\([^)]*\)|\[[^\]]*\]/g, '')
      .split(/[,;·/]/)
      .map(letters)
      .filter(Boolean)
      .map((sense) => builtInWithSense(sense));
    const all = named.length > 0 ? named[0].filter((w) => named.every((list) => list.includes(w))) : [];
    return all.slice(0, 4).map((w) => ({ word: w }));
  }
  // "resume" is "résumé" in one of the books: what that means is on offer too.
  if (!accented) {
    accented = new Map();
    for (const w of WORDS) {
      const bare = plain(w.word);
      if (bare !== w.word.toLowerCase()) accented.set(bare, [...(accented.get(bare) ?? []), w]);
    }
  }
  const theirs = [...spelled(word), ...(accented.get(word.toLowerCase()) ?? [])].map((w) => w.meaning.replaceAll('\u00A0', ' '));
  const out: string[] = [];
  for (const m of [draft.alt ?? '', ...theirs]) if (tidy(m) && letters(m) !== letters(meaning) && !out.some((o) => letters(o) === letters(m))) out.push(tidy(m));
  return out.slice(0, 3).map((m) => ({ meaning: m }));
}

let korean: string | undefined;

/**
 * The Korean letter the books have between two runs of letters, when one stands out: "사"
 * between "신입" and "원" (신입 사원). For a letter a reader of photographed pages took for a
 * digit. Two letters on a side count where the books have them, one where they do not.
 */
export function koreanBetween(before: string, after: string): string | undefined {
  korean ??= WORDS.map((w) => `${w.meaning} ${w.exampleKo ?? ''}`)
    .join('\n')
    .replace(/[ \u00A0]/g, '');
  const text = korean;
  for (const [b, a] of [
    [2, 2],
    [2, 1],
    [1, 2],
    [1, 1],
  ]) {
    const left = before.slice(-b);
    const right = after.slice(0, a);
    if (left.length < b || right.length < a) continue;
    const seen = new Map<string, number>();
    for (let at = text.indexOf(left); at >= 0; at = text.indexOf(left, at + 1)) {
      const letter = text[at + b];
      if (letter && /[가-힣]/.test(letter) && text.startsWith(right, at + b + 1)) seen.set(letter, (seen.get(letter) ?? 0) + 1);
    }
    const ranked = [...seen].sort((x, y) => y[1] - x[1]);
    if (ranked.length === 0) continue;
    // With one letter on each side anything fits somewhere: it has to be clear.
    const clear = b + a > 2 ? ranked.length === 1 || ranked[0][1] >= ranked[1][1] * 2 : ranked[0][1] >= 3 && (ranked.length === 1 || ranked[0][1] >= ranked[1][1] * 3);
    return clear ? ranked[0][0] : undefined;
  }
  return undefined;
}

/** What the built-in books and the dictionary know, for reading photographed pages (see readPages). */
export const LEXICON = {
  meaningOf: builtInMeaning,
  near: builtInNear,
  withSense: builtInWithSense,
  written: (word: string) => spelled(word)[0]?.word,
  books: () => WORDS,
  sized: builtInSensesSized,
  plausible: readsLikeKorean,
  between: koreanBetween,
  step: englishStep,
  spelled: englishNear,
};
