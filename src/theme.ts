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
