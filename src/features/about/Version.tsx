import Constants from 'expo-constants';
import { reloadAsync, useUpdates } from 'expo-updates';
import { useState } from 'react';
import { View } from 'react-native';

import { DMuted, DRow } from '@/components/dark';
import { syncLock } from '@/lock/sync';

/**
 * Top of 설정, only when there is something to switch to: a new version is downloaded by itself
 * when the app opens, but would start only the next time the app does.
 */
export function NewVersion() {
  const { isUpdatePending } = useUpdates();
  const [failed, setFailed] = useState(false);
  if (!isUpdatePending) return null;

  const apply = async () => {
    // Time added a moment ago reaches the lock before the app restarts.
    await syncLock().catch(() => {});
    await reloadAsync().catch(() => setFailed(true));
  };

  return (
    <View style={{ marginTop: 6 }}>
      <DRow title="새 버전이 있어요" sub={failed ? '앱을 완전히 껐다 켜 주세요' : undefined} action={{ label: '적용', onPress: () => void apply() }} />
    </View>
  );
}

/** Last line of 설정: which version is running and when it came out. */
export function VersionRow({ onPress }: { onPress?: () => void }) {
  const at = useUpdates().currentlyRunning.createdAt;
  return (
    <DRow
      title={`버전 ${Constants.expoConfig?.version ?? ''}`.trim()}
      onPress={onPress}
      right={at ? <DMuted style={{ fontSize: 15 }}>{versionDate(at)}</DMuted> : null}
    />
  );
}

/** "12월 31일 10:12" */
function versionDate(d: Date): string {
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}
