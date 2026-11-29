import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { DarkCard, DarkScreen, DMuted, DSection, DText, dark } from '@/components/dark';
import { Button } from '@/components/ui';
import { type ReviewItem } from '@/core/review';
import { POS_LABEL, wordById, type Word } from '@/core/words';
import { useAppStore, useNow } from '@/store/app-store';
import { colors } from '@/theme';

/** Missed words, grouped by when they come back: now, in 3 days, in 7 days. */
export default function Review() {
  const now = useNow(60_000);
  const study = useAppStore((s) => s.study);
  const rows = Object.entries(study.review)
    .map(([id, r]) => ({ w: wordById(id), r }))
    .filter((x): x is { w: Word; r: ReviewItem } => !!x.w)
    .sort((a, b) => a.r.due - b.r.due);
  const isDue = (r: ReviewItem) => r.step === 0 || r.due <= now;
  const groups = [
    { title: '지금 다시 풀 단어', items: rows.filter((x) => isDue(x.r)), tone: colors.accent },
    { title: '3일 뒤에 다시', items: rows.filter((x) => !isDue(x.r) && x.r.step === 1), tone: '#6B7BFF' },
    { title: '7일 뒤에 다시', items: rows.filter((x) => !isDue(x.r) && x.r.step === 2), tone: '#3BE08A' },
  ];
  const dueNow = groups[0].items.length;

  return (
    <DarkScreen
      title="복습"
      footer={dueNow > 0 ? <Button label={`지금 ${dueNow}개 다시 풀기`} onPress={() => router.navigate('/')} /> : null}
    >
      <DarkCard style={styles.hero}>
        <View style={styles.heroIcon}>
          <Ionicons name="refresh" size={22} color={colors.white} />
        </View>
        <View style={{ flex: 1 }}>
          <DText style={{ fontWeight: '900', fontSize: 17 }}>{rows.length === 0 ? '복습할 단어가 없어요' : `틀린 단어 ${rows.length}개를 기억하고 있어요`}</DText>
          <DMuted style={{ marginTop: 4 }}>틀리면 바로 다음 묶음 → 3일 뒤 → 7일 뒤에 다시 나와요. 세 번 맞히면 졸업!</DMuted>
        </View>
      </DarkCard>

      {groups.map((g) =>
        g.items.length === 0 ? null : (
          <DSection key={g.title} title={`${g.title}  ${g.items.length}`}>
            {g.items.map(({ w, r }) => (
              <View key={w.id} style={[styles.row, { borderLeftColor: g.tone }]}>
                <View style={{ flex: 1 }}>
                  <DText style={styles.word}>{w.word}</DText>
                  <DMuted numberOfLines={1}>
                    {POS_LABEL[w.pos]} · {w.meaning}
                  </DMuted>
                </View>
                <View style={styles.chip}>
                  <DText style={styles.chipText}>{isDue(r) ? `틀림 ${r.misses}` : dateLabel(r.due)}</DText>
                </View>
              </View>
            ))}
          </DSection>
        ),
      )}
    </DarkScreen>
  );
}

function dateLabel(ms: number): string {
  const d = new Date(ms);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 6 },
  heroIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: dark.card, borderRadius: 18, borderWidth: 1, borderColor: dark.line, borderLeftWidth: 4, paddingVertical: 14, paddingHorizontal: 16 },
  word: { fontSize: 18, fontWeight: '900', letterSpacing: -0.3 },
  chip: { backgroundColor: dark.cardHi, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  chipText: { fontSize: 12, fontWeight: '800' },
});
