import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Tap } from '@/components/Tap';
import { DarkScreen, DText, dark } from '@/components/dark';
import { Overflow } from '@/components/Overflow';
import { APP_NAME } from '@/constants';
import { rightOn } from '@/core/review';
import { daySummary, summaryLines, summaryTitle } from '@/core/summary';
import { wordById } from '@/core/words';
import { closeScreen } from '@/navigation';
import { useAppStore, useNow } from '@/store/app-store';
import { colors } from '@/theme';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/**
 * A day's summary as one big card: words and the minutes they opened, then the words themselves.
 * Today's, unless a notice says which day it was about (it can be tapped the next morning).
 */
export default function SummaryCard() {
  const now = useNow(60_000);
  const time = useAppStore((s) => s.time);
  const study = useAppStore((s) => s.study);
  const { day } = useLocalSearchParams<{ day?: string }>();
  const at = Number(day) || now;
  const s = daySummary(time, at);
  const d = new Date(s.day);
  const words = rightOn(study, at).flatMap((id) => wordById(id)?.word ?? []);

  return (
    <DarkScreen
      title={summaryTitle(s.day, now)}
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
          {s.streak > 1 && (
            <DText style={styles.small} maxFontSizeMultiplier={1.3}>
              연속 {s.streak}일
            </DText>
          )}
        </View>
        {/* Big already: with large text "단어 200개로" must still fit its line. */}
        <DText style={styles.big} maxFontSizeMultiplier={1.05} adjustsFontSizeToFit numberOfLines={2}>
          {summaryLines(s)}
        </DText>
        <Overflow color={colors.accent} style={styles.list}>
          {words.length > 0 && <DText style={[styles.words, wordsSize(words.length)]} maxFontSizeMultiplier={words.length <= 24 ? 1.2 : 1.6}>{words.map(oneLine).join(', ')}</DText>}
        </Overflow>
        <DText style={styles.small}>{APP_NAME}</DText>
      </View>
    </DarkScreen>
  );
}

/** Keeps "at a time" on one line, so it doesn't read as two entries. Long ones may still wrap. */
function oneLine(word: string): string {
  return word.length <= 16 ? word.replaceAll(' ', '\u00A0') : word;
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
