import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DarkScreen, DMuted, DText, dark } from '@/components/dark';
import { Button } from '@/components/ui';
import { startOfDay } from '@/core/dates';
import { reviewOrder, rightsToGo, type ReviewItem } from '@/core/review';
import { PosBadge } from '@/components/PosBadge';
import { wordById, type Word } from '@/core/words';
import { Example } from '@/features/feed/Example';
import { useAppStore, useNow } from '@/store/app-store';
import { colors } from '@/theme';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

type Row = { w: Word; r: ReviewItem; due: boolean };

/**
 * Missed words. Top: how many are waiting now and the button to review them. Below: one plain
 * list, words to review now first (shakiest first), then the ones coming back later, dimmed.
 * Tap a word to see its example.
 */
export default function Review() {
  const now = useNow(60_000);
  const study = useAppStore((s) => s.study);
  const rows: Row[] = reviewOrder(study, now)
    .map(({ id, due }) => ({ w: wordById(id), r: study.review[id], due }))
    .filter((x): x is Row => !!x.w);
  const due = rows.filter((x) => x.due);
  const later = rows.filter((x) => !x.due);
  const nextDue = later.reduce<number | undefined>((m, x) => (m === undefined || x.r.due < m ? x.r.due : m), undefined);
  const nextCount = nextDue === undefined ? 0 : later.filter((x) => startOfDay(x.r.due) === startOfDay(nextDue)).length;

  return (
    <DarkScreen title="복습">
      {due.length > 0 ? (
        <View style={styles.hero}>
          <DText style={styles.heroLabel}>지금 복습할 단어</DText>
          <DText style={styles.heroBig} maxFontSizeMultiplier={1.2}>
            {due.length}개
          </DText>
          <Button label="복습 시작" variant="paper" onPress={() => router.push('/review-quiz')} style={{ marginTop: 14 }} />
        </View>
      ) : (
        <View style={styles.none}>
          <DText style={styles.noneTitle}>지금은 복습할{'\n'}단어가 없어요</DText>
          <DMuted style={styles.noneText}>
            {nextDue !== undefined ? `${whenLabel(nextDue, now)} ${nextCount}개가 다시 나와요` : '틀린 단어가 생기면 여기에 모여요'}
          </DMuted>
        </View>
      )}

      {rows.length > 0 && (
        <View style={{ marginTop: 26 }}>
          {due.length > 0 && <DMuted style={styles.rule}>세 번 맞히면 외운 단어가 돼요</DMuted>}
          {rows.map((x) => (
            <WordRow key={x.w.id} row={x} dim={due.length > 0 && !x.due} />
          ))}
        </View>
      )}
    </DarkScreen>
  );
}

function WordRow({ row: { w, r, due }, dim }: { row: Row; dim: boolean }) {
  const [open, setOpen] = useState(false);
  const left = rightsToGo(r);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${w.word}, ${w.meaning}, 외우기까지 ${left}번${due ? '' : ', 나중에 복습'}`}
      onPress={() => setOpen((o) => !o)}
      style={styles.row}
    >
      <View style={[styles.rowTop, dim && !open && { opacity: 0.45 }]}>
        <View style={{ flex: 1 }}>
          <DText style={styles.word}>{w.word}</DText>
          <View style={styles.meanRow}>
            <PosBadge pos={w.pos} size={18} />
            <DMuted style={{ flex: 1 }} numberOfLines={open ? undefined : 1}>
              {w.meaning}
            </DMuted>
          </View>
        </View>
        <View style={styles.bars} accessibilityElementsHidden>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.bar, i < r.step && { backgroundColor: colors.accent }]} />
          ))}
        </View>
      </View>
      {open && (
        <View style={styles.example}>
          <Example sentence={w.example} word={w.word} size={16} color={dark.text} strong={colors.mark} />
          {w.exampleKo ? <DMuted style={{ marginTop: 4, fontSize: 14, lineHeight: 21 }}>{w.exampleKo}</DMuted> : null}
        </View>
      )}
    </Pressable>
  );
}

/** "내일", "금요일에", or "1월 6일에" from a week on. */
function whenLabel(ms: number, now: number): string {
  const d = new Date(ms);
  const days = Math.round((startOfDay(ms) - startOfDay(now)) / 86_400_000);
  if (days <= 0) return '오늘';
  if (days === 1) return '내일';
  if (days < 7) return `${WEEKDAYS[d.getDay()]}요일에`;
  return `${d.getMonth() + 1}월 ${d.getDate()}일에`;
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.accent, borderRadius: 24, padding: 20, marginTop: 6 },
  heroLabel: { fontSize: 14, fontWeight: '600', color: 'rgba(255,255,255,0.85)' },
  heroBig: { fontSize: 60, fontWeight: '900', letterSpacing: -2 },
  none: { marginTop: 14, marginHorizontal: 4 },
  noneTitle: { fontSize: 28, lineHeight: 37, fontWeight: '800', letterSpacing: -0.7 },
  noneText: { fontSize: 16, lineHeight: 25, marginTop: 10 },
  rule: { fontSize: 14, marginBottom: 12, marginHorizontal: 4 },
  row: { paddingVertical: 14, paddingHorizontal: 4, borderTopWidth: StyleSheet.hairlineWidth, borderColor: dark.line },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  meanRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  word: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  bars: { flexDirection: 'row', gap: 3 },
  bar: { width: 14, height: 4, borderRadius: 2, backgroundColor: '#333845' },
  example: { marginTop: 12 },
});
