/**
 * Words and meanings from a photographed page of a word book.
 *
 * The phone's text reader gives runs of text with their place on the page and nothing else:
 * no columns, no table, no "this is the word". This file works out which text is a word to
 * learn, which is its meaning, and what to leave out (numbers, pronunciation, example
 * sentences, related words, titles). It knows nothing about the phone, so it is tested with
 * saved pages.
 */

/** One word of a line. Positions are 0..1 of the page; y grows downward. */
export interface PageToken {
  t: string;
  x: number;
  w: number;
  y?: number;
  h?: number;
}

/** One run of text as the reader found it. */
export interface PageLine {
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** How sure the reader was, 0..1. */
  c?: number;
  words?: PageToken[];
}

export interface Page {
  /** Size in pixels: only the proportion matters. */
  width: number;
  height: number;
  lines: PageLine[];
  /** The words on the page that the phone's spelling check doesn't know, when it was asked. */
  odd?: string[];
}

export interface Found {
  word: string;
  /** Empty when the page had none and no built-in word book has the word. */
  meaning: string;
  /** Worth a look before saving: read with little confidence, or no meaning found. */
  unsure?: boolean;
}

export interface PageWords {
  /** "Day 12", "Unit 3": a name for the new word book, when the page has one. */
  title?: string;
  words: Found[];
}

const HANGUL = /[가-힣]/;
/** Letters no English word has: what pronunciation turns into when read as text. */
const ODD_LETTER = /[\u00C0-\u024F\u0250-\u036F\u0370-\u03FF\u1D00-\u1DBF]/;
/** One word of a headword: "abandon", "one's", "~ing", "-ing", "(be)", "self-made", "sb/sth", "U.S.". */
const WORD_TOKEN = /^(\(?-?[A-Za-z~][A-Za-z~'’/-]*\)?\.?|[A-Za-z](\.[A-Za-z])+\.?)$/;
/** What a phrase to learn leaves open: "~", "-ing", "one's", "A", "sb", "...". */
const OPEN = /~|^-ing$|^one['’]s$|^oneself$|^[AB]$|^(sb|sth|sb\/sth|someone|something)$|^(\.{2,3}|…)$/;
/** "so ~ that ...": what stands for any words, in a phrase that has a "~". */
const ANY_WORDS = /^(\.{2,3}|…)$/;
/** Part-of-speech marks: "n.", "vt.", "[adj]". */
const POS_EN = /^[\[(<]?(n|v|a(?:d|dj|dv)?|prep|conj|pron|vt|vi|int|aux|pl|phr)[\])>]?[.:]?$/i;
const POS_KO = /^[\[(<【｜|]*[명동형부전접대감자타][\])>】｜|.:]*$/;
/** In brackets a part of speech can be any of the names word books use: "[숙]", "(자동)". */
const POS_KO_MARKED = /^[\[(<【]([명동형부전접대감자타숙구조수관복]|자동|타동|명사|동사|형용|형용사|부사|숙어|전치|전치사|접속|접속사|대명|대명사|감탄|감탄사|조동|조동사)[\])>】][.:]?$/;
const POS_CIRCLED = /^[ⓐ-ⓩⒶ-Ⓩ]+$/;
/** "1.", "2)", "①": the number of a sense inside a meaning. */
const SENSE_NO = /^(\d{1,2}[.)]|[①-⑳❶-❿])$/;
/** The number of an entry: "12", "012.", "(3)", "①". */
const INDEX = /^(\(?\d{1,4}[.):]?|[①-⑳❶-❿])$/;
/** What a check box or a table line turns into in front of a word. */
const BOX = /^[ODQ0oIl|ㅁㅇ口□☐]$/;
/** Related words follow: the same meaning, the opposite, "compare". Not entries of the page. */
const RELATED = /^(=|≒|≈|↔|⇔|←|→|⇒|≠|cf\.?|syn\.?|ant\.?|opp\.?)$/i;
const RELATED_OPEN = /^[(\[](=|≒|≈|↔|⇔|←|→|⇒|≠|cf\.|syn\.|ant\.|opp\.)/i;
/** Labels of a word book in front of related words. */
const LABELS = new Set(['파', '파생', '파생어', '유', '유의', '유의어', '동의어', '반', '반의', '반의어', '참', '참고', '숙', '숙어', '비교', '복', '복수']);
/** Words that head a column or a form. */
const HEAD_EN = new Set(['word', 'words', 'meaning', 'meanings', 'vocabulary', 'voca', 'english', 'korean', 'no', 'name', 'date', 'score', 'class', 'test', 'quiz', 'list', 'check', 'review', 'page']);
const HEAD_KO = new Set(['뜻', '의미', '단어', '번호', '해석', '우리말', '우리말뜻', '영단어', '영어', '이름', '점수', '날짜', '반', '학년']);
const TITLE = /^\W*(day|unit|lesson|chapter|part|week|step)\s*\.?\s*(\d{1,3})\b/i;

interface Tok {
  t: string;
  x0: number;
  x1: number;
  yc: number;
  h: number;
}

interface Cell {
  toks: Tok[];
  text: string;
  x0: number;
  x1: number;
  yc: number;
  h: number;
  c: number;
  kind: 'word' | 'meaning' | 'sentence' | 'other';
  /** A meaning: the word it belongs to. */
  owner?: Cell;
  /** A word: where its line starts, the number or check box in front of it included. */
  lead?: number;
}

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

/** Nothing to read: bullets, leaders, rules, lone punctuation. */
const isNoise = (t: string) => !/[A-Za-z가-힣0-9~①-⑳ⓐ-ⓩ]/.test(t) || /(.)\1{3,}/.test(t) || /^[A-Za-z]{24,}$/.test(t);

function isPhonetic(t: string): boolean {
  if (HANGUL.test(t) || POS_EN.test(t)) return false;
  return ODD_LETTER.test(t) || (t.length > 2 && (/^[\[/{\\]/.test(t) || /[\]/}\\]$/.test(t)));
}

/**
 * How much of the full height of its line a tightly drawn box around this text covers.
 * Some readers box each word tightly ("ore" is half as tall as "play"), others give every
 * word the height of its line.
 */
function glyphShare(t: string): number {
  if (/[가-힣ㄱ-ㆎ]/.test(t)) return 1;
  const up = /[bdfhijkltA-Z0-9(\[]/.test(t);
  const down = /[gjpqy,;()\[\]]/.test(t);
  return up && down ? 1 : up || down ? 0.8 : 0.56;
}

/** How wide a letter is printed, in letter heights: Korean letters are square, Latin ones about half. */
const letterWidth = (ch: string) => (/[가-힣ㄱ-ㆎ一-鿿！-～]/.test(ch) ? 1 : /[A-Z]/.test(ch) ? 0.68 : /[a-z0-9]/.test(ch) ? 0.52 : 0.32);
const textWidth = (t: string) => [...t].reduce((n, ch) => n + letterWidth(ch), 0);
const SPACE = 0.3;

/** Places that can be trusted: the words follow each other along the line, and they are not all the whole line. */
function placed(l: PageLine, words: PageToken[]): boolean {
  if (words.length < 2) return true;
  if (words.every((w) => w.w > l.w * 0.9)) return false;
  let back = 0;
  for (let i = 1; i < words.length; i++) if (words[i].x < words[i - 1].x + words[i - 1].w * 0.5) back++;
  return back <= (words.length - 1) * 0.3;
}

const CUT = '\u0001';
const cutAll = (parts: string[], at: RegExp, by: string) => parts.flatMap((p) => p.replace(at, by).split(CUT)).filter(Boolean);

/**
 * A word as the reader gives it, taken apart where marks are stuck to it: "1.abandon",
 * "abandon[əbǽndən]버리다", "abandon:버리다", "v.버리다", "abandon★★". A comma is left alone:
 * "DNA, 유전 물질" is a meaning.
 * `fresh`: nothing Korean came before it on the line, so it can still be the word itself.
 */
function unglue(t: string, fresh: boolean): string[] {
  // Quotes around a word or a phrase: "abandon", "look forward to".
  const s = t.replace(/^["“‘`]+(?=[A-Za-z])/, '').replace(/(?<=[A-Za-z])["”`]+$/, '');
  // A number or a mark in front: "1.abandon", "1)abandon", "(1)abandon", "①abandon", "□abandon", "1.버리다".
  let parts = cutAll([s], /^(\(?\d{1,4}[.)]|[①-⑳❶-❿]|[□☐■▢☑✓✔•·*▶▷※★☆]+)(?=[A-Za-z~(가-힣])/, `$1${CUT}`);
  // Marks after the word: "abandon★★★".
  parts = cutAll(parts, /(?<=[A-Za-z])([★☆*✓✔●○■□]+)$/, `${CUT}$1`);
  // Pronunciation or a part of speech in brackets right after it: "abandon[əbǽndən]", "abandon(v)".
  parts = cutAll(parts, /(?<=[A-Za-z]{2})(?=\[)/, CUT);
  parts = cutAll(parts, /(?<=[A-Za-z]{2})(?=\((?:[^)]*[^\x00-\x7F][^)]*|n|v|a(?:dj|dv)?|prep|conj|pron|vt|vi)\.?\))/i, CUT);
  // And what follows the brackets: "[əbǽndən]버리다", "[동]버리다", "(v)버리다".
  parts = cutAll(parts, /^([[(【〔<][^\])】〕>]*[\])】〕>])(?=[가-힣A-Za-z~])/, `$1${CUT}`);
  // A sign between the word and its meaning: "abandon:버리다", "abandon-버리다", "abandon=버리다", "abandon|버리다".
  if (fresh) parts = cutAll(parts, /^([A-Za-z][A-Za-z'’-]*[A-Za-z])([:=|–—→·-])(?=[가-힣(~[①-⑳ⓐ-ⓩ])/, `$1${CUT}$2${CUT}`);
  // Nothing between them at all: "abandon버리다", "v.버리다", "ⓥ버리다".
  if (fresh) parts = cutAll(parts, /^((?:[a-z]{3,}|[A-Z][a-z]{2,})(?=[가-힣])|[a-z]{2,}(?=~[가-힣])|(?:[a-z]{1,4}\.|[ⓐ-ⓩⒶ-Ⓩ]+)(?=[가-힣~(]))/, `$1${CUT}`);
  return parts;
}

/** The tokens of each line, in units of the page height, so distances mean the same both ways. */
function tokensOf(page: Page): { toks: Tok[]; c: number; text: string }[] {
  const aspect = page.width > 0 && page.height > 0 ? page.width / page.height : 0.7;
  return page.lines
    .filter((l) => l.text.trim() && l.h > 0)
    .map((l) => {
      let words = l.words?.filter((w) => w.t.trim());
      if (!words?.length || !placed(l, words)) {
        // No place per word (or the same place for all of them): spread them along the line
        // by how wide they are printed.
        const parts = l.text.split(/\s+/).filter(Boolean);
        const whole = parts.reduce((n, p) => n + textWidth(p), 0) + SPACE * Math.max(0, parts.length - 1);
        let at = 0;
        words = parts.map((t) => {
          const x = l.x + (l.w * at) / Math.max(0.1, whole);
          at += textWidth(t) + SPACE;
          return { t, x, w: (l.w * textWidth(t)) / Math.max(0.1, whole) };
        });
      }
      const toks: Tok[] = [];
      let fresh = true;
      words.forEach((w) => {
        const parts = unglue(w.t, fresh);
        if (HANGUL.test(w.t)) fresh = false;
        const whole = parts.reduce((n, p) => n + textWidth(p), 0) || 1;
        let at = 0;
        for (const t of parts) {
          const x = w.x + (w.w * at) / whole;
          at += textWidth(t);
          toks.push({ t, x0: x * aspect, x1: (w.x + (w.w * at) / whole) * aspect, yc: (w.y ?? l.y) + (w.h ?? l.h) / 2, h: w.h ?? l.h });
        }
      });
      return { c: l.c ?? 1, text: l.text, toks };
    });
}

/**
 * Whether the reader boxes each word tightly: "more" comes out shorter than "mile", and
 * "mile" shorter than "play", printed at the same size. Told from the lines that hold
 * nothing but a word, which a list prints at one size: either all are equally tall, or their
 * height follows their letters.
 */
function isTight(lines: { toks: Tok[] }[]): boolean {
  const seen: { share: number; h: number }[] = [];
  const ratios: number[] = [];
  for (const l of lines) {
    if (l.toks.length <= 3 && l.toks.every((t) => /^[A-Za-z]{2,}$/.test(t.t))) {
      for (const t of l.toks) seen.push({ share: glyphShare(t.t), h: t.h });
      continue;
    }
    // A line with more on it: plain words against tall words and Korean.
    const flat = l.toks.filter((t) => /^[a-z]{2,}$/.test(t.t) && glyphShare(t.t) < 0.6).map((t) => t.h);
    const tall = l.toks.filter((t) => (/^[A-Za-z]{2,}$/.test(t.t) && glyphShare(t.t) >= 0.8) || /^[가-힣]{2,}$/.test(t.t)).map((t) => t.h);
    if (flat.length && tall.length) ratios.push(median(flat) / median(tall));
  }
  if (seen.length >= 8 && new Set(seen.map((x) => x.share)).size >= 2) {
    const mid = median(seen.map((x) => x.h));
    const unit = median(seen.map((x) => x.h / x.share));
    const even = seen.reduce((n, x) => n + Math.abs(x.h - mid), 0);
    const byLetters = seen.reduce((n, x) => n + Math.abs(x.h - unit * x.share), 0);
    return even / seen.length > mid * 0.04 && byLetters < even * 0.75;
  }
  return ratios.length >= 3 && median(ratios) < 0.78;
}

/**
 * The turn of the page in the photo, in radians: the angle at which the words fall into the
 * fewest, fullest rows. A page turned by 2 degrees moves the end of a line a whole row down.
 */
function skewOf(marks: { along: number; across: number }[], em: number): number {
  let best = 0;
  let bestScore = -1;
  for (let deg = -7; deg <= 7; deg += 0.25) {
    const slope = Math.tan((deg * Math.PI) / 180);
    const rows = new Map<number, number>();
    for (const p of marks) {
      const bin = Math.round((p.across - p.along * slope) / (em / 2));
      rows.set(bin, (rows.get(bin) ?? 0) + 1);
    }
    let score = 0;
    for (const n of rows.values()) score += n * n;
    // Among equals the smaller turn wins.
    if (score > bestScore || (score === bestScore && Math.abs(deg) < Math.abs(best))) {
      best = deg;
      bestScore = score;
    }
  }
  return (best * Math.PI) / 180;
}

function cellOf(toks: Tok[], kind: Cell['kind'], c: number): Cell {
  return {
    toks,
    kind,
    c,
    text: toks.map((t) => t.t).join(' '),
    x0: Math.min(...toks.map((t) => t.x0)),
    x1: Math.max(...toks.map((t) => t.x1)),
    yc: median(toks.map((t) => t.yc)),
    h: median(toks.map((t) => t.h)),
  };
}

/** An example sentence, or its translation. */
function sentenceLike(toks: Tok[]): boolean {
  const text = toks.map((t) => t.t).join(' ');
  const ends = /[.?!]["'”’)]?$/.test(text) && !/(\.\.|…)$/.test(text);
  if (!HANGUL.test(text)) {
    if (toks.length >= 4 && ends) return true;
    // "be on the verge of ~ing", "not only A but also B": long, but a phrase to learn, which
    // shows by what it leaves open. "abandon the plan to build a new road" is an example.
    const phrase = toks.length <= 9 && /^[a-z(~]/.test(toks[0].t) && !toks.some((t) => /[,;:]$/.test(t.t)) && toks.some((t, i) => OPEN.test(t.t) || (i === toks.length - 1 && /^(do|doing|be|V)$/.test(t.t)));
    return toks.length >= 6 && !phrase;
  }
  return toks.length >= 4 && (ends || /(요|니다|었다|았다|였다|했다)$/.test(text));
}

/** A part of speech after a headword: "abandon v. 버리다", "abandon v 버리다". Not the "a" of "have a look". */
function posAt(toks: Tok[], i: number): boolean {
  const t = toks[i].t;
  if (!POS_EN.test(t)) return false;
  const next = toks[i + 1]?.t;
  return /[.:\])>]$/.test(t) || next === undefined || HANGUL.test(next) || POS_EN.test(next) || SENSE_NO.test(next);
}

/** Where a new headword starts inside Korean text: "버리다 ability 능력". -1 when none does. */
function wordStart(toks: Tok[], from: number): number {
  let depth = 0;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i].t;
    if (i >= from && depth === 0 && /^[a-z][a-z'’-]+$/.test(t) && !POS_EN.test(t) && HANGUL.test(toks[i - 1]?.t ?? '')) return i;
    depth += (t.match(/[(\[]/g)?.length ?? 0) - (t.match(/[)\]]/g)?.length ?? 0);
    if (depth < 0) depth = 0;
  }
  return -1;
}

/** Turns one run of tokens between two column gaps into cells: a word, its meaning, a sentence. */
function parseRun(run: Tok[], c: number, out: Cell[]): void {
  const lead = run[0]?.x0;
  let toks = run;
  while (toks.length > 1 && (INDEX.test(toks[0].t) || isNoise(toks[0].t) || (BOX.test(toks[0].t) && (WORD_TOKEN.test(toks[1].t) || HANGUL.test(toks[1].t))))) toks = toks.slice(1);
  // The rule of a table read as a letter, after the text.
  while (toks.length > 1 && /^[|Il¦!]$/.test(toks[toks.length - 1].t)) toks = toks.slice(0, -1);
  if (toks.length === 0 || (toks.length === 1 && (INDEX.test(toks[0].t) || isNoise(toks[0].t)))) return;

  let n = 0;
  while (n < toks.length && ((WORD_TOKEN.test(toks[n].t) && !posAt(toks, n)) || (n > 0 && ANY_WORDS.test(toks[n].t) && toks.slice(0, n).some((t) => t.t.includes('~'))))) n++;
  // "look forward to: ~을 고대하다": the colon ends the word.
  const colon = toks[n] && /^(.+)[:：]$/.exec(toks[n].t);
  if (colon && WORD_TOKEN.test(colon[1]) && !POS_EN.test(toks[n].t)) {
    toks = [...toks.slice(0, n), { ...toks[n], t: colon[1] }, ...toks.slice(n + 1)];
    n++;
  }
  const rest = toks.slice(n);
  const korean = rest.some((t) => HANGUL.test(t.t));

  if (n === 0) {
    if (!korean) {
      if (toks.some((t) => /[A-Za-z]{2}/.test(t.t))) out.push(cellOf(toks, 'other', c));
      return;
    }
    const at = wordStart(toks, 1);
    if (at > 0) {
      const before = toks.slice(0, at);
      const label = before.length === 1 && LABELS.has(before[0].t.replace(/[^가-힣]/g, ''));
      if (label) {
        // "파 abandonment n. 포기": a related word of the entry, not an entry.
        out.push(cellOf(toks, 'other', c));
        return;
      }
      out.push(cellOf(before, sentenceLike(before) ? 'sentence' : 'meaning', c));
      parseRun(toks.slice(at), c, out);
      return;
    }
    out.push(cellOf(toks, sentenceLike(toks) ? 'sentence' : 'meaning', c));
    return;
  }

  // "drown drown": the word and its pronunciation read alike.
  const twice = n === 2 && toks[0].t.toLowerCase() === toks[1].t.toLowerCase();
  const head = toks.slice(0, twice ? 1 : n);
  const plain = head.map((t) => t.t).join(' ');
  const wordy = head.length <= 9 && plain.replace(/[^A-Za-z]/g, '').length >= 2 && !(head.length >= 3 && /[.?!]$/.test(plain) && !/(\.\.|…)$/.test(plain));
  if (!korean) {
    // English only. What follows a word here is a part of speech or a number.
    const bare = rest.every((t) => POS_EN.test(t.t) || INDEX.test(t.t) || isNoise(t.t));
    if (!toks.some((t) => /[A-Za-z]{2}|^[A-Za-z](\.[A-Za-z])+\.?$/.test(t.t))) return;
    out.push({ ...cellOf(bare ? head : toks, sentenceLike(toks) ? 'sentence' : bare && wordy ? 'word' : 'other', c), lead });
    return;
  }
  if (!wordy || sentenceLike(head)) {
    // A stray letter in front of a meaning, or a sentence with its translation.
    if (head.length === 1) parseRun(rest, c, out);
    else out.push(cellOf(toks, 'sentence', c));
    return;
  }
  const word = { ...cellOf(head, 'word', c), lead };
  out.push(word);
  const at = wordStart(rest, 1);
  const tail = at > 0 ? rest.slice(0, at) : rest;
  out.push({ ...cellOf(tail, 'meaning', c), owner: word });
  if (at > 0) parseRun(rest.slice(at), c, out);
}

/** The cells of one line: split at the wide gaps (columns), pronunciation taken out. */
function cellsOfLine(line: Tok[], c: number, unbracketed: Set<Tok>): Cell[] {
  const toks = [...line].sort((a, b) => a.x0 - b.x0);
  const lh = Math.max(0, ...toks.map((t) => t.h));
  // "[əbǽn dən]" read as several tokens: everything up to the closing bracket goes.
  const spoken = new Set<Tok>();
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i].t;
    if (/^[\[/]/.test(t) && !HANGUL.test(t) && !POS_EN.test(t) && !/[\]/]$/.test(t.slice(1))) {
      const end = toks.findIndex((o, j) => j > i && j <= i + 6 && /[\]/]$/.test(o.t));
      if (end > 0 && !toks.slice(i, end + 1).some((o) => HANGUL.test(o.t))) {
        for (let j = i; j <= end; j++) spoken.add(toks[j]);
        i = end;
        continue;
      }
    }
    // "(= give up)", "(↔ keep)": a related word in brackets.
    if (RELATED_OPEN.test(t)) {
      const end = toks.findIndex((o, j) => j >= i && j <= i + 6 && /[)\]]$/.test(o.t));
      if (end >= 0 && !toks.slice(i, end + 1).some((o) => HANGUL.test(o.t))) {
        for (let j = i; j <= end; j++) spoken.add(toks[j]);
        i = end;
        continue;
      }
    }
    if (isPhonetic(t) || unbracketed.has(toks[i])) spoken.add(toks[i]);
  }
  const runs: { toks: Tok[]; related: boolean }[] = [];
  let related = false;
  let fresh = true;
  // Where the text before this token ended, pronunciation included: taking it out leaves no gap.
  let end = -Infinity;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    const last = runs[runs.length - 1];
    const gap = t.x0 - end > lh * 1.1;
    end = t.x1;
    if (spoken.has(t)) continue;
    if (gap) related = false;
    if (RELATED.test(t.t)) {
      // "abandon = give up" names a related word; "abandon = 버리다" is the word and its meaning.
      const next = toks.slice(i + 1).find((o) => !spoken.has(o) && !POS_EN.test(o.t) && !isNoise(o.t));
      related = !(next && HANGUL.test(next.t));
      fresh = true;
      continue;
    }
    if (ANY_WORDS.test(t.t) && !fresh && !gap && last?.toks.some((o) => o.t.includes('~'))) {
      // "so ~ that ...": part of the phrase.
      last.toks.push(t);
      continue;
    }
    if (isNoise(t.t)) {
      // A dotted leader or a blank to write on separates two cells.
      fresh = true;
      continue;
    }
    if (fresh || gap || !last) runs.push({ toks: [t], related });
    else last.toks.push(t);
    fresh = false;
  }
  const out: Cell[] = [];
  for (const r of runs) {
    if (r.related) out.push(cellOf(r.toks, 'other', c));
    else parseRun(r.toks, c, out);
  }
  return out;
}

/** A meaning as it should be saved: no part of speech in front, senses joined with commas. */
export function cleanMeaning(raw: string): string {
  let toks = raw
    .replace(/[\[/][^\]/가-힣]{2,}[\]/]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const pos = (t: string) => POS_EN.test(t) || POS_KO.test(t) || POS_KO_MARKED.test(t) || POS_CIRCLED.test(t);
  while (toks.length > 1 && (pos(toks[0]) || isNoise(toks[0]))) toks = toks.slice(1);
  let text = '';
  for (const t of toks) {
    if (SENSE_NO.test(t) || POS_CIRCLED.test(t) || (POS_EN.test(t) && /[.\])>]$/.test(t))) {
      // The next sense: a comma, unless the book already put one.
      if (text) text = text.replace(/[,;]?\s*$/, ', ');
      continue;
    }
    if (isPhonetic(t)) continue;
    text += (text && !text.endsWith(', ') ? ' ' : '') + t;
  }
  text = text
    .replace(/\s+/g, ' ')
    .replace(/^[,;:.\s]+|[,;:\s]+$/g, '')
    .trim();
  // "abandon (버리다, 포기하다)": the whole meaning in one pair of brackets.
  const whole = /^[(\[]([^()\[\]]*)[)\]]$/.exec(text);
  return whole && HANGUL.test(whole[1]) ? whole[1].trim() : text;
}

/** A word as it should be saved: "abandon," -> "abandon". */
export function cleanWord(raw: string): string {
  return raw
    .replace(/[’]/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/^[^A-Za-z~(-]+|^-(?![A-Za-z])/g, '')
    // "so ~ that ..." and "U.S." end as they are written.
    .replace(/(\s(?:\.{2,3}|…)|\b(?:[A-Za-z]\.){2,})?[^A-Za-z)~]*$/, '$1')
    .trim();
}

/** On the same printed line. */
const level = (a: Cell, b: Cell) => Math.abs(a.yc - b.yc) < 0.55 * Math.max(a.h, b.h);
const overlap = (a: Cell, b: Cell) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
const gapBelow = (up: Cell, down: Cell) => down.yc - down.h / 2 - (up.yc + up.h / 2);
/** On the line right under: lower by at least half a line, with less than a line of space between. */
const rightUnder = (up: Cell, down: Cell) => down.yc - up.yc > Math.min(up.h, down.h) * 0.5 && gapBelow(up, down) < Math.max(up.h, down.h) * 0.9;
/** The next line of the same text: right under it, starting where it or its entry starts. */
function runsOn(up: Cell, down: Cell, em: number): boolean {
  if (!rightUnder(up, down)) return false;
  const starts = [up.x0, up.owner?.x0, up.owner?.lead].filter((x): x is number => x !== undefined);
  return starts.some((x) => Math.abs(x - down.x0) < em * 1.2);
}

interface Entry {
  word: Cell;
  meanings: Cell[];
}

/** Words beside their meanings (lists, tables, word books): which meaning lines go with which word. */
function pairBeside(heads: Cell[], cells: Cell[], em: number, give: (m: Cell, to: Cell) => void): void {
  // Columns of headwords: words above one another.
  const cols: Cell[][] = [];
  for (const h of heads) {
    const hit = cols.filter((col) => col.some((o) => overlap(o, h) > 0));
    const merged = [h, ...hit.flat()];
    for (const col of hit) cols.splice(cols.indexOf(col), 1);
    cols.push(merged);
  }
  for (const col of cols) col.sort((a, b) => a.yc - b.yc);
  const isHead = new Set(heads);
  // Each other cell belongs to the nearest column that starts at or left of it.
  const zones = new Map<Cell[], Cell[]>(cols.map((col) => [col, []]));
  for (const z of cells) {
    if (isHead.has(z)) continue;
    let best: { col: Cell[]; x: number } | undefined;
    for (const col of cols) {
      for (const h of col) {
        if ((h.lead ?? h.x0) <= z.x0 + em * 0.5 && Math.abs(h.yc - z.yc) < em * 7 && (!best || h.x0 > best.x)) best = { col, x: h.x0 };
      }
    }
    if (best) zones.get(best.col)?.push(z);
  }

  for (const col of cols) {
    const zone = (zones.get(col) ?? []).sort((a, b) => a.yc - b.yc);
    // Between two headwords the entry ends at the widest gap between lines. At equal gaps
    // the later one: lines continue downward more often than they start above their word.
    const cuts: number[] = [];
    for (let j = 0; j + 1 < col.length; j++) {
      const a = col[j];
      const b = col[j + 1];
      const between = zone.filter((z) => z.yc > a.yc - a.h * 0.45 && z.yc < b.yc + b.h * 0.45);
      let cut = (a.yc + b.yc) / 2;
      let widest = -Infinity;
      const tryGap = (gap: number, at: number) => {
        if (gap > 0 && gap >= widest * 0.88) {
          if (gap > widest) widest = gap;
          cut = at;
        }
      };
      if (between.length > 0) {
        const first = between[0];
        const last = between[between.length - 1];
        const top = first.yc - first.h / 2 - (a.yc + a.h / 2);
        tryGap(top, (a.yc + a.h / 2 + first.yc - first.h / 2) / 2);
        for (let i = 0; i + 1 < between.length; i++) {
          const g = gapBelow(between[i], between[i + 1]);
          tryGap(g, (between[i].yc + between[i].h / 2 + between[i + 1].yc - between[i + 1].h / 2) / 2);
        }
        const bottom = b.yc - b.h / 2 - (last.yc + last.h / 2);
        tryGap(bottom, (last.yc + last.h / 2 + b.yc - b.h / 2) / 2);
      }
      cuts.push(cut);
    }
    const ups = cuts.map((cut, j) => col[j + 1].yc - cut);
    const downs = cuts.map((cut, j) => cut - col[j].yc);
    const up = ups.length ? Math.min(median(ups), em * 2.4) : em * 1.3;
    const down = downs.length ? Math.min(Math.max(median(downs), em), em * 4) : em * 2;
    const bounds = [col[0].yc - up, ...cuts, col[col.length - 1].yc + down];

    const given: Cell[] = zone.filter((z) => z.owner && isHead.has(z.owner));
    for (const z of zone) {
      if (z.kind !== 'meaning' || z.owner) continue;
      // The translation of an example, right under it.
      const upper = zone.filter((o) => o !== z && o.kind !== 'meaning' && !HANGUL.test(o.text) && rightUnder(o, z) && Math.abs(o.x0 - z.x0) < em * 1.2);
      if (upper.length > 0) continue;
      let j = -1;
      for (let i = 0; i < col.length; i++) if (z.yc > bounds[i] && z.yc <= bounds[i + 1]) j = i;
      let to: Cell | undefined = j >= 0 ? col[j] : undefined;
      if (!to) {
        // Past the last entry: a meaning that runs on under its own first lines.
        const above = given.filter((o) => runsOn(o, z, em));
        to = above[above.length - 1]?.owner;
      }
      if (!to) continue;
      give(z, to);
      given.push(z);
    }
  }
}

/** Words above their meanings (cards, stacked lists). */
function pairBelow(heads: Cell[], cells: Cell[], em: number, under: (w: Cell, m: Cell) => boolean, give: (m: Cell, to: Cell) => void): void {
  const given: Cell[] = [];
  const meanings = cells.filter((c) => c.kind === 'meaning' && !c.owner).sort((a, b) => a.yc - b.yc);
  for (const m of meanings) {
    let to: Cell | undefined;
    let near = Infinity;
    for (const w of heads) {
      const dy = m.yc - w.yc;
      if (under(w, m) && dy < near) {
        near = dy;
        to = w;
      }
    }
    // Or a second line of a meaning already given.
    const above = given.filter((o) => runsOn(o, m, em) || (rightUnder(o, m) && overlap(o, m) > 0));
    const more = above[above.length - 1];
    if (more && (!to || m.yc - more.yc < near)) to = more.owner;
    if (!to) continue;
    give(m, to);
    given.push(m);
  }
}

interface Read {
  title?: string;
  entries: { word: string; meaning: string; c: number; odd: boolean }[];
}

/** Words and meanings of one page, in reading order. */
function readPage(page: Page): Read {
  const lines = tokensOf(page);
  if (isTight(lines)) for (const l of lines) for (const t of l.toks) t.h /= glyphShare(t.t);
  const all = lines.flatMap((l) => l.toks);
  const em = median(all.map((t) => t.h));
  if (all.length === 0 || em <= 0) return { entries: [] };

  // Straighten the page.
  const turn = skewOf(
    all.map((t) => ({ along: (t.x0 + t.x1) / 2, across: t.yc })),
    em,
  );
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  for (const t of all) {
    const xc = (t.x0 + t.x1) / 2;
    const half = (t.x1 - t.x0) / 2;
    const x = xc * cos + t.yc * sin;
    t.yc = -xc * sin + t.yc * cos;
    t.x0 = x - half;
    t.x1 = x + half;
  }
  // A photo taken from the side leans the columns too: the same, on where the lines start.
  const starts = lines.filter((l) => l.toks.length > 0).map((l) => l.toks.reduce((a, b) => (b.x0 < a.x0 ? b : a)));
  const lean = Math.tan(
    skewOf(
      starts.map((t) => ({ along: t.yc, across: t.x0 })),
      em,
    ),
  );
  for (const t of all) {
    t.x0 -= t.yc * lean;
    t.x1 -= t.yc * lean;
  }

  const odd = new Set((page.odd ?? []).map((w) => w.toLowerCase()));
  const isOdd = (w: Cell) => w.toks.every((t) => odd.has(t.t.replace(/[^A-Za-z]/g, '').toLowerCase()));
  // "abandon abaendan 버리다": pronunciation that lost its brackets, right after its word.
  // Whatever line the reader put it on.
  const unbracketed = new Set<Tok>();
  if (odd.size > 0) {
    const letters = (t: Tok) => t.t.replace(/[^A-Za-z]/g, '').toLowerCase();
    for (const t of all) {
      if (!odd.has(letters(t))) continue;
      const before = all.filter((o) => o !== t && o.x1 <= t.x0 + em * 0.2 && t.x0 - o.x1 < Math.max(t.h, o.h) * 1.1 && Math.abs(o.yc - t.yc) < Math.max(t.h, o.h) * 0.5);
      const prev = before.sort((a, b) => b.x1 - a.x1)[0];
      if (prev && WORD_TOKEN.test(prev.t) && !isPhonetic(prev.t) && !odd.has(letters(prev))) unbracketed.add(t);
      // Or in small print right under it.
      const over = all.some((o) => o !== t && o.h > t.h * 1.2 && Math.abs(o.x0 - t.x0) < em && t.yc - o.yc > t.h * 0.5 && t.yc - t.h / 2 - (o.yc + o.h / 2) < o.h * 0.9 && WORD_TOKEN.test(o.t) && !odd.has(letters(o)));
      if (over) unbracketed.add(t);
    }
  }
  let title: string | undefined;
  let cells: Cell[] = [];
  for (const l of lines) {
    const m = TITLE.exec(l.text);
    if (m && l.toks.length <= 8) {
      // "Day 12 단어 시험": the name of the page, not an entry.
      title ??= `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} ${Number(m[2])}`;
      continue;
    }
    cells.push(...cellsOfLine(l.toks, l.c, unbracketed));
  }

  // The second line of an example sentence is part of the sentence.
  cells.sort((a, b) => a.yc - b.yc || a.x0 - b.x0);
  for (const c of cells) {
    if (c.kind === 'sentence' || c.owner || HANGUL.test(c.text)) continue;
    const above = cells.find((s) => s.kind === 'sentence' && !HANGUL.test(s.text) && rightUnder(s, c) && Math.abs(s.x0 - c.x0) < em * 1.2 && c.h < s.h * 1.25 && c.h > s.h * 0.8);
    if (above && !cells.some((m) => m.owner === c)) c.kind = 'sentence';
  }

  const words = () => cells.filter((c) => c.kind === 'word');
  const free = () => cells.filter((c) => c.kind === 'meaning' && !c.owner);
  const tailed = new Set(cells.filter((c) => c.owner).map((c) => c.owner));
  /** Has its meaning beside it on the same line. */
  const beside = (w: Cell, side: 1 | -1) =>
    free().some((m) => level(w, m) && (side === 1 ? m.x0 >= w.x1 - em * 0.3 : m.x1 <= w.x0 + em * 0.3) && !words().some((o) => o !== w && level(o, m) && (side === 1 ? o.x0 > w.x0 && o.x0 < m.x0 : o.x0 < w.x0 && o.x0 > m.x0)));

  // Meaning first, word second ("버리다  abandon"): read the page mirrored.
  const right = words().filter((w) => tailed.has(w) || beside(w, 1)).length;
  const left = words().filter((w) => !tailed.has(w) && !beside(w, 1) && beside(w, -1)).length;
  if (left >= 3 && left > right * 1.5) {
    const flip = (c: { x0: number; x1: number }) => {
      const x0 = -c.x1;
      c.x1 = -c.x0;
      c.x0 = x0;
    };
    for (const c of cells) {
      flip(c);
      c.lead = undefined;
    }
    for (const t of all) flip(t);
  }

  const under = (w: Cell, m: Cell) => {
    const dy = m.yc - w.yc;
    if (dy < Math.min(w.h, m.h) * 0.5 || dy > Math.max(w.h, m.h) * 2.6) return false;
    const lined = m.x0 - w.x0 > -em && m.x0 - w.x0 < em * 3 && m.x0 < w.x1;
    const centred = Math.abs((m.x0 + m.x1) / 2 - (w.x0 + w.x1) / 2) < em * 0.6 + Math.max(w.x1 - w.x0, m.x1 - m.x0) * 0.2;
    return lined || centred;
  };
  const own = new Set(words().filter((w) => tailed.has(w) || beside(w, 1)));
  const below = new Set(words().filter((w) => !own.has(w) && free().some((m) => under(w, m))));
  const stacked = below.size > own.size;

  // Headwords are the big words of the page: related words and examples are printed smaller.
  // Only where the sizes fall into two clear groups; a page of one size keeps every word.
  const sizes = words()
    .filter((w) => w.text.replace(/[^A-Za-z]/g, '').length >= 3)
    .map((w) => w.h)
    .sort((a, b) => a - b);
  const few = Math.max(3, Math.ceil(sizes.length * 0.15));
  let least = 0;
  let step = 1.25;
  for (let i = few; i <= sizes.length - few; i++) {
    if (sizes[i] / sizes[i - 1] >= step) {
      step = sizes[i] / sizes[i - 1];
      least = (sizes[i] + sizes[i - 1]) / 2;
    }
  }
  const fits = (w: Cell) => w.h >= least;
  const ref = median(words().filter(fits).map((w) => w.h));
  const fitting = words().filter(fits);
  const paired = !stacked && fitting.filter((w) => own.has(w)).length >= Math.max(2, fitting.length * 0.5);
  let heads = words().filter((w) => {
    if (!fits(w)) return false;
    if (!paired || own.has(w)) return true;
    // A word whose meaning was not read, in line with the others.
    return [...own].some((o) => fits(o) && (Math.abs((o.lead ?? o.x0) - (w.lead ?? w.x0)) < em * 0.8 || Math.abs(o.x0 - w.x0) < em * 0.8 || Math.abs(o.x0 + o.x1 - w.x0 - w.x1) < em * 0.8));
  });
  // The words of a page stand in line: down a column, or centred in the columns of a grid.
  // What stands alone is a stray mark read as letters.
  if (heads.length >= 6) {
    const near = (a: number, b: number) => Math.abs(a - b) < em * 0.8;
    const inLine = (w: Cell) => own.has(w) || heads.filter((o) => o !== w && (near(o.lead ?? o.x0, w.lead ?? w.x0) || near(o.x0, w.x0) || near((o.x0 + o.x1) / 2, (w.x0 + w.x1) / 2))).length >= 2;
    heads = heads.filter(inLine);
  }
  // "No. Word Meaning": the names of the columns read as one line.
  heads = heads.filter((w) => !(w.toks.length >= 2 && w.toks.every((t) => HEAD_EN.has(t.t.replace(/[^A-Za-z]/g, '').toLowerCase()))));
  // Column heads ("Word", "Meaning") and the big line on top.
  const top = Math.min(...heads.filter((w) => own.has(w) || below.has(w)).map((w) => w.yc), Infinity);
  heads = heads.filter((w) => {
    if (own.has(w) || below.has(w)) return !(w.h > ref * 1.45 && w.yc <= top);
    const first = !heads.some((o) => o !== w && o.yc < w.yc - em * 0.5 && overlap(o, w) > 0);
    return !(first && (HEAD_EN.has(w.text.toLowerCase().replace(/[^a-z]/g, '')) || w.h > ref * 1.45));
  });
  if (heads.length === 0) return { title, entries: [] };
  const firstY = Math.min(...heads.map((w) => w.yc));
  cells = cells.filter((c) => !(c.kind === 'meaning' && !c.owner && c.yc < firstY - em * 0.5 && HEAD_KO.has(c.text.replace(/[^가-힣]/g, ''))));

  const entries = new Map<Cell, Entry>(heads.map((w) => [w, { word: w, meanings: [] }]));
  for (const c of cells) if (c.owner) entries.get(c.owner)?.meanings.push(c);
  const give = (m: Cell, to: Cell) => {
    m.owner = to;
    entries.get(to)?.meanings.push(m);
  };
  if (stacked) pairBelow(heads, cells, em, under, give);
  else pairBeside(heads, cells, em, give);

  // On a page of words with meanings, a word without one that stands out of line with the
  // others is not an entry: a piece of an example, a label.
  const full = [...entries.values()].filter((e) => e.meanings.length > 0).map((e) => e.word);
  if (full.length >= 3 && full.length >= entries.size * 0.6) {
    const inLine = (w: Cell) => full.filter((o) => Math.abs((o.lead ?? o.x0) - (w.lead ?? w.x0)) < em * 0.8 || Math.abs(o.x0 + o.x1 - w.x0 - w.x1) < em * 1.6).length >= 2;
    for (const [w, e] of entries) if (e.meanings.length === 0 && (!inLine(w) || isOdd(w))) entries.delete(w);
  }

  // Reading order: lists go down each column; cards, and words that follow each other along
  // the lines ("abandon 버리다 / ability 능력 / …"), go along each row.
  const order = [...entries.values()];
  const lefts = order.map((e) => e.word.lead ?? e.word.x0);
  const columns = lefts.filter((x, i) => lefts.some((o, j) => j !== i && Math.abs(o - x) < em * 0.8)).length >= order.length * 0.7;
  if (stacked || !columns) {
    order.sort((a, b) => (Math.abs(a.word.yc - b.word.yc) < em * 0.6 ? a.word.x0 - b.word.x0 : a.word.yc - b.word.yc));
  } else {
    const colOf = (w: Cell) => Math.min(...heads.filter((o) => overlap(o, w) > 0 || o === w).map((o) => o.x0));
    order.sort((a, b) => (Math.abs(colOf(a.word) - colOf(b.word)) > em ? colOf(a.word) - colOf(b.word) : a.word.yc - b.word.yc));
  }

  // "Abandon", "ABILITY": a page that writes every word with capitals means plain words.
  const single = order.filter((e) => e.word.toks.length === 1).map((e) => e.word.text);
  const capped = single.filter((w) => /^[A-Z]/.test(w)).length;
  const lower = single.length >= 5 && capped >= single.length * 0.7;
  return {
    title,
    entries: order.map((e) => {
      const word = cleanWord(e.word.text);
      const parts = e.meanings.sort((a, b) => a.yc - b.yc || a.x0 - b.x0).map((m) => m.text);
      const strange = e.word.toks.some((t) => odd.has(t.t.replace(/[^A-Za-z]/g, '').toLowerCase()));
      return { word: lower ? word.toLowerCase() : word, meaning: cleanMeaning(parts.join(' ')), c: Math.min(e.word.c, ...e.meanings.map((m) => m.c)), odd: strange };
    }),
  };
}

/** Below this the reader was guessing. */
const UNSURE = 0.45;

/**
 * Every word of the photographed pages, once each, in the order of the pages. A word with no
 * meaning on its page gets the one of the built-in word books (`meaningOf`), so a test sheet
 * with blanks to fill in works too.
 */
export function readPages(pages: Page[], meaningOf: (word: string) => string | undefined): PageWords {
  const out: Found[] = [];
  const at = new Map<string, number>();
  let title: string | undefined;
  for (const page of pages) {
    const read = readPage(page);
    title ??= read.title;
    for (const e of read.entries) {
      if (e.word.replace(/[^A-Za-z]/g, '').length < 2) continue;
      // A meaning that lost its Korean in reading is no meaning.
      const paged = HANGUL.test(e.meaning) ? e.meaning : '';
      const known = meaningOf(e.word);
      const meaning = paged || known || '';
      // A word no spelling check knows is fine when a built-in word book has it.
      const unsure = !meaning || e.c < UNSURE || (e.odd && known === undefined);
      const found: Found = { word: e.word, meaning, ...(unsure && { unsure: true }) };
      const key = e.word.toLowerCase();
      const seen = at.get(key);
      if (seen === undefined) {
        at.set(key, out.length);
        out.push(found);
      } else if (!out[seen].meaning && meaning) out[seen] = found;
    }
  }
  return { ...(title && { title }), words: out };
}
