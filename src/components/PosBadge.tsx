import { Platform, StyleSheet, View } from 'react-native';

import { POS_LABEL, POS_SHORT, type Pos } from '@/core/words';

import { T } from './ui';

/**
 * Part of speech as one letter in a circle (명 동 형 부 전 접).
 * `on="card"` for the colored word cards, `on="dark"` for the dark lists.
 */
export function PosBadge({ pos, on = 'dark', size = 20 }: { pos: Pos; on?: 'card' | 'dark'; size?: number }) {
  const card = on === 'card';
  return (
    <View
      accessible
      accessibilityLabel={POS_LABEL[pos]}
      style={[
        styles.badge,
        { width: size, height: size, borderRadius: size / 2 },
        card ? { backgroundColor: 'rgba(255,255,255,0.22)' } : { backgroundColor: '#262A33', borderWidth: 1, borderColor: '#363B46' },
      ]}
    >
      <T
        style={[
          styles.text,
          {
            fontSize: Math.round(size * 0.55),
            color: card ? '#FFFFFF' : '#C9CDD6',
            // iOS draws Hangul in the system font a little high in its line box; nudge it down.
            transform: Platform.OS === 'ios' ? [{ translateY: size * 0.06 }] : undefined,
          },
        ]}
        maxFontSizeMultiplier={1}
      >
        {POS_SHORT[pos]}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center' },
  text: { fontWeight: '900', textAlign: 'center', includeFontPadding: false },
});
