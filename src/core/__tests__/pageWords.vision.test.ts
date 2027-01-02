import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

import { englishNear, englishStep } from '../english';
import { builtInMeaning, LEXICON } from '../myBooks';
import { readPages, type Page } from '../pageWords';

/**
 * Word-book pages as Apple's text reader really read them (the setting of the app: Korean
 * first, language correction on), each in four shots: the clean page, a photo, a tilted
 * photo, and a dim, blurred one. Made by scripts/vision-bench on a Mac.
 *
 * Thirteen layouts are print. Seven are notebook pages written by hand (handwriting fonts
 * on squared paper, a part of speech in the margin, a highlighter over the meanings), and
 * six more are the same in a hurried hand: letters off their line, the pen lifted inside
 * the words, strokes that waver. Every page was also read a second time as English only,
 * as the app does.
 *
 * The reader misreads letters, so these pages do not come out perfect. The numbers below
 * are where the parser stands: a change that makes any of them worse fails here.
 */
type Line = [string, number, number, number, number, number, [string, number, number, number, number][]];
type Reading = { odd: string[]; lines: Line[] };
type Saved = { truth: Record<string, [string, string | null][]>; pages: Record<string, Reading & { width: number; height: number; english?: Reading }> };

const load = (file: string) => JSON.parse(gunzipSync(readFileSync(join(__dirname, 'vision', file))).toString('utf8'));
const print = load('readings.json.gz') as Saved;
const second = load('english.json.gz') as Record<string, Reading>;
const hand = load('hand.json.gz') as Saved;
const rough = load('rough.json.gz') as Saved;
const SHOTS = ['clean', 'photo', 'tilt', 'dim'] as const;
const flat = (s: string) => s.replace(/\s/g, '');

const linesOf = (r: Reading) => r.lines.map(([text, x, y, w, h, c, words]) => ({ text, x, y, w, h, c, words: words.map(([t, wx, ww, wy, wh]) => ({ t, x: wx, w: ww, y: wy, h: wh })) }));

function pageOf(saved: Saved, name: string, twice: boolean): Page {
  const p = saved.pages[name];
  const english = p.english ?? second[name];
  return { width: p.width, height: p.height, odd: p.odd, lines: linesOf(p), ...(twice && { english: { lines: linesOf(english), odd: english.odd } }) };
}

/** How many words a person would have to add, drop or correct. */
function fixes(saved: Saved, name: string, books: boolean, twice: boolean): number {
  const layout = name.split('-')[0];
  const page = pageOf(saved, name, twice);
  // Without the books: as if no word of the page were in one, the English dictionary aside.
  const got = readPages([page], books ? LEXICON : { meaningOf: layout === 'sheet' ? builtInMeaning : () => undefined, step: englishStep, spelled: englishNear });
  const byWord = new Map(got.words.map((w) => [w.word.toLowerCase(), w.meaning]));
  let n = 0;
  for (const [word, meaning] of saved.truth[layout]) {
    const mine = byWord.get(word.toLowerCase());
    if (mine === undefined || flat(mine) !== flat(meaning ?? builtInMeaning(word) ?? '')) n++;
  }
  const real = new Set(saved.truth[layout].map(([w]) => w.toLowerCase()));
  return n + got.words.filter((w) => !real.has(w.word.toLowerCase())).length;
}

const total = (saved: Saved, shot: string, books: boolean, twice: boolean) =>
  Object.keys(saved.pages)
    .filter((name) => name.endsWith(`-${shot}`))
    .reduce((n, name) => n + fixes(saved, name, books, twice), 0);

const CASES = [
  // [pages, with the built-in books, read twice, fixes in the clean, photo, tilt and dim shots]
  ['print', true, true, [1, 0, 0, 40]],
  ['print', true, false, [3, 2, 0, 44]],
  ['print', false, true, [3, 11, 10, 133]],
  ['print', false, false, [15, 19, 10, 143]],
  ['hand', true, true, [2, 3, 2, 8]],
  ['hand', true, false, [2, 3, 2, 15]],
  ['hand', false, true, [13, 19, 13, 46]],
  ['hand', false, false, [26, 40, 32, 68]],
  ['rough', true, true, [5, 10, 12, 34]],
  ['rough', true, false, [5, 15, 15, 48]],
  ['rough', false, true, [50, 55, 49, 107]],
  ['rough', false, false, [64, 74, 77, 121]],
] as const;

describe('pages as Apple Vision read them', () => {
  it('holds 13 print layouts of 348 words, 7 written by hand of 208 and 6 in a hurried hand of 178, in 4 shots each', () => {
    expect(Object.keys(rough.pages)).toHaveLength(24);
    expect(Object.values(rough.truth).reduce((n, t) => n + t.length, 0)).toBe(178);
    expect(Object.keys(print.pages)).toHaveLength(52);
    expect(Object.values(print.truth).reduce((n, t) => n + t.length, 0)).toBe(348);
    expect(Object.keys(hand.pages)).toHaveLength(28);
    expect(Object.values(hand.truth).reduce((n, t) => n + t.length, 0)).toBe(208);
    expect(Object.keys(print.pages).every((name) => second[name])).toBe(true);
    expect(SHOTS.every((s) => Object.keys(hand.pages).some((name) => name.endsWith(`-${s}`)))).toBe(true);
  });

  // With the built-in books a misread word is set right by its meaning. Without them: as
  // if no word of the page were in a book. Read twice: with the English-only reading, as
  // the app reads a page since the second reading was added.
  it.each(CASES)('%s pages, books %s, read twice %s: no more words to fix than before', (pages, books, twice, most) => {
    const saved = pages === 'print' ? print : pages === 'hand' ? hand : rough;
    const got = SHOTS.map((shot) => total(saved, shot, books, twice));
    got.forEach((n, i) => expect(n, SHOTS[i]).toBeLessThanOrEqual(most[i]));
  });
});
