import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DarkCard, DarkScreen, DMuted, DSection, DText, dark } from '@/components/dark';
import { Button } from '@/components/ui';
import { rightsToGo, type ReviewItem } from '@/core/review';
import { POS_LABEL, wordById, type Word } from '@/core/words';
import { Example } from '@/features/feed/Example';
import { useAppStore, useNow } from '@/store/app-store';
import { colors } from '@/theme';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const DONE_GREEN = '#3BE08A';

type Row = { w: Word; r: ReviewItem };

/**
 * Missed words. Top: how many are waiting now and one button to review them right here.
 * Below: every word with how many more right answers it needs (3 → learned), tap to see
 * its meaning and example.
 */
export default function Review() {
  const now = useNow(60_000);
  const study = useAppStore((s) => s.study);
  const helpHidden = useAppStore((s) => s.reviewHelpHidden);
  const setHelpHidden = (hidden: boolean) => useAppStore.getState().updateSettings({ reviewHelpHidden: hidden });
  const learnedCount = Object.keys(study.learned).length;
  const rows: Row[] = Object.entries(study.review)
    .map(([id, r]) => ({ w: wordById(id), r }))
    .filter((x): x is Row => !!x.w)
    .sort((a, b) => a.r.due - b.r.due || b.r.misses - a.r.misses);
  const isDue = (r: ReviewItem) => r.step === 0 || r.due <= now;
  const due = rows.filter((x) => isDue(x.r));
  const later = rows.filter((x) => !isDue(x.r));
  const nextDue = later[0]?.r.due;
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
            <Ionicons name="file-tray-outline" size={22} color={dark.mute} />
          </View>
          <View style={{ flex: 1 }}>
            <DText style={styles.emptyTitle}>지금은 복습할 단어가 없어요</DText>
            <DMuted style={{ marginTop: 3 }}>
              {nextDue !== undefined ? `다음 복습 ${dayLabel(nextDue, now)} · ${nextCount}개` : '틀린 단어가 생기면 여기에 모여요'}
            </DMuted>
            <Pressable accessibilityRole="button" onPress={() => router.navigate('/')} hitSlop={8} style={styles.emptyLink}>
              <DText style={styles.emptyLinkText}>단어 풀러 가기</DText>
              <Ionicons name="chevron-forward" size={14} color={colors.accent} />
            </Pressable>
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
          <DMuted style={{ marginTop: 4 }}>지금까지 외운 단어 {learnedCount}개</DMuted>
          <DMuted style={{ marginTop: 10 }}>닫아도 위의 ? 를 누르면 다시 볼 수 있어요.</DMuted>
        </DarkCard>
      )}

      {due.length > 0 && (
        <DSection title={`지금 ${due.length}`}>
          {due.map((x) => (
            <WordRow key={x.w.id} row={x} tag={`틀림 ${x.r.misses}번`} />
          ))}
        </DSection>
      )}
      {later.length > 0 && (
        <DSection title={`다음에 ${later.length}`}>
          {later.map((x) => (
            <WordRow key={x.w.id} row={x} tag={dayLabel(x.r.due, now)} />
          ))}
        </DSection>
      )}
    </DarkScreen>
  );
}

function WordRow({ row: { w, r }, tag }: { row: Row; tag: string }) {
  const [open, setOpen] = useState(false);
  const left = rightsToGo(r);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${w.word}, ${w.meaning}, 외우기까지 ${left}번`}
      onPress={() => setOpen((o) => !o)}
      style={styles.row}
    >
      <View style={styles.rowTop}>
        <View style={{ flex: 1 }}>
          <DText style={styles.word}>{w.word}</DText>
          <DMuted numberOfLines={open ? undefined : 1}>
            {POS_LABEL[w.pos]} · {w.meaning}
          </DMuted>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <DText style={styles.tag}>{tag}</DText>
          <View style={styles.dots} accessibilityElementsHidden>
            {[0, 1, 2].map((i) => (
              <View key={i} style={[styles.dot, i < r.step && { backgroundColor: DONE_GREEN }]} />
            ))}
          </View>
        </View>
      </View>
      {open && (
        <View style={styles.example}>
          <Example sentence={w.example} word={w.word} size={14} color={dark.text} strong="#8FA6FF" />
          <DMuted style={{ marginTop: 8 }}>외우기까지 맞히기 {left}번 남았어요</DMuted>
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
  emptyIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: dark.cardHi, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '900' },
  emptyLink: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 10, alignSelf: 'flex-start' },
  emptyLinkText: { color: colors.accent, fontWeight: '800', fontSize: 14 },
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
  row: {
    backgroundColor: dark.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: dark.line,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  word: { fontSize: 18, fontWeight: '900', letterSpacing: -0.3 },
  tag: { fontSize: 12, fontWeight: '800', color: dark.mute },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: dark.cardHi },
  example: {
    marginTop: 12,
    backgroundColor: dark.cardHi,
    borderRadius: 14,
    padding: 12,
  },
});
