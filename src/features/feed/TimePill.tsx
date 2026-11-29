import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { MAX_TIME_MIN } from '@/constants';
import { useAppStore } from '@/store/app-store';
import { colors } from '@/theme';

/** Remaining time as a small bar at the top of the feed. Shows ▲ for a moment after charging. */
export function TimePill() {
  const sec = useAppStore((s) => s.time.remainingSec);
  const min = Math.floor(sec / 60);
  const prev = useRef(min);
  const [up, setUp] = useState(false);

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

  const open = min >= 1;
  return (
    <View style={styles.pill} accessibilityLabel={`남은 시간 ${min}분`}>
      <Ionicons name={open ? 'lock-open' : 'lock-closed'} size={14} color={open ? colors.charge : colors.nightMute} />
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.min(100, (min / MAX_TIME_MIN) * 100)}%` }]} />
      </View>
      <T style={[styles.text, up && { color: '#3BE08A' }]}>
        {min}분{up ? ' ▲' : ''}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 999, paddingVertical: 7, paddingHorizontal: 12 },
  track: { width: 56, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' },
  fill: { height: 6, backgroundColor: '#3BE08A', borderRadius: 3 },
  text: { color: colors.white, fontWeight: '800', fontSize: 14 },
});
