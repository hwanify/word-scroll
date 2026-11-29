import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Muted, T } from '@/components/ui';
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
export function EmergencyUnlock({ showUsed = false, dark = false }: { showUsed?: boolean; dark?: boolean }) {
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

  const mute = dark ? { color: colors.nightMute } : null;
  const ink = dark ? { color: colors.white } : null;
  if (done) return <Muted style={[styles.note, mute]}>{MINUTES}분 동안 열려요.</Muted>;
  if (emergencyLeft(time, now) <= 0) {
    return showUsed ? <Muted style={[styles.note, mute]}>오늘 긴급 해제를 이미 썼어요. 내일 다시 쓸 수 있어요.</Muted> : null;
  }

  if (endsAt !== null) {
    return (
      <View style={styles.waitBox}>
        <T style={[styles.waitText, ink]}>{wait}초 뒤에 {MINUTES}분 열려요</T>
        <Pressable accessibilityRole="button" onPress={() => setEndsAt(null)} hitSlop={10}>
          <T style={[styles.cancel, mute]}>취소</T>
        </Pressable>
      </View>
    );
  }

  return (
    <Pressable accessibilityRole="button" onPress={start} style={styles.btn}>
      <T style={[styles.link, mute]}>긴급 해제 ({EMERGENCY_WAIT_SEC}초 기다리면 {MINUTES}분, 하루 1번)</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { paddingVertical: 12, alignItems: 'center' },
  link: { color: colors.mute, fontWeight: '600', fontSize: 14, textDecorationLine: 'underline' },
  note: { textAlign: 'center', paddingVertical: 12, fontSize: 13 },
  waitBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, paddingVertical: 12 },
  waitText: { fontWeight: '700', fontSize: 14 },
  cancel: { color: colors.mute, fontWeight: '600', fontSize: 14, textDecorationLine: 'underline' },
});
