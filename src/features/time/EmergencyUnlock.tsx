import { useEffect, useState } from 'react';

import { DRow, DText } from '@/components/dark';
import { EMERGENCY_GRANT_SEC, EMERGENCY_WAIT_SEC } from '@/constants';
import { emergencyLeft } from '@/core/charge';
import { syncLock } from '@/lock/sync';
import { useAppStore, useNow } from '@/store/app-store';

const MINUTES = Math.round(EMERGENCY_GRANT_SEC / 60);

/**
 * For when you really need the apps without a quiz (so the app doesn't get deleted in a
 * hurry): wait 30 seconds, then the apps open for 5 minutes. Once a day.
 */
export function EmergencyUnlock() {
  const now = useNow(30_000);
  const time = useAppStore((s) => s.time);
  const unlock = useAppStore((s) => s.emergencyUnlock);
  /** When the 30-second wait ends (wall clock, so it holds even if the app was in the background). */
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [wait, setWait] = useState(EMERGENCY_WAIT_SEC);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (endsAt === null) return;
    const id = setInterval(() => {
      const left = Math.ceil((endsAt - Date.now()) / 1000);
      if (left > 0) {
        setWait(left);
        return;
      }
      clearInterval(id);
      setEndsAt(null);
      if (unlock()) {
        setDone(true);
        void syncLock();
      }
    }, 250);
    return () => clearInterval(id);
  }, [endsAt, unlock]);

  const start = () => {
    setWait(EMERGENCY_WAIT_SEC);
    setEndsAt(Date.now() + EMERGENCY_WAIT_SEC * 1000);
  };

  const used = emergencyLeft(time, now) <= 0;
  const waiting = endsAt !== null;
  return (
    <DRow
      title="긴급 해제"
      sub={
        done
          ? `${MINUTES}분 동안 열려요`
          : used
            ? '오늘은 이미 썼어요'
            : waiting
              ? `${wait}초 뒤에 ${MINUTES}분 열려요`
              : `${EMERGENCY_WAIT_SEC}초 기다리면 ${MINUTES}분 열려요. 하루 1번`
      }
      onPress={done || used ? undefined : waiting ? () => setEndsAt(null) : start}
      right={waiting ? <DText style={{ fontWeight: '600' }}>취소</DText> : null}
    />
  );
}
