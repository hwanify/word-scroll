import { Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { colors } from '@/theme';

/**
 * Shown in the feed when the learned-word count reaches 10, 30, 50, 100, … Just the number, on the
 * same yellow that marks the word in every example sentence.
 */
export function MilestoneCard({ count, onNext }: { count: number; onNext: () => void }) {
  return (
    <View style={styles.card}>
      <View style={styles.body} accessible accessibilityLabel={`단어 ${count}개를 외웠어요`}>
        <T style={[styles.count, count >= 1000 && { fontSize: 68 }]} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={1}>
          {count.toLocaleString('ko-KR')}개
        </T>
        <T style={styles.sub}>외웠어요</T>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="다음 단어" onPress={onNext} style={styles.next} hitSlop={8}>
        <T style={styles.nextText}>위로 넘겨서 다음 단어</T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 28, padding: 24, backgroundColor: colors.mark },
  body: { flex: 1, justifyContent: 'center' },
  count: { color: colors.ink, fontSize: 84, fontWeight: '900', letterSpacing: -3 },
  sub: { color: colors.ink, fontSize: 24, fontWeight: '800', marginTop: 2 },
  next: { paddingVertical: 8 },
  nextText: { color: 'rgba(20,22,27,0.7)', fontWeight: '700' },
});
