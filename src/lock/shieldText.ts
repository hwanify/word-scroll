import { APP_NAME } from '../constants';

export interface ShieldText {
  title: string;
  subtitle: string;
  button: string;
  /** The notification the button sends; tapping it opens the word feed. Null when it couldn't be shown. */
  notice: { title: string; body: string } | null;
}

/**
 * What the lock screen over a locked app says. A shield can't open this app itself, only send a
 * notification. Without permission for those the button would do nothing, so it just closes and
 * the text says where to go. `wordMin`: the minutes one right answer opens the apps for.
 */
export function shieldText(canNotify: boolean, wordMin: number): ShieldText {
  const rule = `단어 1개 맞히면 ${wordMin}분 열려요`;
  const title = '남은 시간이 없어요';
  return canNotify
    ? { title, subtitle: rule, button: '단어 풀고 열기', notice: { title: '여기를 누르면 단어가 나와요', body: rule } }
    : { title, subtitle: `${APP_NAME}에서 ${rule}`, button: '닫기', notice: null };
}
