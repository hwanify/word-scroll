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
        <T style={styles.title}>
          {item.size}개 중 {item.right}개 맞혔어요
        </T>
        <T style={styles.plus}>{item.added > 0 ? `+${formatMinutes(item.added)} 충전` : item.right > 0 ? '시간이 가득 차 있어요' : '이번엔 충전이 없어요'}</T>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="다음 단어" onPress={onNext} style={styles.next}>
        <T style={styles.nextText}>다음 {item.size}개 풀기</T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 28, padding: 24, backgroundColor: '#1E222B', borderWidth: 1, borderColor: colors.nightLine },
  title: { color: colors.white, fontSize: 26, fontWeight: '900' },
  plus: { color: '#3BE08A', fontSize: 22, fontWeight: '900', marginTop: 8 },
  next: { alignItems: 'center', paddingVertical: 10 },
  nextText: { color: colors.white, fontWeight: '800' },
});
