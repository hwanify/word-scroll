import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DarkCard, DarkScreen, DMuted, DText, dark } from '@/components/dark';
import { Button } from '@/components/ui';
import { reviewOrder, rightsToGo, type ReviewItem } from '@/core/review';
import { PosBadge } from '@/components/PosBadge';
import { wordById, type Word } from '@/core/words';
import { Example } from '@/features/feed/Example';
import { useAppStore, useNow } from '@/store/app-store';
import { colors } from '@/theme';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

type Row = { w: Word; r: ReviewItem; due: boolean };

/**
 * Missed words. Top: how many are waiting now and one button to review them right here.
 * Below: one plain list, words to review now first (shakiest first), then the ones coming
 * back later, dimmed. Tap a word to see its example.
 */
export default function Review() {
  const now = useNow(60_000);
  const study = useAppStore((s) => s.study);
  const helpHidden = useAppStore((s) => s.reviewHelpHidden);
  const setHelpHidden = (hidden: boolean) => useAppStore.getState().updateSettings({ reviewHelpHidden: hidden });
  const rows: Row[] = reviewOrder(study, now)
    .map(({ id, due }) => ({ w: wordById(id), r: study.review[id], due }))
    .filter((x): x is Row => !!x.w);
  const due = rows.filter((x) => x.due);
  const later = rows.filter((x) => !x.due);
  const nextDue = later.reduce<number | undefined>((m, x) => (m === undefined || x.r.due < m ? x.r.due : m), undefined);
  const nextCount = nextDue === undefined ? 0 : later.filter((x) => sameDay(x.r.due, nextDue)).length;

  const start = () => router.push('/review-quiz');

  return (
    <DarkScreen
      title="복습"
      right={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={helpHidden ? '복습 방식 보기' : '복습 방식 닫기'}
          onPress={() => setHelpHidden(!helpHidden)}
          hitSlop={12}
        >
          <Ionicons name={helpHidden ? 'help-circle-outline' : 'help-circle'} size={26} color={helpHidden ? dark.mute : dark.text} />
        </Pressable>
      }
      footer={due.length > 0 ? <Button label={`복습 시작 · ${due.length}개`} onPress={start} /> : null}
    >
      {due.length > 0 ? (
        <Pressable accessibilityRole="button" onPress={start} style={[styles.hero, { backgroundColor: colors.accent }]}>
          <DText style={styles.heroLabel}>지금 복습할 단어</DText>
          <DText style={styles.heroBig} maxFontSizeMultiplier={1.2}>
            {due.length}개
          </DText>
          <DText style={styles.heroSub}>틀린 단어만 모아 풀어요 · 맞히면 +1분</DText>
        </Pressable>
      ) : (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="checkmark" size={24} color="#0B2A1B" />
          </View>
          <View style={{ flex: 1 }}>
            <DText style={styles.emptyTitle}>지금은 복습할 단어가 없어요</DText>
            <DMuted style={{ marginTop: 3 }}>
              {nextDue !== undefined ? `다음 복습 ${dayLabel(nextDue, now)} · ${nextCount}개` : '틀린 단어가 생기면 여기에 모여요'}
            </DMuted>
          </View>
        </View>
      )}

      {!helpHidden && (
        <DarkCard style={styles.how}>
          <View style={styles.howHead}>
            <DText style={styles.howTitle}>틀린 단어는 이렇게 외워져요</DText>
            <Pressable accessibilityRole="button" accessibilityLabel="복습 방식 닫기" onPress={() => setHelpHidden(true)} hitSlop={12}>
              <Ionicons name="close" size={20} color={dark.mute} />
            </Pressable>
          </View>
          <View style={styles.steps}>
            {['틀림', '바로 다시', '3일 뒤', '7일 뒤'].map((s, i) => (
              <View key={s} style={styles.stepWrap}>
                {i > 0 && <Ionicons name="chevron-forward" size={14} color={dark.mute} />}
                <View style={[styles.step, i === 0 && { backgroundColor: 'rgba(224,69,74,0.18)' }]}>
                  <DText style={[styles.stepText, i === 0 && { color: colors.wrong }]}>{s}</DText>
                </View>
              </View>
            ))}
          </View>
          <DMuted style={{ marginTop: 10 }}>세 번 연속 맞히면 외운 단어가 돼요. 중간에 틀리면 처음부터 다시.</DMuted>
        </DarkCard>
      )}

      {rows.length > 0 && (
        <View style={styles.list}>
          {rows.map((x) => (
            <WordRow key={x.w.id} row={x} />
          ))}
        </View>
      )}
    </DarkScreen>
  );
}

function WordRow({ row: { w, r, due } }: { row: Row }) {
  const [open, setOpen] = useState(false);
  const left = rightsToGo(r);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${w.word}, ${w.meaning}, 외우기까지 ${left}번${due ? '' : ', 나중에 복습'}`}
      onPress={() => setOpen((o) => !o)}
      style={styles.row}
    >
      <View style={[styles.rowTop, !due && !open && { opacity: 0.45 }]}>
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
          <Example sentence={w.example} word={w.word} size={14} color={dark.text} strong="#8FA6FF" />
          {w.exampleKo ? <DMuted style={{ marginTop: 6 }}>{w.exampleKo}</DMuted> : null}
        </View>
      )}
    </Pressable>
  );
}

function sameDay(a: number, b: number): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

/** "내일", "3일 뒤 (화)" or "12/9 (수)". */
function dayLabel(ms: number, now: number): string {
  const d = new Date(ms);
  const start = (t: number) => new Date(new Date(t).toDateString()).getTime();
  const days = Math.round((start(ms) - start(now)) / 86_400_000);
  const wd = WEEKDAYS[d.getDay()];
  if (days <= 0) return '오늘';
  if (days === 1) return `내일 (${wd})`;
  if (days <= 7) return `${days}일 뒤 (${wd})`;
  return `${d.getMonth() + 1}/${d.getDate()} (${wd})`;
}

const styles = StyleSheet.create({
  empty: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    backgroundColor: dark.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: dark.line,
    padding: 18,
    marginTop: 6,
  },
  emptyIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#3BE08A', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '900' },
  hero: { borderRadius: 24, padding: 22, marginTop: 6 },
  heroLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.85)',
  },
  heroBig: { fontSize: 44, fontWeight: '900', letterSpacing: -1, marginTop: 4 },
  heroSub: {
    fontSize: 14,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.85)',
    marginTop: 6,
  },
  how: { marginTop: 12 },
  howHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  howTitle: { fontWeight: '900', fontSize: 15 },
  steps: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: 12,
    rowGap: 6,
  },
  stepWrap: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  step: {
    backgroundColor: dark.cardHi,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  stepText: { fontSize: 12, fontWeight: '800' },
  list: { marginTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: dark.line },
  row: { paddingVertical: 14, paddingHorizontal: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: dark.line },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  meanRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  word: { fontSize: 20, fontWeight: '900', letterSpacing: -0.4 },
  bars: { flexDirection: 'row', gap: 3 },
  bar: { width: 14, height: 4, borderRadius: 2, backgroundColor: '#333845' },
  example: {
    marginTop: 12,
    backgroundColor: dark.cardHi,
    borderRadius: 14,
    padding: 12,
  },
});
