import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Tap } from '@/components/Tap';
import { DMuted, DText, dark } from '@/components/dark';
import { recentDays, streakDays } from '@/core/charge';
import { useAppStore } from '@/store/app-store';
import { colors } from '@/theme';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const HEIGHT = 56;

/** 오늘 tab: right answers of the last 7 days as thin bars. Tap a day to read its number above. */
export function WeekBars({ now }: { now: number }) {
  const time = useAppStore((s) => s.time);
  const days = recentDays(time, now);
  const today = days.length - 1;
  const [picked, setPicked] = useState<number | null>(null);
  const at = picked ?? today;
  const most = Math.max(...days.map((d) => d.correct), 1);
  const streak = streakDays(time, now);
  const name = (i: number) => (i === today ? '오늘' : `${WEEKDAYS[new Date(days[i].day).getDay()]}요일`);

  return (
    <View>
      <View style={styles.head}>
        <DMuted style={styles.label}>{name(at)} 맞힌 단어</DMuted>
        {streak > 1 && <DMuted style={styles.label}>연속 {streak}일</DMuted>}
      </View>
      <DText style={styles.count} maxFontSizeMultiplier={1.3}>
        {days[at].correct}개
      </DText>
      {/* Nothing before today (a new user): one bar says nothing the number doesn't. */}
      {days.some((d, i) => i < today && d.correct > 0) && (
        <View style={styles.bars}>
          {days.map((d, i) => (
            <Tap
              key={d.day}
              accessibilityLabel={`${name(i)} ${d.correct}개`}
              accessibilityState={{ selected: i === at }}
              onPress={() => setPicked(i === today ? null : i)}
              style={styles.day}
            >
              <View style={styles.slot}>
                <View style={[styles.bar, { height: d.correct ? Math.max(6, (d.correct / most) * HEIGHT) : 2 }, i === at && styles.barOn]} />
              </View>
              <DMuted style={[styles.weekday, i === at && { color: dark.text }]}>{WEEKDAYS[new Date(d.day).getDay()]}</DMuted>
            </Tap>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { fontSize: 14, fontWeight: '600' },
  count: { fontSize: 28, fontWeight: '800', letterSpacing: -0.6, marginTop: 2 },
  // Pulled out a little so the first and last bars line up with the text edges.
  bars: { flexDirection: 'row', marginTop: 14, marginHorizontal: -14 },
  day: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  slot: { height: HEIGHT, justifyContent: 'flex-end' },
  bar: { width: 18, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: '#5E6675' },
  barOn: { backgroundColor: colors.accent },
  weekday: { fontSize: 13, marginTop: 6 },
});
