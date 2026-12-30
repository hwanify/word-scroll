import { Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { colors } from '@/theme';

/** Shown in the feed when the learned-word count reaches 10, 30, 50, 100, … Just the number, no extras. */
export function MilestoneCard({ count, onNext }: { count: number; onNext: () => void }) {
  return (
    <View style={styles.card}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }} accessible accessibilityLabel={`단어 ${count}개를 외웠어요`}>
        <T style={styles.count} maxFontSizeMultiplier={1.2}>{count.toLocaleString('ko-KR')}개</T>
        <T style={styles.title}>외웠어요</T>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="계속 풀기" onPress={onNext} style={styles.next}>
        <T style={styles.nextText}>계속 풀기</T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 28, padding: 24, backgroundColor: '#1E222B', borderWidth: 1, borderColor: colors.nightLine },
  count: { color: colors.white, fontSize: 72, fontWeight: '900', letterSpacing: -2 },
  title: { color: colors.white, fontSize: 22, fontWeight: '800', marginTop: 2 },
  next: { alignItems: 'center', paddingVertical: 10 },
  nextText: { color: colors.white, fontWeight: '800' },
});
