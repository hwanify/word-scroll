import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { cleanMeaning, cleanWord, readPages, type Page, type PageLine } from '../pageWords';

/**
 * Pages of word books in thirteen layouts, as a reader sees them: every word with its place.
 * Each is saved twice: as a photo taken at an angle with each printed row as one line
 * ("photo-c"), and tilted the other way with a line per column ("tilt-a").
 */
const LAYOUTS = ['table3', 'pairs2', 'book', 'cards', 'sheet', 'senses', 'dots', 'table6', 'inline', 'vocab', 'korfirst', 'idioms', 'stack2'] as const;
type Shot = { width: number; height: number; lines: [string, number, number, number, number][][] };
type Saved = { truth: [string, string | null][]; pages: Record<string, Shot> };

function pageOf(shot: Shot): Page {
  return {
    width: shot.width,
    height: shot.height,
    lines: shot.lines.map((toks) => {
      const words = toks.map(([t, x, y, w, h]) => ({ t, x, y, w, h }));
      const x = Math.min(...words.map((w) => w.x));
      const y = Math.min(...words.map((w) => w.y));
      return { text: words.map((w) => w.t).join(' '), x, y, w: Math.max(...words.map((w) => w.x + w.w)) - x, h: Math.max(...words.map((w) => w.y + w.h)) - y, words };
    }),
  };
}

/**
 * What a good reader still gets wrong: shaky boxes, pronunciation as plain letters, check
 * boxes and the rules of a table as letters, and the small print at the foot of the page.
 */
function shaken(page: Page): Page {
  let seed = 12345;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const plain: Record<string, string> = { ə: 'a', æ: 'ae', ɪ: 'i', ɔ: 'o', ʌ: 'a', θ: 'th', ʃ: 'sh', ŋ: 'ng' };
  const lines: PageLine[] = page.lines.map((l) => {
    const words = (l.words ?? []).map((w) => {
      let t = w.t.replace(/[əæɪɔʌθʃŋ]/g, (c) => plain[c]);
      if (/^□+$/.test(t)) t = rnd() < 0.5 ? 'O' : '口';
      const h = w.h ?? l.h;
      const move = () => (rnd() - 0.5) * 0.12 * h;
      return { ...w, t, x: w.x + move() * 0.7, y: (w.y ?? l.y) + move(), h: h * (1 + (rnd() - 0.5) * 0.12) };
    });
    if (rnd() < 0.25 && words.length > 0) {
      const last = words[words.length - 1];
      words.push({ t: rnd() < 0.5 ? '|' : 'I', x: last.x + last.w + 0.03, w: 0.004, y: last.y, h: last.h });
    }
    return { ...l, words, text: words.map((w) => w.t).join(' ') };
  });
  const foot = (text: string, y: number): PageLine => ({ text, x: 0.3, y, w: 0.3, h: 0.012, words: text.split(' ').map((t, i) => ({ t, x: 0.3 + i * 0.06, w: 0.05, y, h: 0.012 })) });
  lines.push(foot('Copyright 2026 All rights reserved.', 0.975), foot('- 12 -', 0.99));
  return { ...page, lines };
}

/** Stands in for the built-in word books, for the sheet that prints no meanings. */
const known = (word: string) => `뜻:${word.toLowerCase()}`;
const bare = (s: string) => s.replace(/\s/g, '');

describe.each(LAYOUTS)('a page laid out as %s', (layout) => {
  const saved = JSON.parse(readFileSync(join(__dirname, 'pages', `${layout}.json`), 'utf8')) as Saved;
  const want = saved.truth.map(([word, meaning]) => [word, bare(meaning ?? known(word))]);

  it.each(Object.keys(saved.pages))('%s: every word with its own meaning, nothing else', (shot) => {
    const got = readPages([pageOf(saved.pages[shot])], layout === 'sheet' ? known : () => undefined);
    expect(got.words.map((w) => [w.word, bare(w.meaning)]).sort()).toEqual([...want].sort());
    expect(got.words.filter((w) => w.unsure)).toEqual([]);
  });

  it.each(Object.keys(saved.pages))('%s: the same when the reading is shaky', (shot) => {
    const got = readPages([shaken(pageOf(saved.pages[shot]))], layout === 'sheet' ? known : () => undefined);
    expect(got.words.map((w) => [w.word, bare(w.meaning)]).sort()).toEqual([...want].sort());
  });
});

/** A page from rows of text: each row is [text, x, y], each word as wide as its letters. */
function typed(rows: [string, number, number][], extra: Partial<Page> = {}): Page {
  const h = 0.02;
  return {
    width: 1000,
    height: 1400,
    ...extra,
    lines: rows.map(([text, x, y]) => {
      let at = x;
      const words = text.split(' ').map((t) => {
        const w = t.length * 0.011;
        const word = { t, x: at, y, w, h };
        at += w + 0.008;
        return word;
      });
      return { text, x, y, w: at - x, h, words };
    }),
  };
}
const none = () => undefined;

describe('readPages', () => {
  it('names the word book after the page', () => {
    const page = typed([
      ['Day 12', 0.1, 0.05],
      ['abandon', 0.1, 0.1],
      ['버리다', 0.5, 0.1],
      ['ability', 0.1, 0.14],
      ['능력', 0.5, 0.14],
    ]);
    expect(readPages([page], none)).toEqual({ title: 'Day 12', words: [{ word: 'abandon', meaning: '버리다' }, { word: 'ability', meaning: '능력' }] });
  });

  it('keeps the order of the pages and each word once', () => {
    const one = typed([
      ['abandon', 0.1, 0.1],
      ['버리다', 0.5, 0.1],
      ['ability', 0.1, 0.14],
      ['능력', 0.5, 0.14],
    ]);
    const two = typed([
      ['absorb', 0.1, 0.1],
      ['흡수하다', 0.5, 0.1],
      ['Ability', 0.1, 0.14],
      ['재능', 0.5, 0.14],
    ]);
    expect(readPages([one, two], none).words.map((w) => w.word)).toEqual(['abandon', 'ability', 'absorb']);
  });

  it('takes the meaning of the built-in word books when the page has none, and marks what is left', () => {
    const page = typed([
      ['abandon', 0.1, 0.1],
      ['ability', 0.1, 0.14],
      ['zyxwv', 0.1, 0.18],
    ]);
    const books = (w: string) => (w === 'zyxwv' ? undefined : `${w}의 뜻`);
    expect(readPages([page], books).words).toEqual([
      { word: 'abandon', meaning: 'abandon의 뜻' },
      { word: 'ability', meaning: 'ability의 뜻' },
      { word: 'zyxwv', meaning: '', unsure: true },
    ]);
  });

  it('marks what the reader was not sure of', () => {
    const page = typed([
      ['abandon', 0.1, 0.1],
      ['버리다', 0.5, 0.1],
      ['ability', 0.1, 0.14],
      ['능력', 0.5, 0.14],
    ]);
    page.lines[3].c = 0.3;
    expect(readPages([page], none).words).toEqual([
      { word: 'abandon', meaning: '버리다' },
      { word: 'ability', meaning: '능력', unsure: true },
    ]);
  });

  it('writes plain words when the page prints every word with a capital', () => {
    const rows: [string, number, number][] = [];
    ['Abandon', 'Ability', 'Absorb', 'Monday', 'Accept'].forEach((w, i) => rows.push([w, 0.1, 0.1 + i * 0.04], ['뜻', 0.5, 0.1 + i * 0.04]));
    expect(readPages([typed(rows)], none).words.map((w) => w.word)).toEqual(['abandon', 'ability', 'absorb', 'monday', 'accept']);
    const mixed: [string, number, number][] = [];
    ['abandon', 'ability', 'absorb', 'Monday', 'accept'].forEach((w, i) => mixed.push([w, 0.1, 0.1 + i * 0.04], ['뜻', 0.5, 0.1 + i * 0.04]));
    expect(readPages([typed(mixed)], none).words.map((w) => w.word)).toEqual(['abandon', 'ability', 'absorb', 'Monday', 'accept']);
  });

  it('reads the word, its part of speech and its meaning from one line', () => {
    const page = typed([
      ['1 abandon [əbǽndən] v. 버리다, 포기하다', 0.1, 0.1],
      ['2 look forward to ~ing ~을 고대하다', 0.1, 0.14],
      ['3 regard A as B A를 B로 여기다', 0.1, 0.18],
      ['4 ability n 능력', 0.1, 0.22],
    ]);
    expect(readPages([page], none).words).toEqual([
      { word: 'abandon', meaning: '버리다, 포기하다' },
      { word: 'look forward to ~ing', meaning: '~을 고대하다' },
      { word: 'regard A as B', meaning: 'A를 B로 여기다' },
      { word: 'ability', meaning: '능력' },
    ]);
  });

  it('drops pronunciation that lost its brackets, with the phone spelling check', () => {
    const rows: [string, number, number][] = [
      ['abandon abaendan v. 버리다', 0.1, 0.1],
      ['ability abilati n. 능력', 0.1, 0.14],
      ['take off 이륙하다', 0.1, 0.18],
    ];
    expect(readPages([typed(rows, { odd: ['abaendan', 'abilati'] })], none).words.map((w) => w.word)).toEqual(['abandon', 'ability', 'take off']);
  });

  it('marks a word the spelling check does not know, unless a built-in word book has it', () => {
    const rows: [string, number, number][] = [
      ['abandom', 0.1, 0.1],
      ['버리다', 0.5, 0.1],
      ['ability', 0.1, 0.14],
      ['능력', 0.5, 0.14],
    ];
    expect(readPages([typed(rows, { odd: ['abandom', 'ability'] })], (w) => (w === 'ability' ? '능력' : undefined)).words).toEqual([
      { word: 'abandom', meaning: '버리다', unsure: true },
      { word: 'ability', meaning: '능력' },
    ]);
  });

  it('finds nothing on a page of running text or an empty one', () => {
    const text = typed([
      ['The committee decided to abandon the plan after a long debate.', 0.1, 0.1],
      ['위원회는 긴 토론 끝에 그 계획을 포기하기로 했어요.', 0.1, 0.14],
    ]);
    expect(readPages([text], none).words).toEqual([]);
    expect(readPages([{ width: 0, height: 0, lines: [] }], none).words).toEqual([]);
    expect(readPages([], none)).toEqual({ words: [] });
  });
});

describe('cleanMeaning', () => {
  it.each([
    ['n. 신경, 용기', '신경, 용기'],
    ['[명] 신경', '신경'],
    ['명 1. 직물 2. 섬유', '직물, 섬유'],
    ['① 버리다 ② 포기하다', '버리다, 포기하다'],
    ['v. 버리다 n. 방종', '버리다, 방종'],
    ['(~을) 버리다', '(~을) 버리다'],
    ['빈백 (푹신한 자루 의자)', '빈백 (푹신한 자루 의자)'],
    ['형, 오빠', '형, 오빠'],
    ['[əbǽndən] 버리다,', '버리다'],
    // The usual short mark for an adverb, spelled in two parts here.
    [`${'a'}${'d'}. 빨리`, '빨리'],
  ])('%s -> %s', (raw, clean) => {
    expect(cleanMeaning(raw)).toBe(clean);
  });
});

describe('cleanWord', () => {
  it.each([
    ['abandon,', 'abandon'],
    ['* take off', 'take off'],
    ['one’s own', "one's own"],
    ['(be) fond of', '(be) fond of'],
    ['look forward to ~', 'look forward to ~'],
  ])('%s -> %s', (raw, clean) => {
    expect(cleanWord(raw)).toBe(clean);
  });
});
