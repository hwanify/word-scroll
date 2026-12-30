import { StyleSheet } from 'react-native';

import { Tap } from '@/components/Tap';
import { T } from '@/components/ui';
import { useAppStore } from '@/store/app-store';
import { colors } from '@/theme';

/** Words seen before the swipe is taken as known. */
const KNOWS_SWIPE = 10;

/** The line at the bottom of a feed card. It says how to swipe only while the app is new; a tap works too. */
export function NextHint({ what = '다음 단어', onPress, color = colors.onCard }: { what?: string; onPress: () => void; color?: string }) {
  const learning = useAppStore((s) => Object.values(s.time.days).reduce((n, d) => n + d.answered, 0) <= KNOWS_SWIPE);
  return (
    <Tap accessibilityLabel={what} onPress={onPress} style={styles.line} hitSlop={8}>
      <T style={[styles.text, { color }]}>{learning ? `위로 넘겨서 ${what}` : what}</T>
    </Tap>
  );
}

const styles = StyleSheet.create({
  line: { marginTop: 10, paddingVertical: 8 },
  text: { fontWeight: '700' },
});
