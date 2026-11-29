import { router } from 'expo-router';

import { Button, H1, Muted, Screen, T } from '@/components/ui';
import { APP_NAME } from '@/constants';
import { formatMinutes } from '@/core/format';
import { EmergencyUnlock } from '@/features/time/EmergencyUnlock';
import { useAppStore } from '@/store/app-store';

export default function Home() {
  const remaining = useAppStore((s) => s.time.remainingSec);
  return (
    <Screen
      footer={
        <>
          <Button label="단어 풀고 충전하기" onPress={() => router.push('/quiz')} />
          {remaining < 60 && <EmergencyUnlock />}
        </>
      }
    >
      <H1 style={{ marginTop: 40 }}>{APP_NAME}</H1>
      <Muted>토익 단어를 맞히면 잠긴 앱이 열려요.</Muted>
      <T style={{ marginTop: 24, fontSize: 18, fontWeight: '800' }}>남은 시간 {formatMinutes(remaining)}</T>
    </Screen>
  );
}
