import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, H2, Muted, Row, Screen, T } from '@/components/ui';
import { REVIEW_DAYS, type ReviewItem } from '@/core/review';
import { wordById, type Word } from '@/core/words';
import { closeScreen, goHome } from '@/navigation';
import { useAppStore, useNow } from '@/store/app-store';
import { colors, radius } from '@/theme';

/** Missed words grouped by when they come back: now, in 3 days, in 7 days. */
export default function Review() {
  const now = useNow(60_000);
  const study = useAppStore((s) => s.study);
  const rows = Object.entries(study.review)
    .map(([id, r]) => ({ w: wordById(id), r }))
    .filter((x): x is { w: Word; r: ReviewItem } => !!x.w);
  const isDue = (r: ReviewItem) => r.step === 0 || r.due <= now;
  const groups = [
    { title: '지금', items: rows.filter((x) => isDue(x.r)) },
    { title: `${REVIEW_DAYS[1]}일 간격`, items: rows.filter((x) => !isDue(x.r) && x.r.step === 1) },
    { title: `${REVIEW_DAYS[2]}일 간격`, items: rows.filter((x) => !isDue(x.r) && x.r.step === 2) },
  ];
  const dueNow = groups[0].items.length;

  return (
    <Screen footer={dueNow > 0 ? <Button label={`복습 ${dueNow}개 풀기`} onPress={goHome} /> : null}>
      <Row style={{ justifyContent: 'space-between' }}>
        <H2>복습</H2>
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={closeScreen} hitSlop={12}>
          <Ionicons name="close" size={24} color={colors.mute} />
        </Pressable>
      </Row>
      <Muted style={{ marginTop: 4 }}>틀린 단어는 다음 세션 → 3일 뒤 → 7일 뒤 다시 나와요. 피드에서 먼저 나와요.</Muted>
      {rows.length === 0 && <Muted style={{ marginTop: 40, textAlign: 'center' }}>아직 복습할 단어가 없어요.</Muted>}
      {groups.map((g) =>
        g.items.length === 0 ? null : (
          <View key={g.title} style={{ marginTop: 20 }}>
            <T style={{ fontWeight: '800', fontSize: 14 }}>
              {g.title} <T style={{ color: colors.accent, fontWeight: '800' }}>{g.items.length}</T>
            </T>
            {g.items.map(({ w, r }) => (
              <View key={w.id} style={styles.row}>
                <T style={{ fontWeight: '800' }}>{w.word}</T>
                <Muted style={{ flex: 1, fontSize: 13 }} numberOfLines={1}>
                  {w.meaning}
                </Muted>
                <Muted style={{ fontSize: 12, fontWeight: '700' }}>{isDue(r) ? `틀림 ${r.misses}` : dateLabel(r.due)}</Muted>
              </View>
            ))}
          </View>
        ),
      )}
    </Screen>
  );
}

function dateLabel(ms: number): string {
  const d = new Date(ms);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.dim, padding: 14 },
});
