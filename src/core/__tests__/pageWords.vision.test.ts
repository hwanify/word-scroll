import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

import { builtInMeaning, builtInNear } from '../myBooks';
import { readPages, type Page } from '../pageWords';

/**
 * Thirteen layouts of word-book pages as Apple's text reader really read them (the setting
 * of the app: Korean first, language correction on), each in four shots: the clean page, a
 * photo, a tilted photo, and a dim, blurred one. Made by scripts/vision-bench on a Mac.
 *
 * The reader misreads letters, so these pages do not come out perfect. The numbers below
 * are where the parser stands: a change that makes any of them worse fails here.
 */
type Line = [string, number, number, number, number, number, [string, number, number, number, number][]];
type Saved = { truth: Record<string, [string, string | null][]>; pages: Record<string, { width: number; height: number; odd: string[]; lines: Line[] }> };

const saved = JSON.parse(gunzipSync(readFileSync(join(__dirname, 'vision', 'readings.json.gz'))).toString('utf8')) as Saved;
const SHOTS = ['clean', 'photo', 'tilt', 'dim'] as const;
const flat = (s: string) => s.replace(/\s/g, '');

function pageOf(name: string): Page {
  const p = saved.pages[name];
  return { width: p.width, height: p.height, odd: p.odd, lines: p.lines.map(([text, x, y, w, h, c, words]) => ({ text, x, y, w, h, c, words: words.map(([t, wx, ww, wy, wh]) => ({ t, x: wx, w: ww, y: wy, h: wh })) })) };
}

/** How many words a person would have to add, drop or correct. */
function fixes(name: string, books: boolean): number {
  const layout = name.split('-')[0];
  const got = books ? readPages([pageOf(name)], builtInMeaning, builtInNear) : readPages([pageOf(name)], layout === 'sheet' ? builtInMeaning : () => undefined);
  const byWord = new Map(got.words.map((w) => [w.word.toLowerCase(), w.meaning]));
  let n = 0;
  for (const [word, meaning] of saved.truth[layout]) {
    const mine = byWord.get(word.toLowerCase());
    if (mine === undefined || flat(mine) !== flat(meaning ?? builtInMeaning(word) ?? '')) n++;
  }
  const real = new Set(saved.truth[layout].map(([w]) => w.toLowerCase()));
  return n + got.words.filter((w) => !real.has(w.word.toLowerCase())).length;
}

const total = (shot: string, books: boolean) =>
  Object.keys(saved.pages)
    .filter((name) => name.endsWith(`-${shot}`))
    .reduce((n, name) => n + fixes(name, books), 0);

describe('pages as Apple Vision read them', () => {
  it('holds 13 layouts in 4 shots, 348 words a shot', () => {
    expect(Object.keys(saved.pages)).toHaveLength(52);
    expect(Object.values(saved.truth).reduce((n, t) => n + t.length, 0)).toBe(348);
  });

  // Of 348 words a shot. With the built-in books a misread word is set right by its meaning.
  it.each([
    ['clean', 3],
    ['photo', 5],
    ['tilt', 0],
    ['dim', 106],
  ] as const)('%s pages, with the built-in books: at most %i words to fix', (shot, most) => {
    expect(total(shot, true)).toBeLessThanOrEqual(most);
  });

  // As if no word of the page were in a built-in book: what the layout alone gives.
  it.each([
    ['clean', 29],
    ['photo', 29],
    ['tilt', 14],
    ['dim', 161],
  ] as const)('%s pages, without the books: at most %i words to fix', (shot, most) => {
    expect(total(shot, false)).toBeLessThanOrEqual(most);
  });

  it('knows every shot', () => {
    expect(SHOTS.every((s) => Object.keys(saved.pages).some((name) => name.endsWith(`-${s}`)))).toBe(true);
  });
});
