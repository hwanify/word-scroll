import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/** A word as the phone read it. Places are 0..1 of the page, y downward. */
export interface ReadWord {
  t: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ReadLine {
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** How sure the reader is, 0..1. */
  c: number;
  words?: ReadWord[];
}

export interface ReadPage {
  width: number;
  height: number;
  lines: ReadLine[];
  /** English-looking words the phone's spelling check doesn't know. */
  odd: string[];
  /** The page read again as English only, when the first reading has words the spelling check doesn't know. */
  english?: { lines: ReadLine[]; odd: string[] };
}

const native =
  Platform.OS === 'ios'
    ? requireOptionalNativeModule<{ camera(): Promise<ReadPage[]>; photos(limit: number): Promise<ReadPage[]> }>('PageScan')
    : null;

/** True when this build can read pages (older builds and the web can't). */
export const isAvailable = !!native;

/** Photograph pages with the document camera. No pages when it is closed. */
export function scanWithCamera(): Promise<ReadPage[]> {
  return native ? native.camera() : Promise.resolve([]);
}

/** Pick up to `limit` photos already taken. No pages when nothing is picked. */
export function scanPhotos(limit: number): Promise<ReadPage[]> {
  return native ? native.photos(limit) : Promise.resolve([]);
}
