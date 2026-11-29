import { useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';

import { T } from '@/components/ui';
import { colors } from '@/theme';

/** "+1분 충전" floating up and fading out after a right answer. */
export function ChargeBurst({ text }: { text: string }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 850, useNativeDriver: true }).start();
  }, [t]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.wrap,
        {
          opacity: t.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [8, -36] }) },
            { scale: t.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.8, 1.08, 1] }) },
          ],
        },
      ]}
    >
      <T style={styles.text}>{text}</T>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', alignSelf: 'center', top: -8, backgroundColor: colors.charge, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
  text: { color: colors.white, fontWeight: '800', fontSize: 15 },
});
