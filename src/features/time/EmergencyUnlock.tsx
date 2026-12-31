import { useState } from 'react';

import { DRow } from '@/components/dark';
import { EMERGENCY_GRANT_SEC } from '@/constants';
import { emergencyLeft } from '@/core/charge';
import { syncLock } from '@/lock/sync';
import { useAppStore, useNow } from '@/store/app-store';

const MINUTES = Math.round(EMERGENCY_GRANT_SEC / 60);

/**
 * For when you really need the apps without a quiz (so the app doesn't get deleted in a hurry):
 * one tap opens them for 5 minutes, once a day. Not shown while they are open anyway, so the
 * one time can't be used up by mistake.
 */
export function EmergencyUnlock() {
  const now = useNow(30_000);
  const time = useAppStore((s) => s.time);
  const unlock = useAppStore((s) => s.emergencyUnlock);
  const [done, setDone] = useState(false);

  const open = () => {
    if (!unlock()) return;
    setDone(true);
    void syncLock();
  };

  if (time.remainingSec >= 60) return done ? <DRow title="긴급 해제" sub={`${MINUTES}분 동안 열려요`} /> : null;
  if (emergencyLeft(time, now) <= 0) return <DRow title="긴급 해제" sub="내일 다시 쓸 수 있어요" />;
  return <DRow title="긴급 해제" sub="쓰면 내일 다시 생겨요" action={{ label: `${MINUTES}분 열기`, onPress: open }} />;
}
