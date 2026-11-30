import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { formatMinutes } from '@/core/format';
import { colors } from '@/theme';

import type { FeedItem } from '@/core/feed';

/** Shown after each batch: how it went, then the next batch follows below. */
export function BatchSummary({ item, onNext }: { item: Extract<FeedItem, { kind: 'summary' }>; onNext: () => void }) {
  return (
    <View style={styles.card}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <View style={styles.badge}>
          <Ionicons name="flash" size={34} color={colors.night} />
        </View>
        <T style={styles.title}>
          {item.size}개 중 {item.right}개 맞혔어요
        </T>
        <T style={styles.plus}>{item.added > 0 ? `+${formatMinutes(item.added)} 충전` : item.right > 0 ? '시간이 가득 차 있어요' : '이번엔 충전이 없어요'}</T>
        <T style={styles.sub}>잠긴 앱이 충전한 시간만큼 열려요.{'\n'}더 모으려면 계속 넘기세요.</T>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="다음 단어" onPress={onNext} style={styles.next}>
        <Ionicons name="arrow-up" size={18} color={colors.white} />
        <T style={styles.nextText}>다음 {item.size}개 풀기</T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 28, padding: 24, backgroundColor: '#1E222B', borderWidth: 1, borderColor: colors.nightLine },
  badge: { width: 76, height: 76, borderRadius: 24, backgroundColor: '#3BE08A', alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.white, fontSize: 26, fontWeight: '900', marginTop: 20 },
  plus: { color: '#3BE08A', fontSize: 22, fontWeight: '900', marginTop: 8 },
  sub: { color: colors.nightMute, textAlign: 'center', marginTop: 16, lineHeight: 22 },
  next: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10 },
  nextText: { color: colors.white, fontWeight: '800' },
});
