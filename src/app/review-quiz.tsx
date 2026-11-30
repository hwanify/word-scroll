import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { DarkScreen, DMuted, DText, dark } from '@/components/dark';
import { PosBadge } from '@/components/PosBadge';
import { Button } from '@/components/ui';
import { applyAnswer, batchItems, type WordItem } from '@/core/feed';
import { buildSession } from '@/core/quiz';
import { dueIds, OUTCOME_LABEL, REVIEW_ROUND_MAX, reviewOutcome, type ReviewOutcome } from '@/core/review';
import { wordById, WORDS } from '@/core/words';
import { WordCard } from '@/features/feed/WordCard';
import { planDailySummaries } from '@/features/summary/schedule';
import { syncLock } from '@/lock/sync';
import { closeScreen } from '@/navigation';
import { answerFeedback } from '@/platform/feedback';
import { useAppStore } from '@/store/app-store';
import { colors } from '@/theme';

interface Done {
  wordId: string;
  outcome: ReviewOutcome;
}

function startRound(): WordItem[] {
  const ids = dueIds(useAppStore.getState().study, Date.now(), REVIEW_ROUND_MAX);
  return batchItems(0, buildSession(ids.map((wordId) => ({ wordId, review: true })), WORDS, Math.random));
}

/**
 * Review round: only the words due for review, one card at a time, then what happens to
 * each one (next time / 3 days / 7 days / learned). Right answers charge time as usual.
 */
export default function ReviewQuiz() {
  const answer = useAppStore((s) => s.answer);
  const { height } = useWindowDimensions();
  const [items, setItems] = useState<WordItem[]>(startRound);
  const [at, setAt] = useState(0);
  const [done, setDone] = useState<Done[]>([]);
  const finished = items.length === 0 || at >= items.length;

  const choose = (choice: number) => {
    const item = items[at];
    if (!item || item.picked !== null) return;
    const correct = choice === item.question.answerIndex;
    const outcome = reviewOutcome(useAppStore.getState().study.review[item.question.wordId], correct);
    const added = answer(item.question.wordId, correct);
    const r = applyAnswer(items, at, choice, added);
    if (!r) return;
    answerFeedback(correct);
    setItems(r.items.filter((x): x is WordItem => x.kind === 'word'));
    setDone((d) => [...d, { wordId: item.question.wordId, outcome }]);
    if (added > 0 || r.batchDone) {
      void syncLock();
      void planDailySummaries();
    }
  };

  const close = (
    <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={closeScreen} hitSlop={12}>
      <Ionicons name="close" size={26} color={dark.mute} />
    </Pressable>
  );

  if (finished) {
    const right = done.filter((d) => d.outcome !== 'again').length;
    const minutes = items.filter((x) => x.added > 0).reduce((n, x) => n + x.added, 0) / 60;
    return (
      <DarkScreen title="복습 끝" right={close} footer={<Button label="완료" onPress={closeScreen} />}>
        <View style={styles.result}>
          <DText style={styles.big} maxFontSizeMultiplier={1.2}>
            {done.length}개 중 {right}개
          </DText>
          <DMuted style={{ marginTop: 6 }}>{minutes > 0 ? `맞힌 만큼 ${Math.round(minutes)}분 충전됐어요` : '지금은 복습할 단어가 없어요'}</DMuted>
        </View>
        {done.map((d) => {
          const w = wordById(d.wordId);
          if (!w) return null;
          const good = d.outcome !== 'again';
          return (
            <View key={d.wordId} style={styles.row}>
              <Ionicons name={good ? 'checkmark-circle' : 'close-circle'} size={22} color={good ? colors.charge : colors.wrong} />
              <View style={{ flex: 1 }}>
                <DText style={styles.word}>{w.word}</DText>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
                  <PosBadge pos={w.pos} size={18} />
                  <DMuted style={{ flex: 1 }} numberOfLines={1}>
                    {w.meaning}
                  </DMuted>
                </View>
              </View>
              <DText style={[styles.outcome, d.outcome === 'done' && { color: '#3BE08A' }]}>{OUTCOME_LABEL[d.outcome]}</DText>
            </View>
          );
        })}
      </DarkScreen>
    );
  }

  return (
    <View style={styles.screen}>
      <DarkScreen title={`복습 ${at + 1}/${items.length}`} right={close}>
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${(done.length / items.length) * 100}%` }]} />
        </View>
        <View style={{ height: Math.min(620, Math.max(440, height - 200)) }}>
          <WordCard key={items[at].key} item={items[at]} onChoose={choose} onNext={() => setAt((i) => i + 1)} tapNext />
        </View>
      </DarkScreen>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: dark.bg },
  bar: { height: 6, borderRadius: 3, backgroundColor: dark.cardHi, overflow: 'hidden', marginBottom: 14 },
  barFill: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
  result: { alignItems: 'center', paddingVertical: 28 },
  big: { fontSize: 40, fontWeight: '900', letterSpacing: -1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: dark.card, borderRadius: 18, borderWidth: 1, borderColor: dark.line, paddingVertical: 14, paddingHorizontal: 16, marginBottom: 8 },
  word: { fontSize: 17, fontWeight: '900' },
  outcome: { fontSize: 12, fontWeight: '800', color: dark.mute },
});
