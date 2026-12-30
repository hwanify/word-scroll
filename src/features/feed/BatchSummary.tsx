import { Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { colors } from '@/theme';

import { Result } from './Result';
import { Steps } from './Steps';

import type { FeedItem } from '@/core/feed';

/** Shown after each batch, laid out like a word card: which ones were right, then the time they added. */
export function BatchSummary({ item, onNext }: { item: Extract<FeedItem, { kind: 'summary' }>; onNext: () => void }) {
  const score = `${item.size}개 중 ${item.right}개`;
  return (
    <View style={styles.card}>
      <Steps on={item.results} label={`${score} 정답`} color={colors.good} />
      <View style={styles.body}>
        <Result size={item.size} right={item.right} added={item.added} />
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
  next: { paddingVertical: 8 },
  nextText: { color: 'rgba(255,255,255,0.85)', fontWeight: '700' },
});
