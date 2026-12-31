import { describe, expect, it } from 'vitest';

import { APP_NAME } from '../../constants';

import { shieldText } from '../shieldText';

describe('lock screen text', () => {
  it('leads to the words through a notification', () => {
    const t = shieldText(true, 2);
    expect(t.button).toBe('단어 풀고 열기');
    expect(t.notice?.title).toContain('누르면');
    expect(t.subtitle).toBe('단어 1개 맞히면 2분 열려요');
  });

  it('never promises a button that does nothing: without notifications it names the app', () => {
    const t = shieldText(false, 1);
    expect(t.notice).toBeNull();
    expect(t.button).toBe('닫기');
    expect(t.subtitle).toContain(APP_NAME);
  });
});
