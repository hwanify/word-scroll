import type { Page, PageLine } from './pageWords';

/**
 * A reading of pages as short text, to send from a phone: what the reader saw on a real page
 * is the only way to find out why a word came out wrong. Numbers keep four decimals.
 *   { v: 1, pages: [{ width, height, odd, lines: [[c, [x, y, w, h], text | [[t, x, y, w, h], …]]], english: { odd, lines } }] }
 */
type PackedLine = [number, number[], string | (string | number)[][]];
interface Packed {
  v: 1;
  pages: { width: number; height: number; odd?: string[]; lines: PackedLine[]; english?: { odd?: string[]; lines: PackedLine[] } }[];
}

const r = (n: number) => Math.round(n * 10000) / 10000;

const packLine = (l: PageLine): PackedLine => [
  r(l.c ?? 1),
  [r(l.x), r(l.y), r(l.w), r(l.h)],
  l.words ? l.words.map((w) => [w.t, r(w.x), r(w.y ?? l.y), r(w.w), r(w.h ?? l.h)]) : l.text,
];

function unpackLine([c, [x, y, w, h], body]: PackedLine): PageLine {
  if (typeof body === 'string') return { text: body, x, y, w, h, c };
  const words = body.map(([t, wx, wy, ww, wh]) => ({ t: String(t), x: Number(wx), y: Number(wy), w: Number(ww), h: Number(wh) }));
  return { text: words.map((t) => t.t).join(' '), x, y, w, h, c, words };
}

export function packPages(pages: readonly Page[]): string {
  const packed: Packed = {
    v: 1,
    pages: pages.map((p) => ({
      width: Math.round(p.width),
      height: Math.round(p.height),
      ...(p.odd?.length ? { odd: p.odd } : {}),
      lines: p.lines.map(packLine),
      ...(p.english ? { english: { ...(p.english.odd?.length ? { odd: p.english.odd } : {}), lines: p.english.lines.map(packLine) } } : {}),
    })),
  };
  return JSON.stringify(packed);
}

/** The pages of a packed reading. Throws when the text isn't one. */
export function unpackPages(text: string): Page[] {
  const packed = JSON.parse(text) as Packed;
  if (packed?.v !== 1 || !Array.isArray(packed.pages)) throw new Error('not a packed reading');
  return packed.pages.map((p) => ({
    width: p.width,
    height: p.height,
    ...(p.odd ? { odd: p.odd } : {}),
    lines: p.lines.map(unpackLine),
    ...(p.english && Array.isArray(p.english.lines) ? { english: { ...(p.english.odd ? { odd: p.english.odd } : {}), lines: p.english.lines.map(unpackLine) } } : {}),
  }));
}
