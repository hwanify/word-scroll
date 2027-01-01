import { ActionSheetIOS, Platform } from 'react-native';

import { builtInMeaning, builtInNear, type DraftWord } from '@/core/myBooks';
import { readPages, type Page } from '@/core/pageWords';
import { scanPages, type ScanFrom } from '@/platform/pageScan';

/** What a scan gives: the words found, the name on the page, and the raw reading (to look into a bad result). */
export interface Scan {
  title?: string;
  words: DraftWord[];
  pages: Page[];
}

/** Ask where the pages come from. Null when the question is closed. */
export function askScanFrom(): Promise<ScanFrom | null> {
  if (Platform.OS !== 'ios') return Promise.resolve('photos');
  return new Promise((resolve) => {
    ActionSheetIOS.showActionSheetWithOptions({ options: ['카메라로 찍기', '사진에서 고르기', '취소'], cancelButtonIndex: 2 }, (i) =>
      resolve(i === 0 ? 'camera' : i === 1 ? 'photos' : null),
    );
  });
}

/** Photograph or pick pages and find their words. Null when nothing was photographed or picked. */
export async function scanWords(from: ScanFrom): Promise<Scan | null> {
  const pages = await scanPages(from);
  if (pages.length === 0) return null;
  const found = readPages(pages, builtInMeaning, builtInNear);
  return { title: found.title, words: found.words, pages };
}

let waiting: Scan | null = null;

/** Hand a scan to the screen that opens next (too big for a route parameter). */
export function passScan(scan: Scan): void {
  waiting = scan;
}

/** The scan handed over. It stays until it is dropped: a screen may start more than once before it shows. */
export function passedScan(): Scan | null {
  return waiting;
}

export function dropScan(): void {
  waiting = null;
}
