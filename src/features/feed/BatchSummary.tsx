import { Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { formatMinutes } from '@/core/format';
import { colors } from '@/theme';

import { Steps } from './Steps';

import type { FeedItem } from '@/core/feed';

/** Shown after each batch, laid out like a word card: which ones were right, then the time they added. */
export function BatchSummary({ item, onNext }: { item: Extract<FeedItem, { kind: 'summary' }>; onNext: () => void }) {
  const score = `${item.size}개 중 ${item.right}개`;
  return (
    <View style={styles.card}>
      <Steps on={item.results} label={`${score} 정답`} color="#3BE08A" />
      <View style={styles.body}>
        <T style={styles.big} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={1}>
          {item.added > 0 ? `+${formatMinutes(item.added)}` : score}
        </T>
        <T style={styles.sub}>{item.added > 0 ? `${score} 맞혔어요` : item.right > 0 ? '시간이 가득 찼어요' : '이번엔 못 맞혔어요'}</T>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="다음 단어" onPress={onNext} style={styles.next} hitSlop={8}>
        <T style={styles.nextText}>위로 넘겨서 다음 {item.size}개</T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 28, padding: 24, backgroundColor: '#1E222B' },
  body: { flex: 1, justifyContent: 'center' },
  big: { color: colors.white, fontSize: 64, fontWeight: '900', letterSpacing: -2 },
  sub: { color: 'rgba(255,255,255,0.8)', fontSize: 20, fontWeight: '700', marginTop: 4 },
  next: { paddingVertical: 8 },
  nextText: { color: 'rgba(255,255,255,0.85)', fontWeight: '700' },
});
