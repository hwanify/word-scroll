import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet } from 'react-native';

import { Tap } from '@/components/Tap';
import { T } from '@/components/ui';
import { useAppStore } from '@/store/app-store';
import { colors } from '@/theme';

/** Words seen before the swipe is taken as known. */
const KNOWS_SWIPE = 10;

/** The line at the bottom of a feed card, with an arrow down to the next one. It mentions the swipe only while the app is new; a tap works too. */
export function NextHint({ what = '다음 단어', onPress, color = colors.onCard }: { what?: string; onPress: () => void; color?: string }) {
  const learning = useAppStore((s) => Object.values(s.time.days).reduce((n, d) => n + d.answered, 0) <= KNOWS_SWIPE);
  return (
    <Tap accessibilityLabel={what} onPress={onPress} style={styles.line} hitSlop={8}>
      <Ionicons name="arrow-down" size={18} color={color} style={styles.arrow} />
      <T style={[styles.text, { color }]}>{learning ? `넘겨서 ${what}` : what}</T>
    </Tap>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, paddingVertical: 8 },
  // The glyph has room around it: this lines the arrow up with the text above.
  arrow: { marginLeft: -3 },
  text: { fontWeight: '700' },
});
