import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { Tap } from '@/components/Tap';
import { DarkScreen, DText, dark } from '@/components/dark';
import { Overflow } from '@/components/Overflow';
import { APP_NAME } from '@/constants';
import { rightToday } from '@/core/review';
import { daySummary, summaryLines } from '@/core/summary';
import { wordById } from '@/core/words';
import { closeScreen } from '@/navigation';
import { useAppStore, useNow } from '@/store/app-store';
import { colors } from '@/theme';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** Today's summary as one big card: words and the minutes they opened, then the words themselves. */
export default function SummaryCard() {
  const now = useNow(60_000);
  const time = useAppStore((s) => s.time);
  const study = useAppStore((s) => s.study);
  const s = daySummary(time, now);
  const d = new Date(s.day);
  const words = rightToday(study, now).flatMap((id) => wordById(id)?.word ?? []);

  return (
    <DarkScreen
      title="오늘의 결산"
      fill
      right={
        <Tap accessibilityLabel="닫기" onPress={closeScreen} hitSlop={12}>
          <Ionicons name="close" size={26} color={dark.mute} />
        </Tap>
      }
    >
      <View style={styles.card}>
        <View style={styles.top}>
          <DText style={styles.small} maxFontSizeMultiplier={1.3}>
            {d.getMonth() + 1}월 {d.getDate()}일 ({WEEKDAYS[d.getDay()]})
          </DText>
          {s.streak > 0 && (
            <DText style={styles.small} maxFontSizeMultiplier={1.3}>
              연속 {s.streak}일
            </DText>
          )}
        </View>
        <DText style={styles.big} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={2}>
          {summaryLines(s)}
        </DText>
        <Overflow color={colors.accent} style={styles.list}>
          {words.length > 0 && <DText style={[styles.words, wordsSize(words.length)]} maxFontSizeMultiplier={words.length <= 24 ? 1.2 : 1.6}>{words.join(', ')}</DText>}
        </Overflow>
        <DText style={styles.small}>{APP_NAME}</DText>
      </View>
    </DarkScreen>
  );
}

/** A few words fill the card; many still fit it. */
function wordsSize(n: number) {
  return n <= 12 ? { fontSize: 28, lineHeight: 42 } : n <= 24 ? { fontSize: 24, lineHeight: 37 } : { fontSize: 20, lineHeight: 32 };
}

const styles = StyleSheet.create({
  card: { flex: 1, backgroundColor: colors.accent, borderRadius: 28, padding: 24 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  small: { color: colors.onCard, fontWeight: '600', fontSize: 14 },
  big: { fontWeight: '900', fontSize: 46, letterSpacing: -1.6, lineHeight: 58, marginTop: 28 },
  list: { marginTop: 24, marginBottom: 14 },
  words: { fontWeight: '600', color: colors.onCard, paddingTop: 24, borderTopWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.35)' },
});
