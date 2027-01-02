import data from '../data/english.json';

/**
 * English as a reader of photographed pages needs it: is this a word ("applicant" is, "plicant"
 * is not), how common is it, which words are spelled almost like it. 79,000 words with their
 * inflections, in seven steps from the most common on (src/data/english.json, from SCOWL).
 */
let stepOf: Map<string, number> | undefined;
let byLength: Map<number, { word: string; has: number }[]> | undefined;

/** Which letters a word has, a bit for each: words a letter apart differ in two of them at most. */
export function lettersIn(word: string): number {
  let has = 0;
  for (let i = 0; i < word.length; i++) {
    const at = word.charCodeAt(i) - 97;
    if (at >= 0 && at < 26) has |= 1 << at;
  }
  return has;
}

/** How many letters one of two words has and the other has not. */
export function lettersUnshared(a: number, b: number): number {
  let n = a ^ b;
  n -= (n >>> 1) & 0x55555555;
  n = (n & 0x33333333) + ((n >>> 2) & 0x33333333);
  return (((n + (n >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

function load(): Map<string, number> {
  if (stepOf) return stepOf;
  stepOf = new Map();
  byLength = new Map();
  (data as { steps: string[] }).steps.forEach((words, step) => {
    for (const w of words.split(' ')) {
      const key = w.toLowerCase();
      if (stepOf!.has(key)) continue;
      stepOf!.set(key, step);
      if (/^[a-z]+$/.test(key)) {
        const list = byLength!.get(key.length) ?? [];
        list.push({ word: key, has: lettersIn(key) });
        byLength!.set(key.length, list);
      }
    }
  });
  return stepOf;
}

/** How common the word is: 0 for the most common, 6 for the rarest; undefined when it is no English word. */
export function englishStep(word: string): number | undefined {
  return load().get(word.toLowerCase().replace(/’/g, "'"));
}

/** How many letters to add, drop or change to turn one word into the other, up to `most`; more counts as most + 1. */
export function lettersApart(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let least = i;
    for (let j = 1; j <= b.length; j++) {
      const d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row.push(d);
      if (d < least) least = d;
    }
    if (least > most) return most + 1;
    prev = row;
  }
  return Math.min(prev[b.length], most + 1);
}

/** The English words within `most` letters of these letters, nearest first, the more common first among equals. */
export function englishNear(word: string, most: number): { word: string; apart: number; step: number }[] {
  const steps = load();
  const key = word.toLowerCase().replace(/[^a-z]/g, '');
  const has = lettersIn(key);
  const found: { word: string; apart: number; step: number }[] = [];
  for (let n = key.length - most; n <= key.length + most; n++) {
    for (const o of byLength!.get(n) ?? []) {
      if (lettersUnshared(has, o.has) > 2 * most) continue;
      const apart = lettersApart(key, o.word, most);
      if (apart <= most && apart > 0) found.push({ word: o.word, apart, step: steps.get(o.word)! });
    }
  }
  return found.sort((a, b) => a.apart - b.apart || a.step - b.step);
}
