import { Platform } from 'react-native';

export const colors = {
  ground: '#ECEEF2',
  paper: '#F7F8FA',
  line: '#D6D9E0',
  ink: '#14161B',
  mute: '#5B606B',
  accent: '#2F5BFF',
  charge: '#12A150',
  wrong: '#D3353C',
  white: '#FFFFFF',
  dim: '#E1E4EA',
  // Feed (dark) screen
  night: '#14161B',
  nightLine: '#262A33',
  nightMute: '#979DA8',
  /** Text and thin marks on the dark background. */
  good: '#3BE08A',
  bad: '#FF7A7E',
  /** Something to tap on the dark background: the accent, light enough to read there. */
  tap: '#9DB2FF',
  /** Marks the word in its example sentence; also the celebration card. */
  mark: '#FFE27A',
  cardRight: '#008048',
  cardWrong: '#B8344A',
  /** The right choice on the blue front, brighter so it stands out from the blue. */
  pickRight: '#0E9A57',
  /** Smaller text on the coloured cards: still 4.5:1 on each of them. */
  onCard: 'rgba(255,255,255,0.92)',
} as const;

export const font = {
  family: Platform.select({
    web: '"Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif',
    default: undefined,
  }),
  mono: Platform.select({
    web: '"JetBrains Mono", ui-monospace, monospace',
    ios: 'Menlo',
    default: 'monospace',
  }),
};

/**
 * Text weights: 900 only for the big numbers and the quizzed word, 800 for titles and words in
 * lists, 700 for rows and buttons, 600 for small labels, regular for sentences.
 */
export const type = {
  /** A question or statement at the top of a screen (첫 설정, 복습이 없을 때). */
  title: { fontSize: 28, lineHeight: 37, fontWeight: '800', letterSpacing: -0.7 },
} as const;

export const radius = { sm: 10, md: 16, lg: 22, pill: 999 } as const;

/** Max content width so the app reads like a phone on wide browsers. */
export const MAX_WIDTH = 480;
