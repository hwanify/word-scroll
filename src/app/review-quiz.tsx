import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DarkScreen, DMuted, DText, dark } from '@/components/dark';
import { PosBadge } from '@/components/PosBadge';
import { Button } from '@/components/ui';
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
  const [items, setItems] = useState<WordItem[]>(startRound);
  const [at, setAt] = useState(0);
  const [done, setDone] = useState<Done[]>([]);
  const finished = at >= items.length;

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

  if (items.length === 0) {
    return (
      <DarkScreen title="복습" right={close}>
        <DText style={styles.none}>지금은 복습할{'\n'}단어가 없어요</DText>
      </DarkScreen>
    );
  }

  if (finished) {
    return (
      <DarkScreen title="복습 끝" right={close} footer={<Button label="완료" onPress={closeScreen} />}>
        <View style={styles.result}>
          <Result size={done.length} right={done.filter((d) => d.outcome !== 'again').length} added={items.reduce((n, x) => n + x.added, 0)} />
        </View>
        {done.map((d) => {
          const w = wordById(d.wordId);
          if (!w) return null;
          return (
            <View key={d.wordId} style={styles.row}>
              <View style={{ flex: 1 }}>
                <DText style={styles.word}>{w.word}</DText>
                <View style={styles.meaning}>
                  <PosBadge pos={w.pos} size={18} />
                  <DMuted style={{ flex: 1 }} numberOfLines={1}>
                    {w.meaning}
                  </DMuted>
                </View>
              </View>
              <DText style={[styles.outcome, d.outcome === 'done' && { color: colors.good }, d.outcome === 'again' && { color: colors.bad }]}>
                {OUTCOME_LABEL[d.outcome]}
              </DText>
            </View>
          );
        })}
      </DarkScreen>
    );
  }

  return (
    <DarkScreen title="복습" right={close} fill>
      <WordCard key={items[at].key} item={items[at]} onChoose={choose} onNext={() => setAt((i) => i + 1)} tapNext />
    </DarkScreen>
  );
}

const styles = StyleSheet.create({
  none: { fontSize: 28, lineHeight: 37, fontWeight: '800', letterSpacing: -0.7, marginTop: 14, marginHorizontal: 4 },
  result: { paddingTop: 18, paddingBottom: 30, paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: dark.line, paddingVertical: 14, paddingHorizontal: 4 },
  word: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  meaning: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  outcome: { fontSize: 14, fontWeight: '600', color: dark.mute },
});
