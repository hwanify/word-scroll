import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { DarkScreen, DMuted, DText, dark } from '@/components/dark';
import { APP_NAME } from '@/constants';
import { daySummary } from '@/core/summary';
import { closeScreen } from '@/navigation';
import { useAppStore, useNow } from '@/store/app-store';
import { colors } from '@/theme';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** Today's summary card, 9:16 like a story, in the word feed's look. (Sharing is on hold.) */
export default function SummaryCard() {
  const now = useNow(60_000);
  const time = useAppStore((s) => s.time);
  const s = daySummary(time, now);
  const d = new Date(s.day);

  return (
    <DarkScreen
      title="오늘의 결산"
      right={
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={closeScreen} hitSlop={12}>
          <Ionicons name="close" size={26} color={dark.mute} />
        </Pressable>
      }
    >
      <View style={styles.card} accessible accessibilityLabel={`${d.getMonth() + 1}월 ${d.getDate()}일 오늘 릴스 ${s.minutes}분, 영어 단어 ${s.words}개, 연속 ${s.streak}일`}>
        <View style={styles.top}>
          <DText style={styles.date} maxFontSizeMultiplier={1.3}>
            {d.getMonth() + 1}월 {d.getDate()}일 ({WEEKDAYS[d.getDay()]})
          </DText>
          <DText style={styles.date} maxFontSizeMultiplier={1.3}>
            연속 {s.streak}일
          </DText>
        </View>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <DText style={styles.label} maxFontSizeMultiplier={1.3}>
            오늘 릴스
          </DText>
          <DText style={styles.big} maxFontSizeMultiplier={1.2}>
            {s.minutes}분
          </DText>
          <View style={styles.eq}>
            <View style={styles.eqLine} />
            <DText style={styles.eqText}>=</DText>
            <View style={styles.eqLine} />
          </View>
          <DText style={styles.label} maxFontSizeMultiplier={1.3}>
            영어 단어
          </DText>
          <DText style={styles.big} maxFontSizeMultiplier={1.2}>
            {s.words}개
          </DText>
        </View>
        <DText style={styles.brand}>{APP_NAME}</DText>
      </View>
      {s.words === 0 && <DMuted style={{ textAlign: 'center', marginTop: 14 }}>오늘은 아직 맞힌 단어가 없어요</DMuted>}
    </DarkScreen>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', maxWidth: 340, aspectRatio: 9 / 16, alignSelf: 'center', backgroundColor: colors.accent, borderRadius: 28, padding: 24, marginTop: 6 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  date: { color: 'rgba(255,255,255,0.85)', fontWeight: '800', fontSize: 14 },
  label: { color: 'rgba(255,255,255,0.85)', fontWeight: '800', fontSize: 17 },
  big: { fontWeight: '900', fontSize: 62, letterSpacing: -2, lineHeight: 70 },
  eq: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 10 },
  eqLine: { flex: 1, height: 2, backgroundColor: 'rgba(255,255,255,0.25)' },
  eqText: { fontWeight: '900', fontSize: 22, color: 'rgba(255,255,255,0.7)' },
  brand: { fontWeight: '900', fontSize: 14, color: 'rgba(255,255,255,0.85)' },
});
