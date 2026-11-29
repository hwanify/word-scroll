import { router } from 'expo-router';

import { Button, H1, Muted, Screen } from '@/components/ui';
import { APP_NAME } from '@/constants';

export default function Home() {
  return (
    <Screen footer={<Button label="단어 풀고 충전하기" onPress={() => router.push('/quiz')} />}>
      <H1 style={{ marginTop: 40 }}>{APP_NAME}</H1>
      <Muted>토익 단어를 맞히면 잠긴 앱이 열려요.</Muted>
    </Screen>
  );
}
