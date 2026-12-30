import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { DarkScreen, DText, dark } from '@/components/dark';
import { Pager } from '@/components/Pager';
import { Tap } from '@/components/Tap';
import { Button } from '@/components/ui';
import { WordLine } from '@/components/WordLine';
import { applyAnswer, batchItems, type WordItem } from '@/core/feed';
import { buildSession } from '@/core/quiz';
import { dueIds, OUTCOME_LABEL, REVIEW_ROUND_MAX, reviewOutcome, type ReviewOutcome } from '@/core/review';
import { wordById, WORDS } from '@/core/words';
import { Result } from '@/features/feed/Result';
import { WordCard } from '@/features/feed/WordCard';
import { planDailySummaries } from '@/features/summary/schedule';
import { syncLock } from '@/lock/sync';
import { closeScreen } from '@/navigation';
import { answerFeedback } from '@/platform/feedback';
import { useAppStore } from '@/store/app-store';
import { colors, type } from '@/theme';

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
  const [items, setItems] = useState<WordItem[]>(startRound);
  const [at, setAt] = useState(0);
  const [done, setDone] = useState<Done[]>([]);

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
    <Tap accessibilityLabel="닫기" onPress={closeScreen} hitSlop={12}>
      <Ionicons name="close" size={26} color={dark.mute} />
    </Tap>
  );

  if (items.length === 0) {
    return (
      <DarkScreen title="복습" right={close}>
        <DText accessibilityRole="header" style={styles.none}>지금은 복습할{'\n'}단어가 없어요</DText>
      </DarkScreen>
    );
  }

  const result = () => (
    <View style={{ flex: 1 }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
        <View style={styles.result}>
          <Result size={done.length} right={done.filter((d) => d.outcome !== 'again').length} added={items.reduce((n, x) => n + x.added, 0)} />
        </View>
        {done.map((d) => {
          const w = wordById(d.wordId);
          if (!w) return null;
          return (
            <View key={d.wordId} accessible style={styles.row}>
              <WordLine word={w} full />
              <DText style={[styles.outcome, d.outcome === 'done' && { color: colors.good }, d.outcome === 'again' && { color: colors.bad }]}>
                {OUTCOME_LABEL[d.outcome]}
              </DText>
            </View>
          );
        })}
      </ScrollView>
      <Button label="완료" onPress={closeScreen} style={{ marginTop: 8 }} />
    </View>
  );

  return (
    <DarkScreen title={at < items.length ? '복습' : '복습 끝'} right={close} fill>
      <Pager at={at} axis="y" gap={28}>
        {(i) => (i < items.length ? <WordCard item={items[i]} onChoose={choose} onNext={() => setAt(i + 1)} tapNext /> : result())}
      </Pager>
    </DarkScreen>
  );
}

const styles = StyleSheet.create({
  none: { ...type.title, marginTop: 14, marginHorizontal: 4 },
  result: { paddingTop: 18, paddingBottom: 30, paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: dark.line, paddingVertical: 14, paddingHorizontal: 4 },
  outcome: { fontSize: 14, fontWeight: '600', color: dark.mute },
});
