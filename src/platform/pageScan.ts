import { Platform } from 'react-native';

import type { Page } from '@/core/pageWords';

import { isAvailable, scanPhotos, scanWithCamera } from '../../modules/page-scan';
import { samplePages } from './samplePage';

export type ScanFrom = 'camera' | 'photos';

/** Photos that can be picked at once. */
export const PHOTOS_MAX = 10;

/** True where pages can be read: an iPhone build with the reader. The web build gets a sample page to try the screens with. */
export const canScan = isAvailable || Platform.OS === 'web';

/** The pages the user photographs or picks, read on the phone. None when they close the camera or the list. */
export async function scanPages(from: ScanFrom): Promise<Page[]> {
  if (!isAvailable) return Platform.OS === 'web' ? samplePages() : [];
  return from === 'camera' ? scanWithCamera() : scanPhotos(PHOTOS_MAX);
}
