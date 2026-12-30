import { Platform } from 'react-native';

export const colors = {
  ground: '#ECEEF2',
  paper: '#F7F8FA',
  line: '#D6D9E0',
  ink: '#14161B',
  mute: '#5B606B',
  accent: '#2F5BFF',
  charge: '#12A150',
  wrong: '#E0454A',
  white: '#FFFFFF',
  dim: '#E1E4EA',
  // Feed (dark) screen
  night: '#14161B',
  nightLine: '#262A33',
  nightMute: '#8A8F99',
  /** Text and thin marks on the dark background. */
  good: '#3BE08A',
  bad: '#FF7A7E',
  /** Marks the word in its example sentence; also the celebration card. */
  mark: '#FFE27A',
  cardRight: '#0E9A57',
  cardWrong: '#B8344A',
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

export const radius = { sm: 10, md: 16, lg: 22, pill: 999 } as const;

/** Max content width so the app reads like a phone on wide browsers. */
export const MAX_WIDTH = 480;
