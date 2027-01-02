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
  /**
   * The same page read a second time as English only. That reading loses the Korean but
   * spells English words better, so a word the first reading got wrong is taken from it.
   */
  english?: { lines: PageLine[]; odd?: string[] };
}

/** What the built-in word books and a dictionary know, for mending what the reader got wrong. */
export interface Lexicon {
  /** The meaning a built-in book gives a word. */
  meaningOf: (word: string) => string | undefined;
  /** The built-in words spelled almost like it (two letters apart at most), nearest first. */
  near?: (word: string) => string[];
  /** The built-in words that have this sense. */
  withSense?: (sense: string) => string[];
  /** Every word of the built-in books with its meaning, a word once for each meaning it has. */
  books?: () => readonly { word: string; meaning: string }[];
  /** Every sense of the built-in books with so many Korean letters, as the books write it. */
  sized?: (letters: number) => readonly string[];
  /** Whether Korean reads like Korean: false when two letters stand together that never do in the books ("민천대상자"). */
  plausible?: (korean: string) => boolean;
  /** The Korean letter the books have between these two runs of letters, when one stands out: "사" between "신입" and "원". */
  between?: (before: string, after: string) => string | undefined;
  /** The word as a built-in book writes it: "Monday" for "monday". */
  written?: (word: string) => string | undefined;
  /** How common an English word is, 0 for the most common; undefined when it is no word. */
  step?: (word: string) => number | undefined;
  /** The English words within `most` letters of it, nearest first, the more common first among equals. */
  spelled?: (word: string, most: number) => { word: string; apart: number; step: number }[];
}

export interface Found {
  word: string;
  /** Empty when the page had none and no built-in word book has the word. */
  meaning: string;
  /** Worth a look before saving: read with little confidence, or no meaning found. */
  unsure?: boolean;
  /** What the page seemed to say, where the meaning shown is the books' instead. */
  alt?: string;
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
/** A part of speech the reader got wrong: "D." for "n.", "adx." for "adv.", "m," for "n.". */
const POS_MISREAD = /^([A-Za-z][.,]|a[a-z%0-9]{1,3}[.,])$/;
const POS_KO = /^[\[(<【｜|]*[명동형부전접대감자타][\])>】｜|.:]*$/;
/** In brackets a part of speech can be any of the names word books use: "[숙]", "(자동)". */
const POS_KO_MARKED = /^[\[(<【]([명동형부전접대감자타숙구조수관복]|자동|타동|명사|동사|형용|형용사|부사|숙어|전치|전치사|접속|접속사|대명|대명사|감탄|감탄사|조동|조동사)[\])>】][.:]?$/;
const POS_CIRCLED = /^[ⓐ-ⓩⒶ-Ⓩ]+$/;
/** "1.", "2)", "①": the number of a sense inside a meaning. */
const SENSE_NO = /^(\d{1,2}[.)]|[①-⑳❶-❿])$/;
/** The number of an entry: "12", "012.", "(3)", "①". */
const INDEX = /^(\(?\d{1,4}[.):]?|[①-⑳❶-❿])$/;
/** The number of an entry with a digit read as a letter: "S" (5), "1s" (15), "lO" (10). */
const INDEX_MISREAD = /^([b-df-hj-np-wyzS]|[lI][lIO]|(?=[SsOolIABZTgq]*\d)(?=\d*[SsOolIABZTgq])[0-9SsOolIABZTgq]{2,3})[.)]?$/;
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
const TITLE = /^\W*(day|unit|lesson|chapter|part|week|step)\s*\.?\s*(\d{1,3}|[SOIl](?![A-Za-z]))(?!\d)/i;
/** A number read as a letter: "Lesson S" is "Lesson 5". */
const DIGIT: Record<string, string> = { S: '5', O: '0', I: '1', l: '1' };
/** A part of speech in Korean, stuck to the meaning: "명시" for "명 시". */
const POS_KO_STUCK = /^[명동형부전접대감](?=[가-힣(~])/;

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
  /** A word with a lone letter in front of it: a check box, or the label of a related word. */
  marked?: boolean;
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
  // "17language": the number of the entry ran into the word.
  parts = cutAll(parts, /^(\d{1,3})(?=[A-Za-z]{3,}$)/, `$1${CUT}`);
  // Marks after the word: "abandon★★★".
  parts = cutAll(parts, /(?<=[A-Za-z])([★☆*✓✔●○■□•·‧∙…]+)$/, `${CUT}$1`);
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
      // "n   applicant": a letter in the margin, read into the line of the word. The reader
      // stretches its box over the space between them; it is as wide as a letter.
      const first = words[0];
      if (words.length >= 2 && first.t.length <= 3 && !HANGUL.test(first.t)) {
        const others = words.slice(1).filter((w) => w.t.length >= 3 && !HANGUL.test(w.t));
        const unit = median(others.map((w) => w.w / textWidth(w.t)));
        if (others.length > 0 && first.w > unit * textWidth(first.t) * 2.2) {
          // A letter or a tick there is no part of the word; anything else ("=", "1.") keeps its meaning.
          const stray = /^([A-Za-z]{1,2}(\/[A-Za-z]{1,2})?[.,]?|["'*~•·^`]+)$/.test(first.t);
          words = stray ? words.slice(1) : [{ ...first, w: unit * textWidth(first.t) * 1.1 }, ...words.slice(1)];
        }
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
 * `toward`: where the turn is expected. A list of words beside their meanings falls into rows
 * just as well when turned the other way, each word in the row of the meaning above it; of two
 * such turns the one nearer to the expected one is taken.
 */
function skewOf(marks: { along: number; across: number }[], em: number, toward?: number): number {
  const tried: { deg: number; score: number }[] = [];
  for (let deg = -7; deg <= 7; deg += 0.25) {
    const slope = Math.tan((deg * Math.PI) / 180);
    const rows = new Map<number, number>();
    for (const p of marks) {
      const bin = Math.round((p.across - p.along * slope) / (em / 2));
      rows.set(bin, (rows.get(bin) ?? 0) + 1);
    }
    let score = 0;
    for (const n of rows.values()) score += n * n;
    tried.push({ deg, score });
  }
  // Among equals the smaller turn wins.
  let best = tried[0];
  for (const t of tried) if (t.score > best.score || (t.score === best.score && Math.abs(t.deg) < Math.abs(best.deg))) best = t;
  if (toward !== undefined) {
    const want = (toward * 180) / Math.PI;
    for (let i = 0; i < tried.length; i++) {
      const t = tried[i];
      const peak = t.score >= (tried[i - 1]?.score ?? 0) && t.score >= (tried[i + 1]?.score ?? 0);
      if (peak && t.score >= best.score * 0.9 && Math.abs(t.deg - best.deg) >= 1.5 && Math.abs(t.deg - want) + 1 < Math.abs(best.deg - want)) best = t;
    }
  }
  return (best.deg * Math.PI) / 180;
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
function posAt(toks: Tok[], i: number, odd: Set<string>): boolean {
  const t = toks[i].t;
  const next = toks[i + 1]?.t;
  // "adx. 제대로": no word, and it stands where a part of speech does.
  if (POS_MISREAD.test(t) && next !== undefined && HANGUL.test(next)) {
    const letters = t.replace(/[^A-Za-z]/g, '');
    if (letters.length === 1 || /[^A-Za-z.,]/.test(t) || odd.has(letters.toLowerCase())) return true;
  }
  if (!POS_EN.test(t)) return false;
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
function parseRun(run: Tok[], c: number, out: Cell[], odd: Set<string>, lone: Tok[]): void {
  const lead = run[0]?.x0;
  let toks = run;
  // "I chronology n. 연대순": a label or a check box read as a letter.
  const marked = run.length > 1 && !INDEX.test(run[0].t) && (BOX.test(run[0].t) || INDEX_MISREAD.test(run[0].t));
  // "① 근원 ② 출처": the number of a sense stays, to part the senses.
  const sense = (i: number) => /^[①-⑳❶-❿]$/.test(toks[i].t) && HANGUL.test(toks[i + 1]?.t ?? '');
  while (toks.length > 1 && !sense(0) && (INDEX.test(toks[0].t) || isNoise(toks[0].t) || ((BOX.test(toks[0].t) || INDEX_MISREAD.test(toks[0].t)) && (WORD_TOKEN.test(toks[1].t) || HANGUL.test(toks[1].t))))) toks = toks.slice(1);
  // The rule of a table read as a letter, after the text.
  while (toks.length > 1 && /^[|Il¦!]$/.test(toks[toks.length - 1].t)) toks = toks.slice(0, -1);
  if (toks.length === 0 || (toks.length === 1 && (INDEX.test(toks[0].t) || isNoise(toks[0].t)))) {
    // The number of an entry, in a column of its own.
    if (toks.length === 1 && INDEX.test(toks[0].t)) lone.push(toks[0]);
    return;
  }

  let n = 0;
  while (n < toks.length && ((WORD_TOKEN.test(toks[n].t) && !posAt(toks, n, odd)) || (n > 0 && ANY_WORDS.test(toks[n].t) && toks.slice(0, n).some((t) => t.t.includes('~'))))) n++;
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
      // "파 abandonment n. 포기", and the label read as another letter: "과 criticize v. 비판하다".
      const one = before.length === 1 ? before[0].t.replace(/[^가-힣]/g, '') : '';
      const label = LABELS.has(one) || (one.length === 1 && toks[at + 1] !== undefined && posAt(toks, at + 1, odd));
      if (label) {
        // "파 abandonment n. 포기": a related word of the entry, not an entry.
        out.push(cellOf(toks, 'other', c));
        return;
      }
      out.push(cellOf(before, sentenceLike(before) ? 'sentence' : 'meaning', c));
      parseRun(toks.slice(at), c, out, odd, lone);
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
    if (head.length === 1) parseRun(rest, c, out, odd, lone);
    else out.push(cellOf(toks, 'sentence', c));
    return;
  }
  const word = { ...cellOf(head, 'word', c), lead, ...(marked && { marked }) };
  out.push(word);
  const at = wordStart(rest, 1);
  const tail = at > 0 ? rest.slice(0, at) : rest;
  out.push({ ...cellOf(tail, 'meaning', c), owner: word });
  if (at > 0) parseRun(rest.slice(at), c, out, odd, lone);
}

/** The cells of one line: split at the wide gaps (columns), pronunciation taken out. */
function cellsOfLine(line: Tok[], c: number, unbracketed: Set<Tok>, odd: Set<string>, lone: Tok[]): Cell[] {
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
    const prev = toks[i - 1]?.t;
    // "pearl (pAr . 진주": pronunciation that lost its closing bracket.
    if (prev && WORD_TOKEN.test(prev) && /^[(\[][A-Za-z:]+$/.test(t) && !POS_EN.test(t) && toks.slice(i + 1).some((o) => HANGUL.test(o.t))) {
      spoken.add(toks[i]);
      // And the part of speech after it, read as a dot.
      if (toks[i + 1] && /^[.,:]$/.test(toks[i + 1].t)) spoken.add(toks[i + 1]);
    }
    // "exile (exile)": pronunciation read as the word itself.
    if (prev && /^[(\[]?[A-Za-z]+[)\]]?$/.test(t) && /[(\[)\]]/.test(t) && t.replace(/[^A-Za-z]/g, '').toLowerCase() === prev.toLowerCase()) spoken.add(toks[i]);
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
    else parseRun(r.toks, c, out, odd, lone);
  }
  return out;
}

/** A meaning as it should be saved: no part of speech in front, senses joined with commas. */
export function cleanMeaning(raw: string): string {
  let toks = raw
    .replace(/[\[/][^\]/가-힣]{2,}[\]/]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  // "D. 신경", "v, 발산하다", "adx. 제대로": a part of speech the reader got wrong.
  const pos = (t: string) => POS_EN.test(t) || POS_KO.test(t) || POS_KO_MARKED.test(t) || POS_CIRCLED.test(t) || POS_MISREAD.test(t);
  while (toks.length > 1 && (pos(toks[0]) || isNoise(toks[0]))) toks = toks.slice(1);
  // "등 (옷을) 벗다": "동" read as another letter, in front of a bracket or a sense number.
  if (toks.length > 1 && /^[등통둥영멍헝]$/.test(toks[0]) && (/^\(/.test(toks[1]) || SENSE_NO.test(toks[1]))) toks = toks.slice(1);
  // "어려움 명": the part of speech of the line above or below, read at the end.
  while (toks.length > 1 && POS_KO.test(toks[toks.length - 1])) toks = toks.slice(0, -1);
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
    // One middle dot for all the dots readers give; a full stop between two senses is a comma.
    .replace(/\s*[•‧∙・･]\s*/g, '·')
    .replace(/(?<=[가-힣)])\.\s+(?=[가-힣(~])/g, ', ')
    // "버리다,포기하다": a space after each comma, as printed.
    .replace(/(?<=[가-힣)])([,;])(?=[가-힣(~])/g, '$1 ')
    // "유전: 상속": the reader's colon for the book's semicolon between two senses.
    .replace(/(?<=[가-힣)])\s*:\s*(?=[가-힣(~])/g, '; ')
    // "_할 자격이 있다": the "~" of the book, read as a line.
    .replace(/^[_—–-]\s?(?=[가-힣])/, '~')
    // "불평하다.": no full stop ends a meaning.
    .replace(/(?<=[가-힣)])\.$/, '')
    .replace(/^[,;:.\s]+|[,;:\s]+$/g, '')
    .trim();
  // "abandon (버리다, 포기하다)": the whole meaning in one pair of brackets.
  const whole = /^[(\[]([^()\[\]]*)[)\]]$/.exec(text);
  return whole && HANGUL.test(whole[1]) ? whole[1].trim() : text;
}

/** A word as it should be saved: "abandon," -> "abandon". */
export function cleanWord(raw: string): string {
  // "qualification)": a stroke of the pen read as a bracket.
  const stray = /\)/.test(raw) && !/\(/.test(raw) ? raw.replace(/\)/g, '') : /\(/.test(raw) && !/\)/.test(raw) ? raw.replace(/\(/g, '') : raw;
  return stray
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
  /** A meaning whose word the reader missed: `word` only says where it stands. */
  lost?: boolean;
}

/** The end of a Korean word, alone at the start of a line: the word began on the line above. */
const ENDING = /^(의|인|한|은|는|을|를|에|로|으로|적|적인|적으로|하다|되다|하는|하게|히|다|들),?$/;

/** Cells in reading order: row by row, left to right within a row. */
function inRows(cells: Cell[]): Cell[] {
  const rows: Cell[][] = [];
  for (const c of [...cells].sort((a, b) => a.yc - b.yc)) {
    const row = rows[rows.length - 1];
    if (row && level(row[0], c)) row.push(c);
    else rows.push([c]);
  }
  return rows.flatMap((row) => row.sort((a, b) => a.x0 - b.x0));
}

/** Words beside their meanings (lists, tables, word books): which meaning lines go with which word. */
function pairBeside(heads: Cell[], cells: Cell[], em: number, give: (m: Cell, to: Cell) => void, orphan?: (m: Cell, by: Cell) => boolean): void {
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
    // How far apart the entries stand, and how long a line of meaning gets.
    const pitch = col.length >= 4 ? median(col.slice(1).map((h, i) => h.yc - col[i].yc)) : 0;
    const widths = zone.filter((m) => m.kind === 'meaning').map((m) => m.x1 - m.x0).sort((x, y) => x - y);
    const widest = widths[Math.floor(widths.length * 0.9)] ?? 0;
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
      // A row of its own where a word should stand and none was read: the meaning of a word
      // the reader missed, not more of the meaning above or below.
      if (orphan && pitch > 0 && Math.abs(z.yc - to.yc) > pitch * 0.8 && !col.some((h) => Math.abs(h.yc - z.yc) < pitch * 0.6)) {
        const first = z.toks[0];
        const more = ENDING.test(first.t) || SENSE_NO.test(first.t) || /^[(①-⑳❶-❿]/.test(first.t) || POS_EN.test(first.t) || POS_KO.test(first.t);
        const own = zone.find((m) => m !== z && m.kind === 'meaning' && Math.abs(m.yc - to.yc) < pitch * 0.35);
        // The line above is a short one: this one did not run over from it.
        const above = z.yc > to.yc ? [...zone].reverse().find((m) => m.kind === 'meaning' && m.yc < z.yc - em * 0.3) : undefined;
        // And that line is the entry's own, one row up: a third line of a long meaning is no word's.
        const fits = !above || (above === own && Math.abs(z.yc - to.yc) < pitch * 1.4 && above.x1 - above.x0 + em * 0.6 + (first.x1 - first.x0) <= widest * 1.15);
        // "죽다,": a comma at the end of the entry's line says more of it follows.
        if (!more && own && !/[,·/]$/.test(own.text.trim()) && fits && orphan(z, to)) continue;
      }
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
  /** `word` is empty for a meaning whose word the reader missed. */
  entries: { word: string; meaning: string; c: number; odd: boolean; rows?: string[] }[];
}

type Line = { toks: Tok[]; c: number; text: string };

/**
 * The page with its English words taken from the English-only reading where that one reads
 * them better. Reading Korean first, the reader misspells English words ("fask"), takes
 * handwriting apart ("ap plicant") and writes capitals that aren't there ("Salary"); reading
 * English only, it loses the Korean but gets these right. A word comes from the second
 * reading when the spelling check knows it there and the first reading has, in the same
 * place, the same letters in pieces or in capitals, or a word the check doesn't know that
 * differs by a letter or two. A word only the second reading saw at all is added.
 */
export function withEnglish(page: Page, lex?: Lexicon): Page {
  const second = page.english;
  if (!second) return page;
  const letters = (t: string) => t.replace(/[^A-Za-z]/g, '').toLowerCase();
  const odd = new Set((page.odd ?? []).map((w) => w.toLowerCase()));
  const oddThere = new Set((second.odd ?? []).map((w) => w.toLowerCase()));
  type Placed = { t: string; x0: number; x1: number; yc: number; h: number; line: number; at: number };
  const place = (lines: PageLine[]) => lines.flatMap((l, line) => (l.words ?? []).map((w, at) => ({ t: w.t, x0: w.x, x1: w.x + w.w, yc: (w.y ?? l.y) + (w.h ?? l.h) / 2, h: w.h ?? l.h, line, at })));
  const here: Placed[] = place(page.lines);
  const level = (a: Placed, b: Placed) => Math.abs(a.yc - b.yc) < Math.max(a.h, b.h) * 0.5;
  // What changes, by line: the word that takes the place of the tokens from `at` to `to`.
  const swaps = new Map<number, { at: number; to: number; t: string }[]>();
  const taken = new Set<Placed>();
  const fixed = new Set<string>();
  const added: PageLine[] = [];
  second.lines.forEach((l, line) => {
    (l.words ?? []).forEach((w, at) => {
      // A tick stuck to it goes. Not a bracket: "(slut)" is how the reader takes pronunciation.
      const t = w.t.replace(/^["'“”‘’`*•·~^]+|["'“”‘’`*•·~^.,]+$/g, '');
      const key = letters(t);
      if (!/^[A-Za-z'’-]+$/.test(t) || key.length < 3 || oddThere.has(key)) return;
      const e: Placed = { t, x0: w.x, x1: w.x + w.w, yc: (w.y ?? l.y) + (w.h ?? l.h) / 2, h: w.h ?? l.h, line, at };
      const beside = here.filter((k) => level(k, e) && Math.min(k.x1, e.x1) - Math.max(k.x0, e.x0) > 0);
      // Their boxes don't touch at all, with a margin: the first reading gives a whole line one height.
      const near = (k: Placed) => Math.abs(k.yc - e.yc) < (k.h + e.h) * 0.75 && Math.min(k.x1, e.x1) - Math.max(k.x0, e.x0) > -e.h;
      if (beside.length === 0) {
        // And it stands by itself: a word of a list, not one of a sentence.
        if (here.some(near) || (l.words ?? []).length > 2) return;
        // Nothing stands there in the first reading: a word it did not see.
        added.push({ text: t, x: e.x0, y: e.yc - e.h / 2, w: e.x1 - e.x0, h: e.h, c: l.c, words: [{ t, x: e.x0, w: e.x1 - e.x0, y: e.yc - e.h / 2, h: e.h }] });
        return;
      }
      // A sign beside the word ("= scope,") stays where it is.
      const under = beside.filter((k) => !taken.has(k) && /[A-Za-z]/.test(k.t) && Math.min(k.x1, e.x1) - Math.max(k.x0, e.x0) > (k.x1 - k.x0) * 0.5).sort((a, b) => a.x0 - b.x0);
      if (under.length === 0 || under.some((k) => k.line !== under[0].line || HANGUL.test(k.t) || /^[\[(/]|[\])/]$/.test(k.t))) return;
      if (under[under.length - 1].at - under[0].at !== under.length - 1) return;
      const theirs = under.map((k) => letters(k.t)).join('');
      const strange = under.some((k) => odd.has(letters(k.t)));
      let put: string | undefined;
      if (under.length === 1 && under[0].t === t) return;
      // What is stuck to the word in the first reading stays: "(apply", "scope,".
      const whole = (word: string) => /^[^A-Za-z]*/.exec(under[0].t)![0] + word + /[^A-Za-z]*$/.exec(under[under.length - 1].t)![0];
      if (theirs === key) {
        // The same letters: in pieces, or with capitals that the other reading doesn't see. A
        // line of many words is a sentence, and a sentence starts with a capital.
        const wordy = (page.lines[under[0].line].words ?? []).filter((k) => /^[A-Za-z'’-]{2,}[.,!?]?$/.test(k.t)).length > 3;
        // "turn out" stays two words where the second reading runs them together: both are
        // words, and more common ones than "turnout".
        const steps = under.map((k) => lex?.step?.(letters(k.t)));
        const phrase = under.length > 1 && !!lex?.step && steps.every((x) => x !== undefined) && (lex.step(key) ?? 9) > Math.max(...(steps as number[]));
        if (under.length > 1) put = phrase ? undefined : whole(t);
        else if (t === t.toLowerCase() && /[A-Z]/.test(under[0].t) && !wordy) put = under[0].t.toLowerCase();
      } else if (strange && under.length === 1 && Math.min(under[0].x1, e.x1) - Math.max(under[0].x0, e.x0) > Math.max(under[0].x1 - under[0].x0, e.x1 - e.x0) * 0.7) {
        // One word in the very place of one the spelling check doesn't know: "dstior" is "vacancy".
        put = whole(t);
      } else if (strange) {
        // The same word, but for a letter or two: not another word that stands there.
        let same = 0;
        while (same < theirs.length && same < key.length && theirs[same] === key[same]) same++;
        let end = 0;
        while (end < theirs.length - same && end < key.length - same && theirs[theirs.length - 1 - end] === key[key.length - 1 - end]) end++;
        if (Math.max(theirs.length, key.length) - same - end <= Math.max(2, Math.floor(key.length / 3))) put = whole(t);
      }
      if (put === undefined) return;
      for (const k of under) {
        taken.add(k);
        fixed.add(letters(k.t));
      }
      const list = swaps.get(under[0].line) ?? [];
      list.push({ at: under[0].at, to: under[under.length - 1].at, t: put });
      swaps.set(under[0].line, list);
    });
  });
  if (swaps.size === 0 && added.length === 0) return page;
  const lines = page.lines.map((l, i) => {
    const list = swaps.get(i);
    if (!list || !l.words) return l;
    const words = l.words.flatMap((w, at) => {
      const swap = list.find((x) => at >= x.at && at <= x.to);
      if (!swap) return [w];
      if (at !== swap.at) return [];
      const last = l.words![swap.to];
      return [{ ...w, t: swap.t, w: last.x + last.w - w.x }];
    });
    return { ...l, words, text: words.map((w) => w.t).join(' ') };
  });
  return { ...page, lines: [...lines, ...added], odd: (page.odd ?? []).filter((w) => !fixed.has(w.toLowerCase())) };
}

/**
 * The page with the words put together that the reader took apart, as it does with
 * handwriting: "em Ploy ment", "Perfor mance", "re commendation", "part- time". Pieces side by
 * side become one word when together they are an English word and apart they are not, or
 * are rarer ones ("pro", "mote"); or when together they are nearly a word and neither is
 * one apart ("requir emert"; not "silent alo", a word and how it is said). Only on lines of a
 * few words: a sentence is left as it is read.
 */
export function pieced(page: Page, lex: Lexicon): Page {
  if (!lex.step) return page;
  const step = (t: string) => lex.step!(t) ?? (lex.meaningOf(t) !== undefined ? 3 : undefined);
  const plain = (t: string) => /^[A-Za-z]+$/.test(t);
  const gone = new Set<string>();
  const strange = new Set<string>();
  let changed = false;
  const lines = page.lines.map((l) => {
    const words = l.words;
    if (!words || words.length < 2 || words.filter((w) => /^[A-Za-z'’-]+[.,!?]?$/.test(w.t)).length > 4) return l;
    const out: PageToken[] = [];
    const put = (from: number, to: number, t: string) => {
      const last = words[to];
      for (let k = from; k <= to; k++) gone.add(words[k].t.toLowerCase());
      out.push({ ...words[from], t, w: last.x + last.w - words[from].x });
      changed = true;
    };
    for (let i = 0; i < words.length; i++) {
      const a = words[i];
      const b = words[i + 1];
      // "full -time", "part- time", "full - time": the hyphen holds them together.
      if (b && /^[A-Za-z]+-?$/.test(a.t) && /^-?[A-Za-z]+$/.test(b.t) && (a.t.endsWith('-') || b.t.startsWith('-')) && !(a.t.endsWith('-') && b.t.startsWith('-'))) {
        put(i, i + 1, a.t + b.t);
        i++;
        continue;
      }
      // Small letters only: "Test - Unit 4" is a heading.
      if (b && words[i + 2] && /^[a-z]+$/.test(a.t) && b.t === '-' && /^[a-z]+$/.test(words[i + 2].t)) {
        put(i, i + 2, `${a.t}-${words[i + 2].t}`);
        i += 2;
        continue;
      }
      if (!plain(a.t)) {
        out.push(a);
        continue;
      }
      let done = false;
      for (let n = Math.min(4, words.length - i); n >= 2 && !done; n--) {
        const parts = words.slice(i, i + n);
        if (!parts.every((p) => plain(p.t))) continue;
        // "emPloyment": a capital inside is the reader's.
        const whole = parts[0].t + parts.slice(1).map((p) => p.t.toLowerCase()).join('');
        const steps = parts.map((p) => step(p.t));
        const known = step(whole);
        const apart = steps.some((x) => x === undefined);
        const rarest = Math.max(...steps.map((x) => x ?? 0));
        // "man age": two words, but alone on their line, no phrase of the books, and together
        // a word as common as they are. "re unite": a word after what words start with.
        const pair = n === 2 && words.length === 2 && known !== undefined && lex.meaningOf(`${parts[0].t} ${parts[1].t}`) === undefined && (known <= rarest || (/^(re|un|de|ex|im|in|co|en|em|dis|pre|pro|con|com|sub|mis|non)$/i.test(parts[0].t) && known <= 3));
        if (known !== undefined ? apart || known < rarest || pair : false) {
          put(i, i + n - 1, whole);
          i += n - 1;
          done = true;
        } else if (known === undefined && steps.every((x) => x === undefined) && n === 2 && parts.every((p) => p.t.length >= 2) && lex.spelled) {
          // Nearly a word, and a longer one than either piece.
          const most = whole.length >= 8 ? 2 : 1;
          const longest = Math.max(...parts.map((p) => p.t.length));
          if (lex.spelled(whole, most).some((o) => o.word.length >= longest + 2)) {
            put(i, i + 1, whole);
            strange.add(whole.toLowerCase());
            i++;
            done = true;
          }
        }
      }
      if (!done) out.push(a);
    }
    return out.length === words.length ? l : { ...l, words: out, text: out.map((w) => w.t).join(' ') };
  });
  if (!changed) return page;
  return { ...page, lines, odd: [...(page.odd ?? []).filter((w) => !gone.has(w.toLowerCase())), ...strange] };
}

/**
 * Lines the reader gave in pieces, put together: "왕은 승리" + "후 국경일을 선포했어요.",
 * "① 근원" + "② 출처". Only where Korean meets the cut: two English words side by side are two
 * words of a list.
 */
function joined(lines: Line[], em: number): Line[] {
  const box = (l: Line) => ({ x0: Math.min(...l.toks.map((t) => t.x0)), x1: Math.max(...l.toks.map((t) => t.x1)), yc: median(l.toks.map((t) => t.yc)), h: Math.max(...l.toks.map((t) => t.h)) });
  const out: Line[] = [];
  const sorted = lines.filter((l) => l.toks.length > 0).sort((a, b) => box(a).x0 - box(b).x0);
  for (const l of sorted) {
    const b = box(l);
    const first = [...l.toks].sort((x, y) => x.x0 - y.x0)[0].t;
    const before = out.find((o) => {
      const a = box(o);
      const last = [...o.toks].sort((x, y) => y.x1 - x.x1)[0].t;
      const korean = HANGUL.test(last) && (HANGUL.test(first) || SENSE_NO.test(first) || /^[①-⑳❶-❿(]/.test(first));
      return korean && Math.abs(a.yc - b.yc) < Math.min(a.h, b.h) * 0.4 && b.x0 - a.x1 > -em * 0.3 && b.x0 - a.x1 < em * 0.6 && Math.max(a.h, b.h) < Math.min(a.h, b.h) * 1.4;
    });
    if (before) {
      before.toks.push(...l.toks);
      before.c = Math.min(before.c, l.c);
      before.text = `${before.text} ${l.text}`;
    } else out.push({ ...l, toks: [...l.toks] });
  }
  return out;
}

/** Words and meanings of one page, in reading order. */
function readPage(page: Page): Read {
  const lines = tokensOf(page);
  if (isTight(lines)) {
    for (const l of lines) {
      // A reader that boxes the line, not each word, gives every word the height of the
      // tallest: "n. 소수" is as tall as "소수", not as "n.".
      const hs = l.toks.map((t) => t.h);
      const asLine = l.toks.length > 1 && Math.max(...hs) <= Math.min(...hs) * 1.08;
      const whole = glyphShare(l.toks.map((t) => t.t).join(' '));
      for (const t of l.toks) t.h /= asLine ? whole : glyphShare(t.t);
    }
  }
  const all = lines.flatMap((l) => l.toks);
  const em = median(all.map((t) => t.h));
  if (all.length === 0 || em <= 0) return { entries: [] };

  // Straighten the page. Where the lines start tells which way it is turned: a column of
  // words leans as much as its rows do, the other way.
  const startOf = (l: Line) => l.toks.reduce((a, b) => (b.x0 < a.x0 ? b : a));
  const leaning = skewOf(
    lines.filter((l) => l.toks.length > 0).map((l) => ({ along: startOf(l).yc, across: startOf(l).x0 })),
    em,
  );
  const turn = skewOf(
    all.map((t) => ({ along: (t.x0 + t.x1) / 2, across: t.yc })),
    em,
    -leaning,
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
      const over = all.some((o) => o !== t && o.h > t.h * 1.2 && Math.abs(o.x0 - t.x0) < em && t.yc - o.yc > t.h * 0.5 && t.yc - t.h / 2 - (o.yc + o.h / 2) < o.h * 0.45 && WORD_TOKEN.test(o.t) && !odd.has(letters(o)));
      if (over) unbracketed.add(t);
    }
  }
  let title: string | undefined;
  let cells: Cell[] = [];
  const lone: Tok[] = [];
  for (const l of joined(lines, em)) {
    const m = TITLE.exec(l.text);
    if (m && l.toks.length <= 8) {
      // "Day 12 단어 시험": the name of the page, not an entry.
      const no = Number(DIGIT[m[2]] ?? DIGIT[m[2].toUpperCase()] ?? m[2]);
      if (!Number.isNaN(no)) title ??= `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} ${no}`;
      continue;
    }
    cells.push(...cellsOfLine(l.toks, l.c, unbracketed, odd, lone));
  }

  // "히" where the numbers of the entries stand: a number the reader could not make out.
  for (const c of cells) {
    if (c.kind === 'meaning' && !c.owner && c.c <= 0.35 && /^[가-힣]$/.test(c.text) && lone.filter((t) => Math.abs(t.x0 - c.x0) < em).length >= 2) c.kind = 'other';
  }

  // The second line of an example sentence is part of the sentence.
  cells.sort((a, b) => a.yc - b.yc || a.x0 - b.x0);
  for (const c of cells) {
    if (c.kind === 'sentence' || c.owner || HANGUL.test(c.text)) continue;
    const above = cells.find((s) => s.kind === 'sentence' && !HANGUL.test(s.text) && rightUnder(s, c) && Math.abs(s.x0 - c.x0) < em * 1.2 && c.h < s.h * 1.25 && c.h > s.h * 0.8);
    if (above && !cells.some((m) => m.owner === c)) c.kind = 'sentence';
  }

  // "I chronology n. 연대순" beside the entries: the label of a related word read as a letter.
  // A check box stands in front of the entries themselves, in their own column.
  {
    const plain = cells.filter((w) => w.kind === 'word' && !w.marked);
    const edge = median(plain.map((w) => w.x1));
    if (plain.length >= 3) {
      for (const w of cells) {
        if (w.kind === 'word' && w.marked && w.x0 > edge && plain.some((o) => o.x1 < w.x0 && Math.abs(o.yc - w.yc) < em * 6)) {
          w.kind = 'other';
          for (const m of cells) if (m.owner === w) m.kind = 'other';
        }
      }
    }
  }

  // "n", "v", "n/v" in the margin beside each word, as a notebook has them: a column of
  // nothing but a letter or two, left of the words.
  {
    const mark = (w: Cell) => w.toks.length === 1 && w.text.length <= 3 && w.text.replace(/[^A-Za-z]/g, '').length <= 2;
    const list = cells.filter((c) => c.kind === 'word');
    for (const w of list) {
      if (!mark(w) || cells.some((m) => m.owner === w)) continue;
      const beside = list.some((o) => !mark(o) && level(o, w) && o.x0 > w.x1 && o.x0 - w.x1 < em * 6);
      const column = list.filter((o) => Math.abs(o.x0 - w.x0) < em * 1.5);
      if (beside && column.every(mark)) w.kind = 'other';
    }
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
  else
    pairBeside(heads, cells, em, give, (m, by) => {
      // It stands where the word would: an entry without a word, in the place of `by`.
      const at = { ...m, x0: by.x0, x1: by.x1, lead: by.lead };
      entries.set(at, { word: at, meanings: [m], lost: true });
      m.owner = at;
      return true;
    });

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
  const single = order.filter((e) => !e.lost && e.word.toks.length === 1).map((e) => e.word.text);
  const capped = single.filter((w) => /^[A-Z]/.test(w)).length;
  const lower = single.length >= 5 && capped >= single.length * 0.7;
  return {
    title,
    entries: order.map((e) => {
      const word = e.lost ? '' : cleanWord(e.word.text);
      // A meaning cut by the end of its line in the middle of a word: "최소주" + "의", "필연적" + "으로".
      const parts: string[] = [];
      // The same, line by line: a line may be the meaning of a word the reader missed.
      const rows: string[] = [];
      let last: Cell | undefined;
      for (const m of inRows(e.meanings)) {
        const first = m.text.split(/\s+/)[0];
        const ending = last && !level(last, m) && /[가-힣]$/.test(last.text) && ENDING.test(first) && (first === m.text || /,$/.test(first));
        if (ending) {
          parts[parts.length - 1] += m.text;
          rows[rows.length - 1] += m.text;
        } else {
          parts.push(m.text);
          if (last && level(last, m)) rows[rows.length - 1] += ` ${m.text}`;
          else rows.push(m.text);
        }
        last = m;
      }
      const strange = !e.lost && e.word.toks.some((t) => odd.has(t.t.replace(/[^A-Za-z]/g, '').toLowerCase()));
      return { word: lower ? word.toLowerCase() : word, meaning: cleanMeaning(parts.join(' ')), c: Math.min(e.word.c, ...e.meanings.map((m) => m.c)), odd: strange, ...(rows.length > 1 && { rows }) };
    }),
  };
}

/** Below this the reader was guessing. */
const UNSURE = 0.45;

/** The senses of a meaning, bare: no spaces, no brackets, no "~". */
function senses(meaning: string): string[] {
  return meaning
    .replace(/\([^)]*\)|\[[^\]]*\]/g, '')
    .split(/[,;·/]/)
    .map((p) => p.replace(/[^가-힣A-Za-z]/g, ''))
    .filter(Boolean);
}

/** How alike two senses are, 0..1: the pairs of letters they share. */
function alike(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const left = [...b].slice(0, -1).map((ch, i) => ch + b[i + 1]);
  let hit = 0;
  for (let i = 0; i + 1 < a.length; i++) {
    const at = left.indexOf(a[i] + a[i + 1]);
    if (at >= 0) {
      hit++;
      left.splice(at, 1);
    }
  }
  return (2 * hit) / (a.length - 1 + b.length - 1);
}

/** How well a meaning on the page agrees with one of a built-in book: 1 when they share a sense, word for word. */
function agrees(paged: string, known: string): number {
  let best = 0;
  for (const a of senses(paged)) for (const b of senses(known)) best = Math.max(best, alike(a, b));
  return best;
}

const lettersOf = (word: string) => word.toLowerCase().replace(/[^a-z]/g, '');

/** How long the stretch is where two words differ: 1 for a letter changed, added or dropped. */
function stretch(a: string, b: string): number {
  const x = lettersOf(a);
  const y = lettersOf(b);
  let i = 0;
  while (i < x.length && i < y.length && x[i] === y[i]) i++;
  let j = 0;
  while (j < x.length - i && j < y.length - i && x[x.length - 1 - j] === y[y.length - 1 - j]) j++;
  return Math.max(x.length, y.length) - i - j;
}

/**
 * What a reader does to a word it knows: a letter for another ("ship" for "slip"), an "s" at
 * the end ("commutes"), a space inside ("stubborn y"). Not "historic" for "historical": those
 * are two words.
 */
function slip(read: string, meant: string): boolean {
  const x = lettersOf(read);
  const y = lettersOf(meant);
  if (x === `${y}s` || y === `${x}s`) return true;
  // "w sesame oil", "fond hd": a mark beside the word read as a letter or two.
  const parts = read.trim().split(/\s+/);
  if (parts.length >= 2 && ((parts[0].length <= 2 && lettersOf(parts.slice(1).join('')) === y) || (parts[parts.length - 1].length <= 2 && lettersOf(parts.slice(0, -1).join('')) === y))) return true;
  if (/\s/.test(read.trim()) && !/\s/.test(meant.trim())) return stretch(read, meant) <= 1;
  return x.length === y.length && stretch(read, meant) === 1;
}

/**
 * The word a misread one was: a word of the built-in books spelled almost like it whose
 * meaning is the one on the page. "fask 플라스크" is "flask"; "commutes 통근하다" is
 * "commute". Without a meaning on the page, only a word no spelling check knows, with one
 * built-in word a letter away.
 */
function repaired(word: string, paged: string, odd: boolean, meaningOf: (word: string) => string | undefined, near: (word: string) => string[]): string | undefined {
  const own = meaningOf(word);
  if (own !== undefined && (!paged || agrees(paged, own) >= 0.5)) return undefined;
  const size = lettersOf(word).length;
  const all = near(word);
  if (!paged) {
    if (own !== undefined || !odd || size < 4) return undefined;
    const close = all.filter((o) => stretch(word, o) <= 1);
    return close.length === 1 ? close[0] : undefined;
  }
  // A word no spelling check knows is any word near it with a meaning like the page's. A
  // word it knows changes only for the very meaning of the page, and only by a reader's slip.
  const strange = odd && own === undefined;
  let best: string | undefined;
  let most = 0;
  for (const o of all) {
    if (size <= 4 && stretch(word, o) > 1) continue;
    if (!strange && own === undefined && !slip(word, o)) continue;
    // A word the books have changes by one letter ("pear" for "pearl"), and not into another
    // way of writing itself: "resume" is not "résumé", nor "requirement" "requirements".
    if (own !== undefined && !/\s/.test(word.trim()) && (stretch(word, o) !== 1 || /[^\x00-\x7F]/.test(o) || lettersOf(o) === `${lettersOf(word)}s` || lettersOf(word) === `${lettersOf(o)}s`)) continue;
    const score = agrees(paged, meaningOf(o) ?? '');
    if (score > most) {
      most = score;
      best = o;
    }
  }
  return most >= (strange ? 0.6 : 1) ? best : undefined;
}

/** A sense without what reading changes: spaces, brackets and what is in them, marks. */
const bare = (sense: string) => sense.replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/[^가-힣A-Za-z]/g, '');

/**
 * The spaces of a meaning as a built-in book writes them, sense by sense, where the letters
 * are the same: a reader parts "번 창" and joins "말없는".
 */
function respaced(paged: string, known: string | undefined): string {
  if (!known) return paged;
  const theirs = known.split(/[,;]/).map((p) => p.trim());
  const flat = (p: string) => p.replace(/\s/g, '');
  // "성과 공연": the comma between two senses of the book, lost in reading.
  const words = paged.split(/\s+/);
  if (words.length >= 2 && !/[,;]/.test(paged) && !theirs.some((t) => flat(t) === flat(paged)) && words.every((w) => theirs.some((t) => flat(t) === w))) return words.join(', ');
  return paged
    .split(/([,;]\s*)/)
    .map((p, i) => (i % 2 ? p : (theirs.find((t) => t !== p && flat(t) === flat(p)) ?? p)))
    .join('');
}

/** One letter changed, and no more. */
function oneOff(a: string, b: string): boolean {
  if (a.length !== b.length || a.length < 3) return false;
  let n = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++;
  return n === 1;
}

/**
 * A meaning with one sense hurt in reading, when a built-in book gives the word the same
 * senses otherwise: "미니멀리즘, 최소주" lost its end, "외우다, 기하다" a letter, "잔혹한, 흑독한"
 * has one read wrong. The whole sense comes from the book. A meaning of one sense is left
 * alone: nothing says the book of the page means the same.
 */
function mended(paged: string, known: string | undefined): string {
  if (!known) return paged;
  const parts = paged.split(/([,;]\s*)/);
  const mine = parts.filter((_, i) => i % 2 === 0);
  const whole = known.split(/[,;]/).map((p) => p.trim());
  if (mine.length < 2 || mine.length !== whole.length) return paged;
  const theirs = whole.map(bare);
  const hurt = mine.map((p, i) => (theirs.includes(bare(p)) ? -1 : i)).filter((i) => i >= 0);
  if (hurt.length !== 1) return paged;
  const part = bare(mine[hurt[0]]);
  const taken = new Set(mine.filter((_, i) => i !== hurt[0]).map(bare));
  const full = whole.find((p) => {
    const b = bare(p);
    if (taken.has(b) || part.length < 2) return false;
    const more = b.length - part.length;
    return oneOff(part, b) || (more >= 1 && more <= 2 && (b.startsWith(part) || b.endsWith(part)));
  });
  if (!full) return paged;
  parts[hurt[0] * 2] = full;
  return parts.join('');
}

/** How many letters to add, drop or change to turn one string into the other. */
function editsApart(a: string[] | string, b: string[] | string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row.push(Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    prev = row;
  }
  return prev[b.length];
}

/**
 * The word a meaning names, for a word the reader could not spell: a built-in word with a
 * sense of the page whose letters are like the ones read. "reatit 채용하다" is "recruit",
 * "de par 부서" is "department". With every sense of the page its own, fewer letters need to
 * fit: "pph 지원하다, 적용하다" is "apply".
 */
function meant(word: string, paged: string, lex: Lexicon): string | undefined {
  const mine = senses(paged);
  const x = lettersOf(word);
  if (!lex.withSense || mine.length === 0 || x.length < 2) return undefined;
  const hits = new Map<string, number>();
  for (const sense of mine) for (const w of new Set(lex.withSense(sense))) hits.set(w, (hits.get(w) ?? 0) + 1);
  const found: { word: string; far: number }[] = [];
  for (const [w, n] of hits) {
    const y = lettersOf(w);
    if (y === x || y.length < 3) continue;
    const far = editsApart(x, y) / Math.max(x.length, y.length);
    const starts = x.length >= 4 && y.startsWith(x);
    const every = mine.length >= 2 && n === mine.length;
    if (far <= (every ? 0.7 : 0.5) || starts) found.push({ word: w, far: starts ? Math.min(far, 0.25) : far });
  }
  found.sort((a, b) => a.far - b.far);
  // One word, or one that fits clearly better than the next.
  return found.length > 0 && (found.length === 1 || found[1].far - found[0].far >= 0.15) ? found[0].word : undefined;
}

/** Whether the letters read are a part of the word, or nearly the word: "rep" of "responsible", "tract" of "contract", "out" of "map out", "wire" for "hire". */
function partOf(x: string, word: string): boolean {
  const y = lettersOf(word);
  // The word itself, or itself written another way: "resume" for "résumé", "requirement" for "requirements".
  if (y === x || y === `${x}s` || y === `${x}es` || x === `${y}s` || /[^\x00-\x7F]/.test(word)) return false;
  const parts = word.toLowerCase().split(/[\s-]+/);
  if (parts.length > 1 && parts.includes(x)) return true;
  if (y.length > x.length && y[0] === x[0]) {
    // Its start, with letters left out on the way.
    let i = 0;
    for (const ch of y) if (ch === x[i]) i++;
    if (i === x.length) return true;
  }
  if (x.length >= 3 && y.length > x.length && y.endsWith(x)) return true;
  const apart = Math.abs(x.length - y.length);
  if (x.length >= 4 && y.length >= 4 && apart <= 1 && editsApart(x, y) <= (x.length >= 7 ? 2 : 1)) return true;
  return x.length >= 5 && y.length >= 5 && apart <= 2 && x.slice(0, 3) === y.slice(0, 3) && editsApart(x, y) <= 2;
}

/** How far a sense read is from a sense of the books, in strokes; Infinity when it is not that sense misread. */
function strokesApart(read: string, theirs: string): number {
  if (read === theirs) return 0;
  // Letters, not the units they are stored in: the same for all but the rarest signs.
  if (ASTRAL.test(read) || ASTRAL.test(theirs)) return strokesApartSlowly(read, theirs);
  if (Math.abs(read.length - theirs.length) > 1) return Infinity;
  if (read.length !== theirs.length) {
    // One letter more or fewer, with the others in place.
    const [short, long] = read.length < theirs.length ? [read, theirs] : [theirs, read];
    let k = 0;
    while (k < short.length && short[k] === long[k]) k++;
    if (short.slice(k) !== long.slice(k + 1)) return Infinity;
  }
  const a = strokesOf(read);
  const b = strokesOf(theirs);
  const most = Math.max(1, Math.floor(Math.max(a.length, b.length) * 0.4));
  return Math.abs(a.length - b.length) > most ? Infinity : editsWithin(a, b, most);
}

const ASTRAL = /[\uD800-\uDFFF]/;

/** strokesApart for text with signs stored as two units: letter by letter. */
function strokesApartSlowly(read: string, theirs: string): number {
  const count = (t: string) => [...t].length;
  if (Math.abs(count(read) - count(theirs)) > 1) return Infinity;
  if (count(read) !== count(theirs)) {
    const [short, long] = count(read) < count(theirs) ? [[...read], [...theirs]] : [[...theirs], [...read]];
    if (!long.some((_, k) => long.filter((__, m) => m !== k).join('') === short.join(''))) return Infinity;
  }
  const a = strokes(read);
  const b = strokes(theirs);
  const far = editsApart(a, b);
  return far <= Math.max(1, Math.floor(Math.max(a.length, b.length) * 0.4)) ? far : Infinity;
}

/** editsApart where only so many matter: the number, or Infinity as soon as it is sure to be more. */
function editsWithin(a: string[], b: string[], most: number): number {
  let prev = new Array<number>(b.length + 1);
  let row = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    row[0] = i;
    let least = i;
    const ch = a[i - 1];
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (ch === b[j - 1] ? 0 : 1));
      row[j] = v;
      if (v < least) least = v;
    }
    if (least > most) return Infinity;
    [prev, row] = [row, prev];
  }
  return prev[b.length] <= most ? prev[b.length] : Infinity;
}

const STROKES = new Map<string, string[]>();

/** strokes, kept: the senses of the books are asked for again and again. */
function strokesOf(text: string): string[] {
  let found = STROKES.get(text);
  if (!found) {
    if (STROKES.size > 40000) STROKES.clear();
    found = strokes(text);
    STROKES.set(text, found);
  }
  return found;
}


/** Which letters a word has, a bit each: two words a letter apart differ in two bits at most. */
function lettersHad(letters: string): number {
  let has = 0;
  for (let i = 0; i < letters.length; i++) has |= 1 << (letters.charCodeAt(i) - 97);
  return has;
}

/** How many letters one of two words has and the other has not. */
function unshared(a: number, b: number): number {
  let n = a ^ b;
  n -= (n >>> 1) & 0x55555555;
  n = (n & 0x33333333) + ((n >>> 2) & 0x33333333);
  return (((n + (n >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

interface Spelt {
  word: string;
  meaning: string;
  letters: string;
  has: number;
  /** The words of a phrase, when it is one. */
  parts?: string[];
}

const SPELT = new WeakMap<object, Spelt[]>();

/** The words of the books with their letters told apart once: there are thousands, and a page asks often. */
function speltOf(books: readonly { word: string; meaning: string }[]): Spelt[] {
  let all = SPELT.get(books);
  if (!all) {
    all = [];
    for (const b of books) {
      // A word with an accent is itself written another way: never a part of what was read.
      if (/[^\x00-\x7F]/.test(b.word)) continue;
      const letters = lettersOf(b.word);
      const parts = b.word.toLowerCase().split(/[\s-]+/);
      all.push({ word: b.word, meaning: b.meaning, letters, has: lettersHad(letters), ...(parts.length > 1 && { parts }) });
    }
    SPELT.set(books, all);
  }
  return all;
}

/** partOf, for a word of the books told apart by speltOf: the same answer, without the work. */
function partOfSpelt(x: string, has: number, b: Spelt): boolean {
  const y = b.letters;
  if (y === x || y === `${x}s` || y === `${x}es` || x === `${y}s`) return false;
  if (b.parts && b.parts.includes(x)) return true;
  if (y.length > x.length) {
    if (y[0] === x[0]) {
      let i = 0;
      for (let k = 0; k < y.length && i < x.length; k++) if (y[k] === x[i]) i++;
      if (i === x.length) return true;
    }
    if (x.length >= 3 && y.endsWith(x)) return true;
  }
  const apart = Math.abs(x.length - y.length);
  if (apart > 2 || x.length < 4 || y.length < 4) return false;
  // A letter changed is two letters unshared at most: no need to count the rest.
  const differ = unshared(has, b.has);
  const few = x.length >= 7 ? 2 : 1;
  if (apart <= 1 && differ <= few * 2 && editsApart(x, y) <= few) return true;
  return x.length >= 5 && y.length >= 5 && differ <= 4 && x.slice(0, 3) === y.slice(0, 3) && editsApart(x, y) <= 2;
}

/**
 * A word that is one, but not the one its meaning is of: "rep 책임이 있는" is "responsible",
 * "wire 고용하다" is "hire", "out 계획을 짜다" is "map out". The reader took a part of the
 * word, or another word that looks like it. Only a built-in word that every sense of the
 * page is a sense of, with the letters read found in it. The senses may be a stroke or two
 * off as well ("rep 책임이 었는"), when one word alone fits so.
 */
function renamed(word: string, paged: string, lex: Lexicon): string | undefined {
  let mine = senses(paged);
  // "단호히 단단히": two senses that lost their comma.
  const apart = paged.trim().split(/\s+/).map(bare).filter(Boolean);
  if (lex.withSense && mine.length === 1 && apart.length === 2 && lex.withSense(mine[0]).length === 0 && apart.every((t) => lex.withSense!(t).length > 0)) mine = apart;
  const x = lettersOf(word);
  if (!lex.withSense || mine.length === 0 || x.length < 2) return undefined;
  const hits = new Map<string, number>();
  for (const sense of mine) for (const w of new Set(lex.withSense(sense))) hits.set(w, (hits.get(w) ?? 0) + 1);
  const every = [...hits].filter(([, n]) => n === mine.length).map(([w]) => w);
  // The same letters, written as the books write them: "turnout 판명되다" is "turn out".
  const same = every.filter((w) => lettersOf(w) === x && w.toLowerCase() !== word.trim().toLowerCase() && !/[^\x00-\x7F]/.test(w));
  if (same.length === 1) return same[0];
  if (every.some((w) => lettersOf(w) === x)) return undefined;
  // The nearest in letters of those that fit; none when two are as near.
  const nearest = (found: string[]) => {
    const ranked = found.map((w) => ({ w, far: editsApart(x, lettersOf(w)) })).sort((a, b) => a.far - b.far || a.w.length - b.w.length);
    return ranked.length === 1 || (ranked.length > 1 && ranked[0].far < ranked[1].far) ? ranked[0].w : undefined;
  };
  const found = every.filter((w) => partOf(x, w));
  if (found.length > 0) return nearest(found);
  // Two senses and more, all of one word that starts alike: "call 칼로리, 열량" is "calorie".
  const starting = mine.length >= 2 ? every.filter((w) => lettersOf(w)[0] === x[0] && lettersOf(w).length > x.length && !/[^\x00-\x7F]/.test(w)) : [];
  if (starting.length > 0) return nearest(starting);
  if (!lex.books) return undefined;
  // No word means just this: the one whose meaning is this but for a stroke or two.
  let best: string | undefined;
  let least = Infinity;
  let tied = false;
  const has = lettersHad(x);
  for (const entry of speltOf(lex.books())) {
    if (!partOfSpelt(x, has, entry)) continue;
    const theirs = senses(entry.meaning);
    let far = 0;
    for (const sense of mine) {
      far += Math.min(...theirs.map((t) => strokesApart(sense, t)));
      if (far === Infinity) break;
    }
    if (far === Infinity) continue;
    if (far < least) {
      least = far;
      tied = false;
      best = entry.word;
    } else if (far === least && entry.word !== best) tied = true;
  }
  return tied ? undefined : best;
}

/**
 * A sense no book has, as the one sense of theirs a stroke away: "홍보하나" is "홍보하다",
 * "연접하다" "면접하다". Three letters and more, so that one stroke is no other word; two
 * strokes in five letters and more.
 */
function respelt(paged: string, known: string | undefined, lex: Lexicon): string {
  if (!paged || !lex.sized || !lex.withSense) return paged;
  const theirs = known ? senses(known) : [];
  const parts = paged.split(/([,;]\s*)/);
  for (let i = 0; i < parts.length; i += 2) {
    const sense = bare(parts[i]);
    const letters = [...sense];
    if (letters.length < 3 || !/^[가-힣]+$/.test(sense) || /[(~]/.test(parts[i]) || theirs.includes(sense) || lex.withSense(sense).length > 0) continue;
    const most = letters.length >= 5 ? 2 : 1;
    let best: string | undefined;
    let tied = false;
    for (const other of lex.sized(letters.length)) {
      const theirLetters = [...other.replace(/[^가-힣]/g, '')];
      const off = letters.filter((ch, k) => ch !== theirLetters[k]);
      if (off.length === 0 || off.length > most) continue;
      const far = letters.reduce((n, ch, k) => (ch === theirLetters[k] ? n : n + editsApart(strokes(ch), strokes(theirLetters[k]))), 0);
      if (far > most) continue;
      // A verb that lost its ending ("홍보하나"), or letters that never stand together ("연접하다"):
      // anything else may be a sense the books do not have ("전임의" is not "선임의").
      const ending = off.length === 1 && letters[letters.length - 1] !== '다' && theirLetters[theirLetters.length - 1] === '다' && letters.slice(0, -1).join('') === theirLetters.slice(0, -1).join('');
      if (!ending && !(lex.plausible && !lex.plausible(parts[i]))) continue;
      if (best !== undefined) tied = true;
      best = other;
    }
    if (best !== undefined && !tied) parts[i] = best;
  }
  return parts.join('');
}

/**
 * A meaning with the meaning of another word stuck to it, apart: "튼튼한, 강건한" with
 * "반전" on the line below is "튼튼한, 강건한" and, for the word the reader missed there,
 * "반전". Only whole lines, where no comma leads over to them, the lines taken off are all
 * of what one built-in word means, and nothing of them is a sense of this word.
 */
function unstuck(rows: string[] | undefined, known: string | undefined, lex: Lexicon, taken: (word: string) => boolean): { own?: string; others: { word: string; meaning: string }[] } {
  const others: { word: string; meaning: string }[] = [];
  if (!lex.withSense || !rows || rows.length < 2) return { others };
  const theirs = known ? senses(known) : [];
  const whole = known ? bare(known) : '';
  const named = (text: string): string | undefined => {
    const mine = senses(text);
    if (mine.length === 0 || mine.some((t) => whole.includes(t) || theirs.some((o) => strokesApart(t, o) < Infinity))) return undefined;
    const words = [...new Set(lex.withSense!(mine[0]))].filter((w) => mine.every((t) => lex.withSense!(t).includes(w)) && !taken(w));
    return words.length === 1 ? words[0] : undefined;
  };
  let left = [...rows];
  for (let again = true; again && left.length > 1; ) {
    again = false;
    // From the end: the most lines that are another word's meaning.
    for (let i = 1; i < left.length; i++) {
      if (/[,;·]\s*$/.test(left[i - 1])) continue;
      const meaning = cleanMeaning(left.slice(i).join(' '));
      const word = named(meaning);
      if (!word) continue;
      others.unshift({ word, meaning });
      left = left.slice(0, i);
      again = true;
      break;
    }
  }
  // From the start: the meaning of the word above, before lines that are this word's.
  if (known) {
    for (let i = left.length - 1; i >= 1; i--) {
      if (/[,;·]\s*$/.test(left[i - 1])) continue;
      if (!senses(cleanMeaning(left.slice(i).join(' '))).some((t) => theirs.includes(t))) continue;
      const meaning = cleanMeaning(left.slice(0, i).join(' '));
      const word = named(meaning);
      if (!word) continue;
      others.unshift({ word, meaning });
      left = left.slice(i);
      break;
    }
  }
  return others.length > 0 ? { own: cleanMeaning(left.join(' ')), others } : { others };
}

/** A part of speech as notebooks write it in the margin: "n", "v", "adj", "n/v". Not "S.", a number misread. */
const MARGIN = /^[a-z]{1,3}(\/[a-z]{1,2})?$/;

/**
 * A page without the letters of its margin: "a full-time" is "full-time" where "n", "v", "a"
 * stand alone at that very place on other lines. A notebook's column for the part of speech.
 */
function unmarked(page: Page, lex: Lexicon): Page {
  const strip = (lines: PageLine[]): PageLine[] => {
    const alone = lines.filter((l) => l.words?.length === 1 && MARGIN.test(l.words[0].t)).map((l) => l.words![0].x);
    if (alone.length < 2) return lines;
    return lines.map((l) => {
      const words = l.words ?? [];
      if (words.length < 2 || !MARGIN.test(words[0].t) || !/^[A-Za-z]{3,}/.test(words[1].t)) return l;
      if (alone.filter((x) => Math.abs(x - words[0].x) < 0.02).length < 2) return l;
      // "re cruit", "per formance": the start of the word, not a letter of the margin.
      if (lex.step?.(words.map((w) => w.t).join('')) !== undefined || lex.step?.(words[0].t + words[1].t) !== undefined) return l;
      const rest = words.slice(1);
      return { ...l, x: rest[0].x, w: l.x + l.w - rest[0].x, words: rest, text: rest.map((w) => w.t).join(' ') };
    });
  };
  return { ...page, lines: strip(page.lines), ...(page.english && { english: { ...page.english, lines: strip(page.english.lines) } }) };
}

/** A word that is none, as the one word of the books a letter away: "Jull-time" is "full-time". A guess. */
function nearest(word: string, lex: Lexicon): string | undefined {
  const x = word.trim().toLowerCase();
  if (!lex.near || x.length < 6) return undefined;
  const found = [...new Set(lex.near(word))].filter((w) => editsApart(x, w.toLowerCase()) === 1);
  return found.length === 1 ? found[0] : undefined;
}

/** The one built-in word that two senses and more of the page are all senses of: "wrpr 작은, 사소한" is "minor". */
function sole(paged: string, lex: Lexicon): string | undefined {
  const mine = senses(paged);
  if (!lex.withSense || mine.length < 2) return undefined;
  const first = lex.withSense(mine[0]).filter((w) => mine.every((sense) => lex.withSense!(sense).includes(w)));
  const words = [...new Set(first)];
  return words.length === 1 ? words[0] : undefined;
}

/** A word of the books as the page wrote it: without the "s" the page did not have, without the accents it did not write. */
function asWritten(read: string, theirs: string, lex: Lexicon): string {
  const x = lettersOf(read);
  const one = theirs.replace(/s$/, '');
  if (one !== theirs && !/\s/.test(theirs) && (lex.meaningOf(one) !== undefined || lex.step?.(one) !== undefined) && editsApart(x, lettersOf(one)) < editsApart(x, lettersOf(theirs))) return one;
  if (/[^\x00-\x7F]/.test(theirs) && !/[^\x00-\x7F]/.test(read)) return theirs.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return theirs;
}

/**
 * A word no dictionary has, as the one English word spelled almost like it: "collengue" is
 * "colleague". A guess, so the word stays marked for a look. Nothing when two words are as
 * near ("salard": "salad", "salary").
 */
function respelled(word: string, lex: Lexicon): string | undefined {
  const x = lettersOf(word);
  if (!lex.spelled || x.length < 5 || !/^[A-Za-z]+$/.test(word.trim())) return undefined;
  const found = lex.spelled(x, x.length >= 8 ? 2 : 1);
  if (found.length === 0) return undefined;
  const rivals = found.filter((o) => o.apart === found[0].apart);
  if (rivals.length > 1 && rivals[1].step <= rivals[0].step + 1) return undefined;
  return found[0].word;
}

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
/** The strokes of Korean letters: "경험" is ㄱㅕㅇㅎㅓㅁ. Readers get one of them wrong, not the whole letter. */
function strokes(text: string): string[] {
  const out: string[] = [];
  for (const ch of text) {
    const code = ch.charCodeAt(0) - 0xac00;
    if (code < 0 || code > 11171) {
      out.push(ch);
      continue;
    }
    out.push(CHO[Math.floor(code / 588)], JUNG[Math.floor((code % 588) / 28)]);
    if (code % 28) out.push(JONG[code % 28]);
  }
  return out;
}

/**
 * A meaning with the senses the reader got a stroke or two wrong taken from a built-in book
 * that has the word: "가험" is "경험", "자격, 자격요전" "자격, 자격요건", "신입1원" "신입사원".
 * A sense that is a meaning of some word is left alone: the page may mean just that.
 */
function healed(paged: string, known: string | undefined, lex: Lexicon, word = '', more: readonly string[] = []): string {
  // Without the senses of all the books nothing tells a misread sense from another wording.
  if (!known || !paged || !lex.withSense) return paged;
  const count = (t: string) => [...t].length;
  const parts = paged.split(/([,;]\s*)/);
  const whole = known.split(/[,;]/).map((p) => p.trim());
  // What the other books say the word means: "자격, 자격 요건" where the first has "자격(증), 자질".
  for (const other of more) for (const p of other.split(/[,;]/)) if (bare(p) && !whole.some((w) => bare(w) === bare(p))) whole.push(p.trim());
  const theirs = whole.map(bare);
  const mine = parts.map((p, i) => (i % 2 ? '' : bare(p)));
  for (let i = 0; i < parts.length; i += 2) {
    const sense = mine[i];
    // A sense of another word a stroke or two from a sense of this one ("공격" for "공석") is
    // this one misread, more likely than a meaning the books do not give the word.
    // What another of the books says this very word means stays as the page has it.
    if (!sense || theirs.includes(sense) || lex.withSense(sense).some((w) => w.toLowerCase() === word.toLowerCase())) continue;
    const mineStrokes = strokes(sense);
    let best = -1;
    let least = Infinity;
    theirs.forEach((t, j) => {
      // As many letters, or one more or fewer with the others in place ("소하다" for "소멸하다",
      // "면신진대사" for "신진대사"): "전임의" is not "전일제의".
      if (mine.includes(t) || Math.abs(count(t) - count(sense)) > 1) return;
      if (count(t) !== count(sense)) {
        const [short, long] = count(t) < count(sense) ? [[...t], [...sense]] : [[...sense], [...t]];
        if (!long.some((_, k) => long.filter((__, m) => m !== k).join('') === short.join(''))) return;
      }
      const theirStrokes = strokes(t);
      const far = editsApart(mineStrokes, theirStrokes);
      if (far <= Math.max(1, Math.floor(Math.max(mineStrokes.length, theirStrokes.length) * 0.4)) && far < least) {
        least = far;
        best = j;
      }
    });
    if (best >= 0) {
      parts[i] = whole[best];
      mine[i] = theirs[best];
      continue;
    }
    // "2도" for "온도": a digit or a mark where a letter was, and the rest is the end of a sense.
    if (/[\d¥₩$%&@#*]/.test(parts[i]) && !/[가-힣]\s?\d+\s?[가-힣]/.test(parts[i])) {
      const full = theirs.findIndex((t) => !mine.includes(t) && count(t) - count(sense) === 1 && (t.endsWith(sense) || t.startsWith(sense)));
      if (full >= 0) {
        parts[i] = whole[full];
        mine[i] = theirs[full];
        continue;
      }
    }
    // "자격보건" for "자격요건": what another of the books says this word means, a stroke or two off.
    if (lex.sized && word && count(sense) >= 3 && lex.withSense(sense).length === 0) {
      const near = lex.sized(count(sense)).filter((t) => {
        const theirSense = bare(t);
        return !mine.includes(theirSense) && strokesApart(sense, theirSense) < Infinity && lex.withSense!(theirSense).some((w) => w.toLowerCase() === word.toLowerCase());
      });
      if (near.length === 1) {
        parts[i] = near[0];
        mine[i] = bare(near[0]);
      }
    }
  }
  return parts.join('');
}

/** A word without its accents, small: "résumé" is "resume". */
const accentless = (w: string): string => (/^[\x00-\x7F]*$/.test(w) ? w : w.normalize('NFD').replace(/[\u0300-\u036f]/g, '')).toLowerCase();

const MEANINGS = new WeakMap<object, Map<string, string[]>>();

/** Every meaning the books give a word, accents aside. Made once for a list of books: there are thousands. */
function meaningsOf(books: readonly { word: string; meaning: string }[]): Map<string, string[]> {
  let byWord = MEANINGS.get(books);
  if (!byWord) {
    byWord = new Map();
    for (const b of books) {
      const k = accentless(b.word);
      const m = b.meaning.replaceAll('\u00A0', ' ');
      const list = byWord.get(k);
      if (!list) byWord.set(k, [m]);
      else if (!list.includes(m)) list.push(m);
    }
    MEANINGS.set(books, byWord);
  }
  return byWord;
}

/**
 * "신입1원": a digit where a Korean letter was, with the letter the books have between the
 * two sides. Not "약 3개월": a number that counts.
 */
function undigited(paged: string, lex: Lexicon): string {
  if (!lex.between) return paged;
  return paged.replace(/([가-힣]+)\s?\d\s?([가-힣]+)/g, (all, before: string, after: string) => {
    if (/^[년월일시분초개명번배대세살인차등위주층회호권장쪽달도점급종가]/.test(after)) return all;
    const letter = lex.between!(before, after);
    return letter ? before + letter + after : all;
  });
}

/**
 * "민천대상자" for "면접대상자": a sense of a word the books do not have, which starts with
 * what they say a word of the same stem means ("interview": 면접), read wrong. Only where
 * the start is as long, half its strokes or more are the same, and the whole then reads
 * like Korean.
 */
function kin(word: string, paged: string, lex: Lexicon): string {
  if (!lex.books || !lex.plausible) return paged;
  if (paged.split(/[,;]/).every((p) => !bare(p) || lex.plausible!(p))) return paged;
  const letters = lettersOf(word);
  const stems = new Set<string>();
  for (const b of lex.books()) {
    const theirs = lettersOf(b.word);
    if (theirs === letters || /\s/.test(b.word)) continue;
    let same = 0;
    while (same < theirs.length && same < letters.length && theirs[same] === letters[same]) same++;
    if (same < Math.max(5, Math.ceil(Math.min(theirs.length, letters.length) * 0.6))) continue;
    for (const t of senses(b.meaning)) if ([...t].length >= 2) stems.add(t);
  }
  if (stems.size === 0) return paged;
  const parts = paged.split(/([,;]\s*)/);
  for (let i = 0; i < parts.length; i += 2) {
    const sense = bare(parts[i]);
    if (!sense || lex.plausible(parts[i])) continue;
    const mine = [...sense];
    const made = new Set<string>();
    for (const stem of stems) {
      const k = [...stem].length;
      if (mine.length - k < 2) continue;
      const [a, b] = [strokes(mine.slice(0, k).join('')), strokes(stem)];
      if (a[0] !== b[0] || editsApart(a, b) > Math.max(a.length, b.length) * 0.5) continue;
      const whole = stem + mine.slice(k).join('');
      if (lex.plausible(whole)) made.add(whole);
    }
    if (made.size === 1) parts[i] = [...made][0];
  }
  return parts.join('');
}

/**
 * A meaning with the meaning of the next word on the same line, apart: "수습기간 공석" is
 * "수습기간", and "공석" belongs to a word the reader missed. Or with that of the word above
 * before it: "(출입을) 막다, 봉쇄하다 잠수함". Only where one side is what the books say this
 * word means and the other is what they say other words mean, with no comma between.
 */
function parted(paged: string, own: (sense: string) => boolean, lex: Lexicon): { own: string; other: string } | undefined {
  if (!paged || !lex.withSense) return undefined;
  const parts = paged.split(/([,;]\s*)/);
  const others = (meaning: string) => {
    const all = senses(meaning);
    return all.length > 0 && all.every((t) => !own(t) && lex.withSense!(t).length > 0);
  };
  for (let i = 0; i < parts.length; i += 2) {
    const whole = bare(parts[i]);
    if (!whole || own(whole) || lex.withSense(whole).length > 0) continue;
    const toks = parts[i].trim().split(/\s+/);
    for (let k = 1; k < toks.length; k++) {
      const left = toks.slice(0, k).join(' ');
      const right = toks.slice(k).join(' ');
      const before = parts.slice(0, i).join('');
      const after = parts.slice(i + 1).join('');
      if (own(bare(left)) && others(right + after)) return { own: cleanMeaning(before + left), other: cleanMeaning(right + after) };
      if (own(bare(right)) && others(before + left) && senses(after).every(own)) return { own: cleanMeaning(right + after), other: cleanMeaning(before + left) };
    }
  }
  return undefined;
}

/**
 * The meaning the books give, where the page has it after a number or a mark ("13강",
 * "1* 언어 장벽"), or with a note in brackets a stroke or two off ("(세일하게) 계획을 짜다").
 */
function trimmed(paged: string, known: string | undefined): string {
  if (!known || !paged) return paged;
  const tight = (t: string) => t.replace(/[\s\u00A0]/g, '');
  const mine = tight(paged);
  const theirs = tight(known);
  if (mine === theirs) return paged;
  if (mine.endsWith(theirs)) {
    const before = mine.slice(0, mine.length - theirs.length);
    if (before.length <= 4 && !/[가-힣A-Za-z]/.test(before)) return known;
  }
  const notes = (t: string) => [...t.matchAll(/\(([^)]*)\)/g)].map((m) => bare(m[1]));
  const [ours, books] = [notes(paged), notes(known)];
  if (ours.length > 0 && ours.length === books.length && senses(paged).join('|') === senses(known).join('|') && ours.every((n, i) => n === books[i] || strokesApart(n, books[i]) < Infinity)) return known;
  return paged;
}

/**
 * Every word of the photographed pages, once each, in the order of the pages. A word with no
 * meaning on its page gets the one of the built-in word books (`meaningOf`), so a test sheet
 * with blanks to fill in works too.
 */
export function readPages(pages: Page[], books: Lexicon | ((word: string) => string | undefined), near?: (word: string) => string[]): PageWords {
  const lex: Lexicon = typeof books === 'function' ? { meaningOf: books, near } : books;
  const meaningOf = lex.meaningOf;
  const out: Found[] = [];
  const at = new Map<string, number>();
  /** Words the reader missed, found by a meaning stuck to another word's: they give way to the word itself. */
  const recovered = new Set<string>();
  /** Words whose meaning is the books', not the page's. */
  const filled = new Set<string>();
  let title: string | undefined;
  /** Every meaning the books give a word, accents aside: "resume" on a page is "résumé" too. */
  const everyMeaning = (word: string): string[] => (lex.books ? (meaningsOf(lex.books()).get(accentless(word)) ?? []) : []);
  /** The word on the page, with a meaning that is nothing of what the books say it means. */
  const astray = (word: string): boolean => {
    const there = at.get(word.toLowerCase());
    const known = meaningOf(word);
    if (there === undefined || known === undefined || !out[there].meaning) return false;
    return !senses(out[there].meaning).some((t) => senses(known).some((o) => strokesApart(t, o) < Infinity));
  };
  /**
   * A meaning whose word the reader missed, with the built-in word it names: a word to look
   * at. Where that word is on the page with the meaning of another, the rows slid: each
   * gets its own.
   */
  const place = (word: string, meaning: string): void => {
    const key = word.toLowerCase();
    const there = at.get(key);
    if (there === undefined) {
      at.set(key, out.length);
      recovered.add(key);
      // Two senses that one word alone has leave little doubt: "경력, 직업" is "career".
      out.push({ word, meaning, ...(senses(meaning).length < 2 && { unsure: true }) });
      return;
    }
    if (!astray(word) || !lex.withSense) return;
    const { unsure: _, ...has } = out[there];
    out[there] = { ...has, meaning };
    const theirs = senses(has.meaning).map((sense) => new Set(lex.withSense!(sense)));
    const moved = theirs.length > 0 ? [...theirs[0]].filter((w) => theirs.every((set) => set.has(w))) : [];
    if (moved.length !== 1 || at.has(moved[0].toLowerCase())) return;
    at.set(moved[0].toLowerCase(), out.length);
    recovered.add(moved[0].toLowerCase());
    out.push({ word: moved[0], meaning: has.meaning, unsure: true });
  };
  /** The built-in words that mean all of it. */
  const naming = (meaning: string): string[] => {
    const named = lex.withSense ? senses(meaning).map((sense) => new Set(lex.withSense!(sense))) : [];
    return named.length > 0 ? [...named[0]].filter((w) => named.every((set) => set.has(w))) : [];
  };
  /**
   * A meaning without its word: the one built-in word that means all of it. Where several
   * do ("공석": vacancy, opening), a row without a word, so that the missing one shows.
   */
  const orphan = (meaning: string): void => {
    const all = naming(meaning);
    if (all.length === 1) place(all[0], meaning);
    else if (all.length > 1 && !all.some((w) => at.has(w.toLowerCase()) && !astray(w))) out.push({ word: '', meaning, unsure: true });
  };
  for (const page of pages) {
    const read = readPage(pieced(withEnglish(unmarked(page, lex), lex), lex));
    title ??= read.title;
    // A page that gives its words their meanings: one without is a meaning the reader lost.
    const given = read.entries.filter((e) => HANGUL.test(e.meaning)).length >= read.entries.length * 0.6;
    // The senses the books give the words of this page, each with the words it is a sense of.
    // A page whose Korean the reader got wrong here and there: letters that never stand together,
    // digits among them. Handwriting, mostly. What it says is less to go by than the books.
    const korean = read.entries.filter((e) => HANGUL.test(e.meaning));
    const hurt = korean.filter((e) => /[가-힣]\s?\d\s?[가-힣]/.test(e.meaning.replace(/\([^)]*\)/g, '')) || e.meaning.replace(/\([^)]*\)|\[[^\]]*\]/g, '').split(/[,;·/]/).some((p) => HANGUL.test(p) && !(lex.withSense && lex.withSense(bare(p)).length > 0) && !!lex.plausible && !lex.plausible(p)));
    const shaky = hurt.length >= 4 && hurt.length >= korean.length * 0.12;
    const onPage = new Map<string, Set<string>>();
    for (const e of read.entries) {
      const own = e.word ? meaningOf(e.word) : undefined;
      if (own) for (const t of senses(own)) onPage.set(t, (onPage.get(t) ?? new Set()).add(e.word.toLowerCase()));
      if (e.word) onPage.set(`word:${e.word.toLowerCase()}`, new Set());
    }
    // A page of words the books have: one they do not have stands out.
    const mostly = read.entries.length >= 5 && read.entries.filter((e) => meaningOf(e.word) !== undefined).length >= read.entries.length * 0.7;
    // A page of words in small letters: a capital at the start of one is the reader's ("Salary", "Position").
    const small = read.entries.filter((e) => /^[a-z]/.test(e.word)).length >= read.entries.length * 0.7;
    for (const e of read.entries) {
      if (!e.word && e.meaning) {
        orphan(e.meaning);
        continue;
      }
      if (e.word.replace(/[^A-Za-z]/g, '').length < 2) continue;
      // A meaning that lost its Korean in reading is no meaning.
      let paged = HANGUL.test(e.meaning) ? e.meaning : '';
      // "mOnkey": a letter read as a capital, in a word the books spell small.
      // The few the books spell that way are short: "IoT", "pH".
      if (/^[A-Za-z]{5,}$/.test(e.word) && /[a-z][A-Z]/.test(e.word) && meaningOf(e.word.toLowerCase()) !== undefined) e.word = e.word.toLowerCase();
      if (small && /^[A-Z][a-z]+$/.test(e.word)) {
        const theirs = lex.written?.(e.word);
        if (theirs !== undefined ? theirs === e.word.toLowerCase() : lex.step?.(e.word) !== undefined) e.word = e.word.toLowerCase();
      }
      // "we interview", "niv interview": the part of speech from the margin, read as letters before
      // the word. The books have the word alone, and what the page says is its meaning.
      const led = /^([A-Za-z/]{1,3})\s+([A-Za-z][A-Za-z'-]{3,})$/.exec(e.word);
      if (led && meaningOf(e.word) === undefined) {
        const own = meaningOf(led[2]);
        if (own !== undefined && (!paged || senses(paged).some((t) => senses(own).some((o) => strokesApart(t, o) < Infinity)))) e.word = led[2];
      }
      // "full time" where the books have "full-time", "check-in" where they have "check in".
      if (meaningOf(e.word) === undefined && /^[A-Za-z]+(?:[ -][A-Za-z]+)+$/.test(e.word)) {
        const other = [e.word.replace(/ /g, '-'), e.word.replace(/-/g, ' ')].filter((w) => w !== e.word && meaningOf(w) !== undefined);
        if (other.length === 1) e.word = lex.written?.(other[0]) ?? other[0];
      }
      const asRead = e.word;
      let guessed = false;
      // No word of the books or of the dictionary: what its meaning names, word for word.
      const unknown = meaningOf(e.word) === undefined && e.word.split(/\s+/).some((p) => /[A-Za-z]{2}/.test(p) && lex.step?.(p.replace(/[^A-Za-z'-]/g, '')) === undefined);
      let named = unknown && paged ? meant(e.word, paged, lex) : undefined;
      // "hv interview", "n/v interview": the part of speech from the margin, which is no word, before one that is.
      const marked = /^([a-z]{2}|[A-Za-z]{1,2}\/[A-Za-z]{1,2})\s+([A-Za-z][A-Za-z' -]{2,})$/.exec(e.word);
      if (!named && unknown && marked && lex.step?.(marked[1]) === undefined && (meaningOf(marked[2]) !== undefined || lex.step?.(marked[2]) !== undefined)) named = marked[2];
      const fixed = named ?? (lex.near && repaired(e.word, paged, e.odd, meaningOf, lex.near));
      if (fixed) {
        e.word = fixed;
        e.odd = false;
      } else if (unknown) {
        // Or what it is nearly spelled like: a guess.
        const guess = respelled(e.word, lex) ?? sole(paged, lex) ?? nearest(e.word, lex);
        if (guess) {
          e.word = guess;
          guessed = true;
        }
      }
      // A word, but one whose meaning in the books is nothing the page says: the word the page means.
      if (!fixed && !guessed && paged) {
        const own = meaningOf(e.word);
        const theirs = own === undefined ? [] : senses(own);
        if (!senses(paged).some((t) => theirs.some((o) => strokesApart(t, o) < Infinity))) {
          const other = renamed(e.word, paged, lex);
          if (other) {
            // "map" and "out" on two lines, the meaning beside one: the other is no entry.
            const rest = other.toLowerCase().split(/[\s-]+/).filter((p) => p !== e.word.toLowerCase());
            const last = out[out.length - 1];
            if (rest.length > 0 && last && rest.includes(last.word.toLowerCase()) && filled.has(last.word.toLowerCase())) {
              at.delete(last.word.toLowerCase());
              out.pop();
            }
            e.word = other;
          }
        }
      }
      // The books' word for what was read, then the word as the page writes it: "requirement"
      // where the books have "requirements", "resume" where they have "résumé".
      const theirWord = e.word;
      if (e.word !== asRead) e.word = asWritten(asRead, e.word, lex);
      const known = meaningOf(theirWord) ?? meaningOf(e.word);
      const every = known === undefined ? [] : [...new Set([...everyMeaning(theirWord), ...everyMeaning(e.word)])];
      const asPaged = paged;
      const apart = unstuck(paged ? e.rows : undefined, known, lex, (w) => (at.has(w.toLowerCase()) ? !astray(w) : onPage.has(`word:${w.toLowerCase()}`)));
      if (apart.own !== undefined) paged = HANGUL.test(apart.own) ? apart.own : '';
      const ownSenses = known === undefined ? [] : [...new Set([known, ...every].flatMap(senses))];
      const glued = known === undefined ? undefined : parted(paged, (t) => ownSenses.some((o) => t === o || strokesApart(t, o) < Infinity), lex);
      if (glued) paged = glued.own;
      paged = mended(paged, known);
      paged = healed(paged, known, lex, theirWord, every.filter((m) => m !== known));
      paged = respelt(paged, known, lex);
      paged = respaced(paged, known);
      paged = trimmed(paged, known);
      // Letters put back by what the books have, not by what was read: to be looked at.
      const lettered = known === undefined ? kin(e.word, undigited(paged, lex), lex) : undigited(paged, lex);
      const relettered = lettered !== paged;
      paged = lettered;
      // "명시" for "명 시": the part of speech ran into a meaning the books give without it.
      const [first, ...others] = senses(paged);
      if (known && POS_KO_STUCK.test(paged) && !senses(known).includes(first) && senses(known).includes(first.slice(1)) && !others.includes(first.slice(1))) paged = paged.slice(1);
      // "민천대상자", "인성, 연청한다": letters that never stand together in Korean, in a sense no
      // book has. Misread. With every sense so and the word in a book, the book's meaning is the better one.
      const parts = paged
        .replace(/\([^)]*\)|\[[^\]]*\]/g, '')
        .split(/[,;·/]/)
        .filter((p) => HANGUL.test(p));
      const theirs = known ? senses(known) : [];
      const garbled = lex.plausible ? parts.filter((p) => !theirs.includes(bare(p)) && !(lex.withSense && lex.withSense(bare(p)).length > 0) && !lex.plausible!(p)) : [];
      if (known && parts.length > 0 && garbled.length === parts.length) paged = '';
      // "hire = 과하다": the reader was not sure of the line, the books have the word, and nothing
      // on the page is a meaning of it or of any word of theirs. Likely misread: worth a look.
      const off = !!paged && known !== undefined && e.c < 1 && !!lex.withSense && !senses(paged).some((t) => senses(known).includes(t) || lex.withSense!(t).length > 0);
      // On a page the reader got wrong here and there, the books' meaning is the one to show:
      // right for the word, whatever the page said. That stays with the word, a tap away.
      let alt: string | undefined;
      if (off && shaky) {
        alt = paged;
        paged = '';
      }
      if (!paged && known) filled.add(e.word.toLowerCase());
      // The books' meaning for what the page lost. Where they give the word meanings with
      // nothing in common ("resume": 재개하다, 이력서), the one nearest to what was read; with
      // nothing to go by, the first, to be looked at.
      const atOdds = every.some((a, i) => every.some((b, j) => j > i && !senses(a).some((t) => senses(b).includes(t))));
      const fits = !paged && atOdds ? every.filter((m) => senses(m).some((o) => senses(asPaged).some((t) => strokesApart(t, o) < Infinity))) : [];
      const meaning = paged || (fits.length === 1 ? fits[0] : known) || '';
      const own = new Set([...theirs, ...every.flatMap(senses)]);
      // The word and its meaning as a book has them: nothing to look at, however unsure the reader was.
      const agreed = known !== undefined && senses(meaning).length > 0 && senses(meaning).every((t) => own.has(t) || (lex.withSense?.(t) ?? []).some((w) => accentless(w) === accentless(e.word)));
      // A word no spelling check knows is fine when a built-in word book has it.
      // "신입1원", "자격 6건": a digit where a Korean letter was. No telling which: worth a look.
      // "13강", "1, 압도하다": a number of the page before the meaning, or a letter read as one.
      // Not "10년", "2배": a number that counts.
      const broken = /[가-힣]\s?\d+\s?[가-힣]/.test(meaning.replace(/\([^)]*\)/g, '')) || (!!paged && /^[^가-힣A-Za-z(~]*\d+(?![\d.,]*\s?[년월일시분초개명번배대세살인차등위주층회호권장쪽달도점급종가])/.test(paged));
      // "rep", "inter": a short word no book has, on a page of words they have. A piece of a word, likely.
      const letters = lettersOf(e.word);
      const piece = known === undefined && mostly && !/\s/.test(e.word.trim()) && (letters.length <= 2 || (letters.length <= 5 && lex.step?.(letters) !== 0));
      // No word of the books and none of the dictionary: whatever it is, it was likely not read well.
      // "cONes": capitals inside a word no book writes so.
      const noWord = known === undefined && ((!!lex.step && e.word.split(/[\s-]+/).some((p) => /[A-Za-z]{2}/.test(p) && lex.step!(p.replace(/[^A-Za-z']/g, '')) === undefined)) || /[a-z][A-Z]/.test(e.word));
      // The meaning is that of another word of this page, and no meaning of this one: rows mixed up.
      const mixed = known !== undefined && !!paged && senses(paged).every((t) => !theirs.includes(t) && onPage.has(t) && !onPage.get(t)!.has(e.word.toLowerCase()));
      // "initially 바삭바삭한": what other words mean, and nothing this one does. The meaning of a
      // word the reader missed, likely; or a sense the books do not give the word.
      // The word itself in another writing is no other word: "résumé", "requirements".
      const plainly = (w: string) => w.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/s$/, '');
      const mine = (t: string) => theirs.some((o) => strokesApart(t, o) < Infinity) || lex.withSense!(t).some((w) => plainly(w) === plainly(e.word));
      const elsewhere = known !== undefined && !!paged && !!lex.withSense && !senses(paged).some(mine) && senses(paged).every((t) => lex.withSense!(t).length > 0);
      const unsure = !meaning || (e.c < UNSURE && !agreed) || (e.odd && known === undefined) || guessed || (!paged && given && atOdds && fits.length !== 1) || broken || off || (garbled.length > 0 && !!paged) || piece || noWord || mixed || elsewhere || (relettered && !agreed);
      const found: Found = { word: e.word, meaning, ...(unsure && { unsure: true }), ...(alt && { alt }) };
      const key = e.word.toLowerCase();
      const seen = at.get(key);
      if (seen === undefined) {
        at.set(key, out.length);
        out.push(found);
      } else if ((!out[seen].meaning && meaning) || recovered.has(key)) {
        out[seen] = found;
        recovered.delete(key);
      }
      // The words the reader missed, by their meanings.
      for (const other of apart.others) place(other.word, other.meaning);
      if (glued) orphan(glued.other);
    }
  }
  // A row without a word whose word turned up after all.
  const words = out.filter((w) => w.word || !naming(w.meaning).some((o) => at.has(o.toLowerCase()) && !astray(o)));
  return { ...(title && { title }), words };
}
