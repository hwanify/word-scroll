import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Muted, Ring, Row, Screen, T } from '@/components/ui';
import { APP_NAME } from '@/constants';
import { formatMinutes } from '@/core/format';
import { useHome } from '@/features/home/useHome';
import { EmergencyUnlock } from '@/features/time/EmergencyUnlock';
import { useAppStore } from '@/store/app-store';
import { colors } from '@/theme';

export default function Home() {
  const onboarded = useAppStore((s) => s.onboarded);
  if (!onboarded) return <Redirect href="/onboarding" />;
  return <HomeScreen />;
}

function HomeScreen() {
  const h = useHome();
  return (
    <Screen
      footer={
        <>
          <Button
            label="단어 풀고 충전하기"
            icon={<Ionicons name="flash" size={18} color={colors.white} />}
            onPress={() => router.push('/quiz')}
          />
          {!h.open && <EmergencyUnlock />}
        </>
      }
    >
      <Row style={{ justifyContent: 'space-between' }}>
        <T style={styles.brand}>{APP_NAME}</T>
        <Pressable accessibilityRole="button" accessibilityLabel="설정" onPress={() => router.push('/settings')} hitSlop={12}>
          <Ionicons name="settings-outline" size={22} color={colors.mute} />
        </Pressable>
      </Row>

      <View style={styles.ringBox}>
        <Ring ratio={h.ratio} color={h.open ? colors.charge : colors.dim}>
          <Muted style={{ fontSize: 13, fontWeight: '700' }}>남은 시간</Muted>
          <T style={styles.remaining}>{formatMinutes(h.remainingSec)}</T>
          <Row style={{ gap: 4 }}>
            <Ionicons name={h.open ? 'lock-open' : 'lock-closed'} size={13} color={h.open ? colors.charge : colors.mute} />
            <T style={{ fontSize: 13, fontWeight: '700', color: h.open ? colors.charge : colors.mute }}>{h.open ? '열림' : '잠김'}</T>
          </Row>
        </Ring>
        <Muted style={styles.hint}>{h.open ? '잠긴 앱을 쓴 만큼 줄어들어요.' : '단어 1개 맞히면 1분 열려요.'}</Muted>
      </View>

      <Row style={{ gap: 10 }}>
        <Stat label="오늘 맞힌 단어" value={`${h.today.correct}개`} />
        <Stat label="연속 기록" value={`${h.streak}일`} />
        <Stat label="복습할 단어" value={`${h.due}개`} />
      </Row>

      {h.needsApps && (
        <Pressable accessibilityRole="button" onPress={() => router.push('/settings')}>
          <Card style={styles.warn}>
            <Ionicons name="alert-circle" size={18} color={colors.wrong} />
            <T style={{ flex: 1, fontWeight: '600', fontSize: 14 }}>잠글 앱을 아직 고르지 않았어요. 설정에서 골라 주세요.</T>
          </Card>
        </Pressable>
      )}

      <Pressable accessibilityRole="button" onPress={() => router.push('/card')} style={{ marginTop: 12 }}>
        <Card style={styles.cardLink}>
          <Ionicons name="calendar-outline" size={18} color={colors.ink} />
          <T style={{ flex: 1, fontWeight: '700' }}>오늘 결산 카드</T>
          <Ionicons name="chevron-forward" size={18} color={colors.mute} />
        </Card>
      </Pressable>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card style={{ flex: 1, paddingVertical: 14, paddingHorizontal: 12 }}>
      <Muted style={{ fontSize: 12 }}>{label}</Muted>
      <T style={{ fontSize: 20, fontWeight: '800', marginTop: 2 }}>{value}</T>
    </Card>
  );
}

const styles = StyleSheet.create({
  brand: { fontSize: 18, fontWeight: '800', letterSpacing: -0.4 },
  ringBox: { alignItems: 'center', paddingTop: 28, paddingBottom: 24 },
  remaining: { fontSize: 40, fontWeight: '800', letterSpacing: -1, marginVertical: 2 },
  hint: { marginTop: 14, fontSize: 13 },
  warn: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardLink: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
