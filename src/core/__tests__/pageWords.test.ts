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

  const LIST: [string, string][] = [
    ['abandon', '버리다, 포기하다'],
    ['ability', '능력'],
    ['absorb', '흡수하다'],
    ['accurate', '정확한'],
    ['look forward to', '~을 고대하다'],
    ['achieve', '이루다'],
  ];
  const listed = LIST.map(([word, meaning]) => ({ word, meaning }));
  const rows = (line: (word: string, meaning: string, i: number) => string) => typed(LIST.map(([w, m], i) => [line(w, m, i), 0.1, 0.1 + i * 0.04]));

  it.each([' - ', ' : ', ': ', ' = ', ' → ', ' ⇒ ', ' – ', ' — ', ' · ', ' | ', ' / ', ' ', ' ..... ', ' ： ', ' ▶ '])('reads "word%smeaning"', (between) => {
    expect(readPages([rows((w, m) => `${w}${between}${m}`)], none).words).toEqual(listed);
  });

  it.each(['1. ', '1) ', '(1) ', '① ', '- ', '• ', '* ', '□ ', '☐ ', '01 ', '001 ', '[1] ', '1 '])('leaves out what numbers or marks an entry: "%sword meaning"', (mark) => {
    const page = rows((w, m, i) => `${mark.replace('1', String(i + 1)).replace('①', '①②③④⑤⑥'[i])}${w} ${m}`);
    expect(readPages([page], none).words).toEqual(listed);
  });

  it.each([
    ['1.abandon 버리다', (w: string, m: string, i: number) => `${i + 1}.${w} ${m}`],
    ['1)abandon 버리다', (w: string, m: string, i: number) => `${i + 1})${w} ${m}`],
    ['(1)abandon 버리다', (w: string, m: string, i: number) => `(${i + 1})${w} ${m}`],
    ['①abandon 버리다', (w: string, m: string, i: number) => `${'①②③④⑤⑥'[i]}${w} ${m}`],
    ['□abandon 버리다', (w: string, m: string) => `□${w} ${m}`],
    ['*abandon 버리다', (w: string, m: string) => `*${w} ${m}`],
    ['abandon★★★ 버리다', (w: string, m: string) => `${w}★★★ ${m}`],
    ['abandon ★★ 버리다', (w: string, m: string) => `${w} ★★ ${m}`],
    ['"abandon" 버리다', (w: string, m: string) => `"${w}" ${m}`],
    ['abandon[əbǽndən] 버리다', (w: string, m: string) => `${w}[əbǽndən] ${m}`],
    ['abandon[əbǽndən]버리다', (w: string, m: string) => `${w}[əbǽndən]${m}`],
    ['abandon /əbǽndən/ 버리다', (w: string, m: string) => `${w} /əbǽndən/ ${m}`],
    ['abandon(v) 버리다', (w: string, m: string) => `${w}(v) ${m}`],
    ['abandon v.버리다', (w: string, m: string) => `${w} v.${m}`],
    ['abandon ⓥ버리다', (w: string, m: string) => `${w} ⓥ${m}`],
    ['abandon [동]버리다', (w: string, m: string) => `${w} [동]${m}`],
    ['abandon:버리다', (w: string, m: string) => `${w}:${m}`],
    ['abandon-버리다', (w: string, m: string) => `${w}-${m}`],
    ['abandon=버리다', (w: string, m: string) => `${w}=${m}`],
    ['abandon|버리다', (w: string, m: string) => `${w}|${m}`],
    ['abandon버리다', (w: string, m: string) => `${w}${m}`],
    ['abandon 1.버리다', (w: string, m: string) => `${w} 1.${m}`],
    ['abandon ①버리다', (w: string, m: string) => `${w} ①${m}`],
    ['| 1 | abandon | 버리다 |', (w: string, m: string, i: number) => `| ${i + 1} | ${w} | ${m} |`],
    ['abandon 버리다 ____', (w: string, m: string) => `${w} ${m} ____`],
    ['✓ abandon 버리다', (w: string, m: string) => `✓ ${w} ${m}`],
  ] as const)('reads a line whose marks are stuck to the word: %s', (_, line) => {
    expect(readPages([rows(line)], none).words).toEqual(listed);
  });

  it('keeps a meaning that starts with a word in capitals as a meaning', () => {
    const body: [string, number, number][] = [['gene', 0.1, 0.1], ['DNA, 유전 물질', 0.5, 0.1], ['virus', 0.1, 0.14], ['PC를 망가뜨리는 것', 0.5, 0.14], ...LIST.flatMap(([w, m], i): [string, number, number][] => [[w, 0.1, 0.18 + i * 0.04], [m, 0.5, 0.18 + i * 0.04]])];
    expect(readPages([typed(body)], none).words.slice(0, 2)).toEqual([{ word: 'gene', meaning: 'DNA, 유전 물질' }, { word: 'virus', meaning: 'PC를 망가뜨리는 것' }]);
  });

  it('takes a meaning out of its brackets and leaves out the part of speech, however it is written', () => {
    expect(readPages([rows((w, m) => `${w} (${m})`)], none).words).toEqual(listed);
    expect(readPages([rows((w, m, i) => `${w} ${['[동]', '[명]', '[동]', '[형]', '[숙]', '[동]'][i]} ${m}`)], none).words).toEqual(listed);
    expect(readPages([rows((w, m, i) => `${w} ${['(v)', '(n)', '(v)', '(adj)', '(phr)', '(v)'][i]} ${m}`)], none).words).toEqual(listed);
  });

  it('leaves out related words, before or after the meaning', () => {
    expect(readPages([rows((w, m) => `${w} ${m} = give up`)], none).words).toEqual(listed);
    expect(readPages([rows((w, m) => `${w} (= give up) ${m}`)], none).words).toEqual(listed);
    expect(readPages([rows((w, m) => `${w} (↔ keep on) ${m}`)], none).words).toEqual(listed);
  });

  it('reads the meaning under the word', () => {
    const page = typed(LIST.flatMap(([w, m], i): [string, number, number][] => [[w, 0.1, 0.1 + i * 0.07], [m, 0.1, 0.1 + i * 0.07 + 0.026]]));
    expect(readPages([page], none).words).toEqual(listed);
  });

  it('reads words that follow each other along the lines, in that order', () => {
    const line = (from: number) => LIST.slice(from, from + 3).map(([w, m]) => `${w} ${m}`).join(' / ');
    expect(readPages([typed([[line(0), 0.1, 0.1], [line(3), 0.1, 0.14]])], none).words).toEqual(listed);
  });

  it('reads three columns of words, down each column', () => {
    const page = typed(
      [0, 1].flatMap((r) =>
        [0, 1, 2].flatMap((c): [string, number, number][] => {
          const [w, m] = LIST[c * 2 + r];
          return [[w, 0.05 + c * 0.32, 0.1 + r * 0.04], [m, 0.05 + c * 0.32 + 0.17, 0.1 + r * 0.04]];
        }),
      ),
    );
    expect(readPages([page], none).words).toEqual(listed);
  });

  it('still reads a page whose words come without a place, or all with the place of their line', () => {
    const page = rows((w, m, i) => `${i + 1} ${w} ${m}`);
    const bare: Page = { ...page, lines: page.lines.map(({ words, ...l }) => l) };
    expect(readPages([bare], none).words).toEqual(listed);
    const same: Page = { ...page, lines: page.lines.map((l) => ({ ...l, words: l.words!.map((w) => ({ ...w, x: l.x, w: l.w })) })) };
    expect(readPages([same], none).words).toEqual(listed);
    // Two columns, each a line of its own without places.
    const body = LIST.flatMap(([w, m], i): [string, number, number][] => [[`${i + 1} ${w}`, 0.1, 0.1 + i * 0.04], [m, 0.5, 0.1 + i * 0.04]]);
    const table = typed(body);
    expect(readPages([{ ...table, lines: table.lines.map(({ words, ...l }) => l) }], none).words).toEqual(listed);
  });

  it('takes long idioms and words written in unusual ways as they are printed', () => {
    const idioms: [string, string][] = [
      ['be on the verge of ~ing', '막 ~하려고 하다'],
      ['have no choice but to do', '~할 수밖에 없다'],
      ['not only A but also B', 'A뿐만 아니라 B도'],
      ['it goes without saying that', '~은 말할 필요도 없다'],
      ['in spite of', '~에도 불구하고'],
      ['be used to -ing', '~하는 데 익숙하다'],
      ['A as well as B', 'B뿐만 아니라 A도'],
      ['self-esteem', '자존감'],
      ['mother-in-law', '시어머니, 장모'],
      ['U.S.', '미국'],
      ['e-mail', '이메일'],
      ["o'clock", '~시'],
      ['CEO', '최고 경영자'],
      ['T-shirt', '티셔츠'],
      ["make up one's mind", '결심하다'],
      ['keep ~ in mind', '~을 명심하다'],
      ['so ~ that ...', '너무 ~해서 ...하다'],
      ['would rather A than B', 'B하느니 차라리 A하겠다'],
      ['Christmas', '크리스마스'],
    ];
    const want = idioms.map(([word, meaning]) => ({ word, meaning }));
    const at = (i: number) => 0.05 + i * 0.04;
    expect(readPages([typed(idioms.map(([w, m], i) => [`${w} ${m}`, 0.1, at(i)]))], none).words).toEqual(want);
    expect(readPages([typed(idioms.flatMap(([w, m], i): [string, number, number][] => [[w, 0.1, at(i)], [m, 0.5, at(i)]]))], none).words).toEqual(want);
    expect(readPages([typed(idioms.flatMap(([w, m], i): [string, number, number][] => [[`${i + 1}. ${w}`, 0.1, at(i)], [m, 0.5, at(i)]]))], none).words).toEqual(want);
  });

  it('leaves out example phrases, wherever they are printed', () => {
    const shown: [string, string, string][] = [
      ['abandon', '버리다, 포기하다', 'abandon the plan to build a new road'],
      ['ability', '능력', 'the ability to solve problems on your own'],
      ['absorb', '흡수하다', 'plants absorb water through their roots every day'],
      ['accurate', '정확한', 'an accurate picture of what life was like'],
      ['achieve', '이루다, 성취하다', 'work hard to achieve what you want most'],
      ['adapt', '적응하다', 'adapt to a new way of doing things'],
      ['admire', '존경하다', 'admire the view from the top of the hill'],
      ['affect', '영향을 미치다', 'the weather can affect how people feel at work'],
    ];
    const want = shown.map(([word, meaning]) => ({ word, meaning }));
    const at = (i: number) => 0.05 + i * 0.08;
    type Rows = [string, number, number][];
    const under = (x: number) => shown.flatMap(([w, m, e], i): Rows => [[`${w} ${m}`, 0.1, at(i)], [e, x, at(i) + 0.04]]);
    expect(readPages([typed(under(0.1))], none).words).toEqual(want);
    expect(readPages([typed(under(0.14))], none).words).toEqual(want);
    expect(readPages([typed(shown.flatMap(([w, m, e], i): Rows => [[w, 0.1, at(i)], [m, 0.4, at(i)], [e, 0.4, at(i) + 0.04]]))], none).words).toEqual(want);
    expect(readPages([typed(shown.flatMap(([w, m, e], i): Rows => [[w, 0.05, at(i)], [m, 0.25, at(i)], [e, 0.5, at(i)]]))], none).words).toEqual(want);
    expect(readPages([typed(shown.flatMap(([w, m, e], i): Rows => [[w, 0.1, at(i)], [m, 0.6, at(i)], [e, 0.1, at(i) + 0.04]]))], none).words).toEqual(want);
  });

  it('leaves out the names of the columns', () => {
    const body = LIST.flatMap(([w, m], i): [string, number, number][] => [[w, 0.1, 0.1 + i * 0.04], [m, 0.5, 0.1 + i * 0.04]]);
    expect(readPages([typed([['단어', 0.1, 0.06], ['뜻', 0.5, 0.06], ...body])], none).words).toEqual(listed);
    expect(readPages([typed([['Word', 0.1, 0.06], ['Meaning', 0.5, 0.06], ...body])], none).words).toEqual(listed);
    expect(readPages([typed([['No. Word Meaning', 0.05, 0.06], ...body])], none).words).toEqual(listed);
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

describe('what Apple Vision gets wrong', () => {
  /** A list of words beside their meanings, with one row changed. */
  const list = (word: string, meaning: string, extra: Partial<Page> = {}) =>
    typed(
      [
        ['abandon', 0.1, 0.1],
        ['버리다', 0.5, 0.1],
        [word, 0.1, 0.14],
        [meaning, 0.5, 0.14],
        ['ability', 0.1, 0.18],
        ['능력', 0.5, 0.18],
        ['absorb', 0.1, 0.22],
        ['흡수하다', 0.5, 0.22],
      ],
      extra,
    );
  const second = (page: Page) => readPages([page], none).words[1];

  it.each([
    ['17language barrier', 'language barrier'],
    ['S commitment', 'commitment'],
    ['1s respectful', 'respectful'],
    ['1A monkey', 'monkey'],
    ['w sesame oil', 'sesame oil'],
    ['arrest•', 'arrest'],
  ])('%s: the number or the mark in front of a word, read as letters', (read, word) => {
    expect(second(list(read, '뜻')).word).toBe(word);
  });

  it('keeps a phrase that starts with a short word', () => {
    expect(second(list('so ~ that ...', '너무 ~해서 ...하다')).word).toBe('so ~ that ...');
    expect(second(list('a lot of', '많은')).word).toBe('a lot of');
  });

  it.each([
    ['exile (exile) n. 망명, 추방', 'exile', '망명, 추방'],
    ['pearl (pAr . 진주', 'pearl', '진주'],
    ['radiate v, 발산하다, 내뿜다', 'radiate', '발산하다, 내뿜다'],
    ['nerve D. 신경, 용기', 'nerve', '신경, 용기'],
  ])('%s: pronunciation and parts of speech that lost their shape', (line, word, meaning) => {
    const page = typed([
      ['abandon v. 버리다', 0.1, 0.1],
      [line, 0.1, 0.14],
      ['ability n. 능력', 0.1, 0.18],
    ]);
    expect(readPages([page], none).words[1]).toEqual({ word, meaning });
  });

  it('takes a misread part of speech for what it is, not for a word', () => {
    const page = list('properly', 'adx. 제대로, 적절히', { odd: ['adx'] });
    expect(readPages([page], none).words.map((w) => w.word)).toEqual(['abandon', 'properly', 'ability', 'absorb']);
    expect(second(page).meaning).toBe('제대로, 적절히');
  });

  it('names the page when the number was read as a letter', () => {
    const page = typed([
      ['Lesson S 핵심 어휘', 0.1, 0.05],
      ['abandon', 0.1, 0.1],
      ['버리다', 0.5, 0.1],
      ['ability', 0.1, 0.14],
      ['능력', 0.5, 0.14],
    ]);
    expect(readPages([page], none).title).toBe('Lesson 5');
    expect(readPages([page], none).words.map((w) => w.word)).toEqual(['abandon', 'ability']);
  });

  it('puts together a meaning the end of the line cut in the middle of a word', () => {
    const page = typed([
      ['abandon', 0.1, 0.1],
      ['버리다', 0.5, 0.1],
      ['minimalism', 0.1, 0.14],
      ['미니멀리즘, 최소주', 0.5, 0.14],
      ['의', 0.5, 0.165],
      ['inevitably', 0.1, 0.2],
      ['불가피하게, 필연적', 0.5, 0.2],
      ['으로', 0.5, 0.225],
      ['ability', 0.1, 0.26],
      ['능력, 재능', 0.5, 0.26],
      ['(타고난)', 0.5, 0.285],
    ]);
    expect(readPages([page], none).words.map((w) => w.meaning)).toEqual(['버리다', '미니멀리즘, 최소주의', '불가피하게, 필연적으로', '능력, 재능 (타고난)']);
  });

  it('reads a line the reader gave in two pieces as one', () => {
    const page = typed([
      ['source', 0.1, 0.1],
      ['① 근원', 0.5, 0.1],
      ['② 출처', 0.571, 0.101],
      ['taste', 0.1, 0.16],
      ['맛; 취향', 0.5, 0.16],
      ['omission', 0.1, 0.22],
      ['생략, 누락', 0.5, 0.22],
    ]);
    expect(readPages([page], none).words[0]).toEqual({ word: 'source', meaning: '근원, 출처' });
  });

  it('does not take a misread word under another for its pronunciation', () => {
    const page = list('Wite', '철사, 전선', { odd: ['wite'] });
    expect(second(page)).toEqual({ word: 'Wite', meaning: '철사, 전선', unsure: true });
  });

  describe('with a second reading as English only', () => {
    const twice = (read: string, again: string, odd: string[], oddAgain: string[] = []) => {
      const page = list(read, '플라스크; 보온병', { odd });
      const other = list(again, 'ZAAE, HEY');
      return readPages([{ ...page, english: { lines: other.lines, odd: oddAgain } }], none).words[1];
    };

    it('takes from it a word the first reading got wrong', () => {
      expect(twice('fask', 'flask', ['fask'])).toEqual({ word: 'flask', meaning: '플라스크; 보온병' });
      expect(twice('mminimalism', 'minimalism', ['mminimalism']).word).toBe('minimalism');
    });

    it('puts a word read in two pieces together', () => {
      expect(twice('sensa tion', 'sensation', ['sensa']).word).toBe('sensation');
    });

    it('keeps the first reading when the second is no better', () => {
      // A word the first reading knows.
      expect(twice('flask', 'fask', [], ['fask']).word).toBe('flask');
      expect(twice('flask', 'flash', []).word).toBe('flask');
      // Both unknown.
      expect(twice('fask', 'fesk', ['fask'], ['fesk'])).toEqual({ word: 'fask', meaning: '플라스크; 보온병', unsure: true });
      // Another word altogether stands there.
      expect(twice('fask', 'window', ['fask']).word).toBe('fask');
    });
  });

  describe('with the built-in books', () => {
    const books: Record<string, string> = {
      abandon: '버리다',
      ability: '능력',
      absorb: '흡수하다',
      flask: '플라스크; 보온병',
      task: '일, 과제',
      commute: '통근하다, 통학하다',
      historical: '역사적인, 역사의',
      wine: '포도주',
      wire: '철사, 전선',
      monkey: '원숭이',
      'learn by heart': '외우다, 암기하다',
      prosperity: '번영, 번창',
      poem: '시',
      mourn: '애도하다',
      stubbornly: '고집스럽게, 완고하게',
      stubborn: '고집 센, 완고한',
      'sesame oil': '참기름',
      brutal: '잔혹한, 혹독한',
    };
    const meaningOf = (w: string) => books[w.toLowerCase()];
    const near = (w: string) => Object.keys(books).filter((o) => o !== w.toLowerCase());
    const read = (word: string, meaning: string, odd: string[] = []) => readPages([list(word, meaning, { odd })], meaningOf, near).words[1];

    it.each([
      ['fask', '플라스크; 보온병', ['fask'], 'flask'],
      ['fask', '플라스크', ['fask'], 'flask'],
      ['commutes', '통근하다, 통학하다', [], 'commute'],
      ['Wine', '철사, 전선', [], 'wire'],
      ['stubborn y', '고집스럽게, 완고하게', [], 'stubbornly'],
      ['mOnkey', '원숭이', [], 'monkey'],
    ])('%s %s: the word a built-in book gives that meaning', (word, meaning, odd, want) => {
      expect(read(word, meaning, odd)).toEqual({ word: want, meaning });
    });

    it.each([
      // Another word, which the spelling check knows: not a slip of the reader.
      ['historic', '역사적인', [], 'historic'],
      // Near a word of the books, with another meaning.
      ['fask', '가면', ['fask'], 'fask'],
      ['wine', '와인', [], 'wine'],
      ['tusk', '엄니', [], 'tusk'],
    ])('%s %s: left as read', (word, meaning, odd, want) => {
      expect(read(word, meaning, odd).word).toBe(want);
    });

    it('sets right a word of a page without meanings only when one word is a letter away', () => {
      const sheet = (word: string) =>
        readPages([typed([['abandon', 0.1, 0.1], [word, 0.1, 0.14], ['ability', 0.1, 0.18], ['absorb', 0.1, 0.22]], { odd: [word] })], meaningOf, near).words[1];
      expect(sheet('moumn')).toEqual({ word: 'mourn', meaning: '애도하다' });
      // "flask" and "task" are both a letter away.
      expect(sheet('fask')).toEqual({ word: 'fask', meaning: '', unsure: true });
    });

    it.each([
      ['learn by heart', '외우다, 기하다', '외우다, 암기하다'],
      ['prosperity', '번영, 번 창', '번영, 번창'],
      ['prosperity', '번영, 번창하', '번영, 번창하'],
      ['brutal', '잔혹한, 흑독한', '잔혹한, 혹독한'],
      ['poem', '명시', '시'],
      // Not the book's wording: the page is right.
      ['prosperity', '번영, 성공', '번영, 성공'],
      ['poem', '명시, 시', '명시, 시'],
      ['wire', '철사', '철사'],
    ])('%s %s: a sense hurt in reading, whole again', (word, meaning, want) => {
      expect(read(word, meaning).meaning).toBe(want);
    });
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
    ['(버리다, 포기하다)', '버리다, 포기하다'],
    ['[숙] ~을 고대하다', '~을 고대하다'],
    ['(자동) 자라다', '자라다'],
    ['D. 신경, 용기', '신경, 용기'],
    ['adx. 제대로, 적절히', '제대로, 적절히'],
    ['알아보다. 인식하다', '알아보다, 인식하다'],
    ['조수의, 밀물•썰물의', '조수의, 밀물·썰물의'],
    ['버리다,포기하다', '버리다, 포기하다'],
    ['어려움 명', '어려움'],
    ['등 (옷을) 벗다; 이륙하다', '(옷을) 벗다; 이륙하다'],
    ['등, 뒷면', '등, 뒷면'],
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
