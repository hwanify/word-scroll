import { Asset } from 'expo-asset';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';
import * as ScreenTime from 'react-native-device-activity';

import { usageCheckpoints } from '@/core/charge';
import { ruleAt } from '@/core/timeRules';
import { notificationsAllowed } from '@/platform/notifications';
import { useAppStore } from '@/store/app-store';

import { shieldText } from './shieldText';

/**
 * The OS-level app lock (ported from 하고봐's Screen Time engine).
 *
 *  - iOS: Screen Time API (FamilyControls + ManagedSettings + DeviceActivity extensions) through
 *    react-native-device-activity. The user picks apps in Apple's picker; we only ever hold opaque
 *    tokens, so the app never learns which apps were chosen.
 *  - Web: simulated. The app keeps the remaining time but locks nothing.
 *
 * How iOS locking follows the remaining time:
 *  - under 1 minute -> shield the picked apps.
 *  - 1 minute+      -> lift the shield and start a usage monitor with checkpoints (1, 2, 3 ...
 *                      min). The last checkpoint re-shields the apps by itself, even while this
 *                      app is closed. The app reads the checkpoints that fired to run the
 *                      remaining time down (see usedSecondsSince).
 *  - one window lasts just under a week, so usage carries across midnight; every sync starts a
 *    new one. If iOS refuses the long window, a daily one is used (re-locks at midnight).
 */
export interface AppBlocker {
  readonly kind: 'simulated' | 'ios-screentime';
  /** Short Korean explanation for the settings screen. */
  readonly description: string;
  requestAuthorization(): Promise<boolean>;
  /** Whether the user already picked apps in the OS picker (always true when simulated). */
  hasSelection(): boolean;
  /** Seconds of usage the OS reported since `since` (0 when simulated). */
  usedSecondsSince(since: number): number;
  /** Shield or unshield to match the remaining time. Returns when the usage window ends (0 = none). */
  apply(remainingSec: number): Promise<number>;
  /** Set the text of the lock screen again if it changed (after a notification permission change). */
  refreshShield(): Promise<void>;
  /** One-line status for bug reports (empty when simulated). */
  diagnose(): string;
}

/** familyActivitySelectionId shared with the picker views. */
export const SELECTION_ID = 'wordscroll.locked';
const ACTIVITY = 'wordscroll.usage';
/** Kept just under a week, the longest window iOS is documented to allow. */
const WINDOW_MS = 7 * 24 * 3600_000 - 10 * 60_000;
/** No underscores: the library splits stored event keys on '_'. */
const EVENT_PREFIX = 'm';
/** iOS sometimes fires usage events right after monitoring starts; ignore anything that early. */
const EARLY_MS = 30_000;
/** Notification the shield button sends; tapping it opens the word feed. */
export const SHIELD_NOTIFICATION_ID = 'wordscroll-shield';

let monitorUntil = 0;

/** When the current usage window ends (0 if none). */
export function monitorEndsAt(): number {
  return monitorUntil;
}

/** Saved in the App Group so diagnostics survive app restarts and OTA reloads. */
function rememberMode(mode: 'none' | 'week' | 'day', until: number) {
  try {
    ScreenTime.userDefaultsSet('wordscrollMonitor', { mode, until, at: Date.now() });
  } catch {
    // diagnostics only
  }
}

function dateParts(d: Date) {
  return {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate(),
    hour: d.getHours(),
    minute: d.getMinutes(),
    second: d.getSeconds(),
  };
}

/** False in test builds made before Family Controls approval (see app.config.ts). */
const screenTimeBuild = Constants.expoConfig?.extra?.screenTime === true;

const simulated: AppBlocker = {
  kind: 'simulated',
  description:
    Platform.OS === 'web'
      ? '웹 체험판이라 실제 앱은 잠그지 않아요. 단어 퀴즈와 충전만 해 볼 수 있어요.'
      : !screenTimeBuild
        ? '테스트 빌드라 아직 실제 앱 잠금은 꺼져 있어요. 단어 퀴즈와 충전만 해 볼 수 있어요.'
        : '이 기기에서는 스크린타임 잠금을 쓸 수 없어요. 단어 퀴즈와 충전만 해 볼 수 있어요.',
  async requestAuthorization() {
    return true;
  },
  hasSelection: () => true,
  usedSecondsSince: () => 0,
  async apply() {
    return 0;
  },
  async refreshShield() {},
  diagnose: () => '',
};

// Shield colours, as in the app (src/theme): near-black background, white text, blue button.
const NIGHT = { red: 21, green: 22, blue: 27 };
const WHITE = { red: 255, green: 255, blue: 255 };
const SOFT = { red: 178, green: 184, blue: 196 };
const ACCENT = { red: 47, green: 91, blue: 255 };
const ICON_FILE = 'wordscroll-shield.png';

/** Copy the shield icon into the shared App Group folder so the shield extension can show it. */
async function prepareShieldIcon(): Promise<boolean> {
  try {
    const asset = Asset.fromModule(require('../../assets/images/shield-icon.png'));
    await asset.downloadAsync();
    const dir = ScreenTime.getAppGroupFileDirectory();
    if (!asset.localUri || !dir) return false;
    ScreenTime.copyFile(asset.localUri, `${dir.replace(/\/?$/, '/')}${ICON_FILE}`, true);
    return true;
  } catch {
    return false;
  }
}

/** The texts of the shield set last, to set it again only when its text changes. */
let shieldSet: string | null = null;

/**
 * The lock screen iOS shows over a locked app. Its button can't open this app directly (iOS
 * doesn't allow that from a shield), so it sends a notification; tapping it opens the word feed.
 */
async function ensureShield() {
  const text = shieldText(await notificationsAllowed(), ruleAt(useAppStore.getState().perWord, Date.now()));
  const key = `${text.button} ${text.subtitle}`;
  if (shieldSet === key) return;
  shieldSet = key;
  const hasIcon = await prepareShieldIcon();
  ScreenTime.updateShield(
    {
      backgroundColor: NIGHT,
      backgroundBlurStyle: ScreenTime.UIBlurEffectStyle.dark,
      title: text.title,
      titleColor: WHITE,
      subtitle: text.subtitle,
      subtitleColor: SOFT,
      ...(hasIcon ? { iconAppGroupRelativePath: ICON_FILE } : { iconSystemName: 'lock.fill', iconTint: ACCENT }),
      primaryButtonLabel: text.button,
      primaryButtonLabelColor: WHITE,
      primaryButtonBackgroundColor: ACCENT,
    } as ScreenTime.ShieldConfiguration,
    {
      primary: {
        behavior: 'close',
        actions: text.notice
          ? [
              {
                type: 'sendNotification',
                payload: { identifier: SHIELD_NOTIFICATION_ID, title: text.notice.title, body: text.notice.body, sound: 'default', userInfo: { route: '/' } },
              },
            ]
          : [],
      },
    },
  );
}

const screenTime: AppBlocker = {
  kind: 'ios-screentime',
  diagnose: () => '',
  description: '스크린타임으로 고른 앱을 잠가요. 충전한 시간만큼 열리고, 다 쓰면 앱을 꺼 둬도 다시 잠겨요.',

  async requestAuthorization() {
    try {
      if (ScreenTime.getAuthorizationStatus() === ScreenTime.AuthorizationStatus.approved) return true;
      await ScreenTime.requestAuthorization('individual');
      return ScreenTime.getAuthorizationStatus() === ScreenTime.AuthorizationStatus.approved;
    } catch {
      return false;
    }
  },

  async refreshShield() {
    try {
      await ensureShield();
    } catch {
      shieldSet = null; // try again next time
    }
  },

  hasSelection() {
    const token = ScreenTime.getFamilyActivitySelectionId(SELECTION_ID);
    if (!token) return false;
    const meta = ScreenTime.activitySelectionMetadata({ activitySelectionToken: token });
    return !!meta && (meta.applicationCount ?? 0) + (meta.categoryCount ?? 0) + (meta.webDomainCount ?? 0) > 0;
  },

  usedSecondsSince(since) {
    let maxMin = 0;
    for (const e of ScreenTime.getEvents(ACTIVITY)) {
      if (e.callbackName !== 'eventDidReachThreshold' || !e.eventName?.startsWith(EVENT_PREFIX)) continue;
      const min = Number(e.eventName.slice(EVENT_PREFIX.length)) || 0;
      // N minutes of use can't be reached sooner than N minutes after the monitor started.
      if (new Date(e.lastCalledAt).getTime() < since + min * 60_000 - EARLY_MS) continue;
      maxMin = Math.max(maxMin, min);
    }
    return maxMin * 60;
  },

  async apply(remainingSec) {
    if (ScreenTime.getAuthorizationStatus() !== ScreenTime.AuthorizationStatus.approved) return 0;
    const token = ScreenTime.getFamilyActivitySelectionId(SELECTION_ID);
    if (token) await this.refreshShield();
    ScreenTime.stopMonitoring([ACTIVITY]);
    ScreenTime.cleanUpAfterActivity(ACTIVITY);
    // Start from a clean slate so apps removed from the selection don't stay shielded.
    ScreenTime.resetBlocks('wordscroll:sync');
    monitorUntil = 0;
    rememberMode('none', 0);
    if (!token || !this.hasSelection()) return 0;

    const marks = usageCheckpoints(remainingSec);
    if (marks.length === 0) {
      ScreenTime.blockSelection({ activitySelectionId: SELECTION_ID }, 'wordscroll:empty');
      return 0;
    }

    const now = Date.now();
    const last = marks[marks.length - 1];
    ScreenTime.configureActions({
      activityName: ACTIVITY,
      callbackName: 'eventDidReachThreshold',
      eventName: `${EVENT_PREFIX}${last}`,
      actions: [
        {
          type: 'blockSelection',
          familyActivitySelectionId: SELECTION_ID,
          neverTriggerBefore: new Date(now + last * 60_000 - EARLY_MS),
        },
      ],
    });
    const events = marks.map((m) => ({
      eventName: `${EVENT_PREFIX}${m}`,
      familyActivitySelection: token,
      threshold: { hour: Math.floor(m / 60), minute: m % 60 },
      includesPastActivity: false,
    }));
    // When the window really ends, shield again (stopMonitoring above also reports
    // intervalDidEnd, so only honour it near the real end).
    const relockAt = (end: number) =>
      ScreenTime.configureActions({
        activityName: ACTIVITY,
        callbackName: 'intervalDidEnd',
        actions: [{ type: 'blockSelection', familyActivitySelectionId: SELECTION_ID, neverTriggerBefore: new Date(end - 120_000) }],
      });

    // One window from now that doesn't reset at midnight, so usage carries across days.
    const end = now + WINDOW_MS;
    relockAt(end);
    try {
      await ScreenTime.startMonitoring(
        ACTIVITY,
        { intervalStart: dateParts(new Date(now)), intervalEnd: dateParts(new Date(end)), repeats: false },
        events,
      );
      monitorUntil = end;
      rememberMode('week', end);
      return end;
    } catch {
      // iOS refused the long window: fall back to a daily window (re-locks at midnight).
    }
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    relockAt(midnight.getTime());
    await ScreenTime.startMonitoring(
      ACTIVITY,
      { intervalStart: { hour: 0, minute: 0, second: 0 }, intervalEnd: { hour: 23, minute: 59, second: 59 }, repeats: true },
      events,
    );
    monitorUntil = midnight.getTime();
    rememberMode('day', monitorUntil);
    return monitorUntil;
  },
};

function safe<T>(f: () => T, fallback: T): T {
  try {
    return f();
  } catch {
    return fallback;
  }
}

screenTime.diagnose = () => {
  const auth = safe(() => ScreenTime.getAuthorizationStatus(), -1);
  const token = safe(() => ScreenTime.getFamilyActivitySelectionId(SELECTION_ID), undefined);
  const meta = safe(() => ScreenTime.activitySelectionMetadata({ activitySelectionId: SELECTION_ID }), undefined);
  const picked = `${meta ? `${meta.applicationCount}/${meta.categoryCount}/${meta.webDomainCount}` : '?'} 토큰${token ? token.length : '없음'}`;
  const shield = safe(() => (ScreenTime.isShieldActive() ? '켜짐' : '꺼짐'), '?');
  const monitors = safe(() => ScreenTime.getActivities().length, -1);
  const last = safe(
    () => ScreenTime.userDefaultsGet<{ triggeredBy?: string; blockedAt?: string; blocklistAppCount?: number }>('lastBlockUpdate'),
    undefined,
  );
  const lastText = last
    ? `${(last.triggeredBy ?? '?').replace('actions_for_', '확장:').replace(`${ACTIVITY}_`, '')} ${last.blocklistAppCount ?? '?'}개 ${(last.blockedAt ?? '').slice(11, 19)}`
    : '없음';
  const mon = safe(() => ScreenTime.userDefaultsGet<{ mode?: string; until?: number }>('wordscrollMonitor'), undefined);
  const until = mon?.until ? new Date(mon.until) : null;
  const monText = mon?.mode
    ? `${mon.mode}${until ? ` ~${until.getMonth() + 1}/${until.getDate()} ${String(until.getHours()).padStart(2, '0')}:${String(until.getMinutes()).padStart(2, '0')}` : ''}`
    : '기록없음';
  const ota = safe(() => (Updates.updateId ?? 'embedded').slice(0, 8), '?');
  return `권한 ${auth === 2 ? 'O' : auth} · 선택 ${picked} · 잠금 ${shield} · 모니터 ${monitors}(${monText}) · 마지막잠금변경 ${lastText} · v${ota}`;
};

function pick(): AppBlocker {
  if (Platform.OS !== 'ios' || !screenTimeBuild) return simulated;
  try {
    return ScreenTime.isAvailable() ? screenTime : simulated;
  } catch {
    return simulated;
  }
}

export const blocker: AppBlocker = pick();
