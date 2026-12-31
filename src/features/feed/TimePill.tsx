import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { formatMinutes } from '@/core/format';
import { useAppStore, useMaxSec } from '@/store/app-store';
import { colors } from '@/theme';

/** Remaining time as a small bar at the top of the feed. It grows, and the number turns green for a moment, when time is added. */
export function TimePill() {
  const sec = useAppStore((s) => s.time.remainingSec);
  const min = Math.floor(sec / 60);
  const prev = useRef(min);
  const [up, setUp] = useState(false);
  const part = Math.min(1, (min * 60) / useMaxSec());
  const [fill] = useState(() => new Animated.Value(part));

  useEffect(() => {
    // Width can't run on the native driver.
    Animated.timing(fill, { toValue: part, duration: 500, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [part, fill]);

  useEffect(() => {
    const rose = min > prev.current;
    prev.current = min;
    if (!rose) return;
    const on = setTimeout(() => setUp(true), 0);
    const off = setTimeout(() => setUp(false), 1500);
    return () => {
      clearTimeout(on);
      clearTimeout(off);
    };
  }, [min]);

  return (
    <View style={styles.pill} accessible accessibilityLabel={`남은 시간 ${formatMinutes(sec)}`}>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, { width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
      </View>
      <T style={[styles.text, up && { color: colors.good }]}>
        {formatMinutes(sec)}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 999, paddingVertical: 7, paddingHorizontal: 12 },
  track: { width: 56, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' },
  fill: { height: 6, backgroundColor: colors.good, borderRadius: 3 },
  text: { color: colors.white, fontWeight: '700', fontSize: 14, fontVariant: ['tabular-nums'] },
});
