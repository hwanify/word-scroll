import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

/** How many of the 3 right answers a review word has: three short bars, green when it is learned. */
export function StepBars({ step }: { step: number }) {
  return (
    <View style={styles.bars} accessibilityElementsHidden>
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.bar, i < step && { backgroundColor: step >= 3 ? colors.good : colors.accent }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: 'row', gap: 3 },
  bar: { width: 14, height: 4, borderRadius: 2, backgroundColor: '#333845' },
});
