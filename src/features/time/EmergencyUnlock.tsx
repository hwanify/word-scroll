import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DMuted, DRow, DText } from '@/components/dark';
import { T } from '@/components/ui';
import { EMERGENCY_GRANT_SEC, EMERGENCY_WAIT_SEC } from '@/constants';
import { emergencyLeft } from '@/core/charge';
import { syncLock } from '@/lock/sync';
import { useAppStore, useNow } from '@/store/app-store';
import { colors } from '@/theme';

const MINUTES = Math.round(EMERGENCY_GRANT_SEC / 60);

/**
 * For when you really need the apps without a quiz (so the app doesn't get deleted in a
 * hurry): wait 30 seconds, then the apps open for 5 minutes. Once a day.
 */
export function EmergencyUnlock({ row = false }: { /** 설정: a list row that also says when it's used up. */ row?: boolean }) {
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
  if (row) {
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

  if (done) return <DMuted style={styles.note}>{MINUTES}분 동안 열려요.</DMuted>;
  if (used) return null;

  if (endsAt !== null) {
    return (
      <View style={styles.waitBox}>
        <T style={styles.waitText}>{wait}초 뒤에 {MINUTES}분 열려요</T>
        <Pressable accessibilityRole="button" onPress={() => setEndsAt(null)} hitSlop={10}>
          <T style={styles.link}>취소</T>
        </Pressable>
      </View>
    );
  }

  return (
    <Pressable accessibilityRole="button" onPress={start} style={styles.btn}>
      <T style={styles.link}>긴급 해제 ({EMERGENCY_WAIT_SEC}초 기다리면 {MINUTES}분, 하루 1번)</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { paddingVertical: 12, alignItems: 'center' },
  link: { color: colors.nightMute, fontWeight: '600', fontSize: 14, textDecorationLine: 'underline' },
  note: { textAlign: 'center', paddingVertical: 12, fontSize: 13 },
  waitBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, paddingVertical: 12 },
  waitText: { color: colors.white, fontWeight: '700', fontSize: 14 },
});
