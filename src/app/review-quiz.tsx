import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { DarkScreen, DMuted, DText, dark } from '@/components/dark';
import { Pager } from '@/components/Pager';
import { StepBars } from '@/components/StepBars';
import { Tap } from '@/components/Tap';
import { Button } from '@/components/ui';
import { WordLine } from '@/components/WordLine';
import { applyAnswer, batchItems, nextBatchNumber, type FeedItem } from '@/core/feed';
import { buildSession } from '@/core/quiz';
import { OUTCOME_LABEL, reviewOutcome, roundIds, type ReviewOutcome, type StudyState } from '@/core/review';
import { wordById, WORDS } from '@/core/words';
import { Result } from '@/features/feed/Result';
import { WordCard } from '@/features/feed/WordCard';
import { planDailySummaries } from '@/features/summary/schedule';
import { syncLock } from '@/lock/sync';
import { closeScreen } from '@/navigation';
import { answerFeedback } from '@/platform/feedback';
import { useAppStore } from '@/store/app-store';
import { type } from '@/theme';

const wordOf = (x: FeedItem | undefined) => (x?.kind === 'word' ? x.question.wordId : '');

/** The words the next round would ask after these pages. */
function upNext(study: StudyState, pages: readonly FeedItem[]) {
  return roundIds(study, new Set(pages.map(wordOf)), Date.now(), (id) => !!wordById(id));
}

function nextRound(pages: readonly FeedItem[]): FeedItem[] {
  const { ids } = upNext(useAppStore.getState().study, pages);
  return batchItems(nextBatchNumber(pages), buildSession(ids.map((wordId) => ({ wordId, review: true })), WORDS, Math.random));
}

/**
 * Review: only the words due now, one card at a time, up to 10 in a round. After a round come
 * the missed words and how far the others got. If more are waiting, another round follows on;
 * then the missed ones can be asked again.
 * Right answers charge time as usual.
 */
export default function ReviewQuiz() {
  const answer = useAppStore((s) => s.answer);
  const study = useAppStore((s) => s.study);
  /** The cards of a round, its result, then the next round. */
  const [pages, setPages] = useState<FeedItem[]>(() => nextRound([]));
  const [at, setAt] = useState(0);
  const [outcomes, setOutcomes] = useState<Record<string, ReviewOutcome>>({});

  const choose = (choice: number) => {
    const item = pages[at];
    if (item?.kind !== 'word' || item.picked !== null) return;
    const { wordId, answerIndex } = item.question;
    const correct = choice === answerIndex;
    const outcome = reviewOutcome(useAppStore.getState().study.review[wordId], correct);
    const added = answer(wordId, correct);
    const r = applyAnswer(pages, at, choice, added);
    if (!r) return;
    answerFeedback(correct);
    setPages(r.items);
    setOutcomes((o) => ({ ...o, [wordId]: outcome }));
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

  if (pages.length === 0) {
    return (
      <DarkScreen title="복습" right={close}>
        <DText accessibilityRole="header" style={styles.none}>지금은 복습할{'\n'}단어가 없어요</DText>
      </DarkScreen>
    );
  }

  const coming = upNext(study, pages);
  const again = () => {
    setPages([...pages, ...nextRound(pages)]);
    setAt(at + 1);
  };

  const result = (round: Extract<FeedItem, { kind: 'summary' }>, i: number) => {
    // Keeps its button while the next round moves in.
    const next = pages[i + 1];
    const count = next?.kind === 'word' ? next.size : coming.ids.length;
    const retry = next ? pages.slice(0, i).some((x) => wordOf(x) === wordOf(next)) : coming.retry;
    const right = pages.flatMap((x) => (x.kind === 'word' && x.batch === round.batch && !round.missed.includes(x.question.wordId) ? x.question.wordId : []));
    return (
      <View style={{ flex: 1 }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
          <View style={styles.result}>
            <Result size={round.size} right={round.right} added={round.added} />
          </View>
          {round.missed.length > 0 && <DMuted style={styles.label}>다시 볼 단어</DMuted>}
          {round.missed.map((id) => (
            <ResultRow key={id} id={id} outcome="again" />
          ))}
          {round.missed.length > 0 && right.length > 0 && <DMuted style={[styles.label, { marginTop: 26 }]}>맞힌 단어</DMuted>}
          {right.map((id) => (
            <ResultRow key={id} id={id} outcome={outcomes[id]} />
          ))}
        </ScrollView>
        {count > 0 && <Button label={retry ? `틀린 단어 ${count}개 다시 풀기` : `${count}개 더 복습`} onPress={again} style={{ marginTop: 8 }} />}
        <Button label="완료" variant={count > 0 ? 'ghost' : 'primary'} onPress={closeScreen} style={{ marginTop: count > 0 ? 0 : 8 }} />
      </View>
    );
  };

  return (
    <DarkScreen title={pages[at].kind === 'summary' && (coming.retry || coming.ids.length === 0) ? '복습 끝' : '복습'} right={close} fill>
      <Pager at={at} axis="y" gap={28}>
        {(i) => {
          const page = pages[i];
          if (page.kind === 'word') return <WordCard item={page} onChoose={choose} onNext={() => setAt(i + 1)} tapNext />;
          return page.kind === 'summary' ? result(page, i) : null;
        }}
      </Pager>
    </DarkScreen>
  );
}

/** Bars after a right answer (how far the word is now), nothing after a miss. */
const STEP: Record<ReviewOutcome, number> = { again: 0, in3: 1, in7: 2, done: 3 };

function ResultRow({ id, outcome }: { id: string; outcome: ReviewOutcome }) {
  const w = wordById(id);
  if (!w) return null;
  return (
    <View accessible accessibilityLabel={`${w.word}, ${w.meaning}, ${OUTCOME_LABEL[outcome]}`} style={styles.row}>
      <WordLine word={w} full />
      {outcome !== 'again' && <StepBars step={STEP[outcome]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  none: { ...type.title, marginTop: 14, marginHorizontal: 4 },
  result: { paddingTop: 18, paddingBottom: 30, paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: dark.line, paddingVertical: 14, paddingHorizontal: 4 },
  label: { fontSize: 14, fontWeight: '600', marginHorizontal: 4, marginBottom: 10 },
});
