import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Muted, Row, Screen, T } from '@/components/ui';
import { APP_NAME } from '@/constants';
import { daySummary } from '@/core/summary';
import { closeScreen } from '@/navigation';
import { useAppStore, useNow } from '@/store/app-store';
import { colors, radius } from '@/theme';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** Today's summary card, 9:16 like an Instagram story. Preview only for now (no sharing yet). */
export default function SummaryCard() {
  const now = useNow(60_000);
  const time = useAppStore((s) => s.time);
  const s = daySummary(time, now);
  const d = new Date(s.day);

  return (
    <Screen footer={<Button label="닫기" variant="quiet" onPress={closeScreen} />}>
      <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <T style={{ fontSize: 18, fontWeight: '800' }}>오늘의 결산</T>
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={closeScreen} hitSlop={12}>
          <Ionicons name="close" size={24} color={colors.mute} />
        </Pressable>
      </Row>

      <View style={styles.card}>
        <T style={styles.date}>
          {d.getMonth() + 1}월 {d.getDate()}일 ({WEEKDAYS[d.getDay()]})
        </T>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <T style={styles.label}>오늘 릴스</T>
          <T style={styles.big}>{s.minutes}분</T>
          <T style={styles.equals}>=</T>
          <T style={styles.label}>토익 단어</T>
          <T style={styles.big}>{s.words}개</T>
        </View>
        <View style={styles.streak}>
          <Ionicons name="flame" size={18} color={colors.white} />
          <T style={styles.streakText}>연속 {s.streak}일</T>
        </View>
        <T style={styles.brand}>{APP_NAME}</T>
      </View>

      {s.words === 0 && <Muted style={{ textAlign: 'center', marginTop: 12 }}>오늘은 아직 맞힌 단어가 없어요.</Muted>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 340,
    aspectRatio: 9 / 16,
    alignSelf: 'center',
    backgroundColor: colors.accent,
    borderRadius: radius.lg,
    padding: 28,
  },
  date: { color: 'rgba(255,255,255,0.8)', fontWeight: '700', fontSize: 15 },
  label: { color: 'rgba(255,255,255,0.85)', fontWeight: '700', fontSize: 18 },
  big: { color: colors.white, fontWeight: '900', fontSize: 64, letterSpacing: -2, lineHeight: 72 },
  equals: { color: 'rgba(255,255,255,0.6)', fontWeight: '800', fontSize: 32, marginVertical: 4 },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  streakText: { color: colors.white, fontWeight: '800', fontSize: 15 },
  brand: { color: 'rgba(255,255,255,0.75)', fontWeight: '800', fontSize: 14, marginTop: 18 },
});
