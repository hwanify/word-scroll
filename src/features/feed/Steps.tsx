import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

/** Thin line across the top of a feed card, one piece per question of the batch. */
export function Steps({ on, label, color = colors.white }: { on: boolean[]; label: string; color?: string }) {
  return (
    <View style={styles.row} accessible accessibilityLabel={label}>
      {on.map((x, i) => (
        <View key={i} style={[styles.piece, x && { backgroundColor: color }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4 },
  piece: { flex: 1, height: 3, borderRadius: 1.5, backgroundColor: 'rgba(255,255,255,0.25)' },
});
