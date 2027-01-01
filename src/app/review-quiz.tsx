import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DarkScreen, DMuted, DText, dark } from '@/components/dark';
import { Overflow } from '@/components/Overflow';
import { StepBars } from '@/components/StepBars';
import { Tap } from '@/components/Tap';
import { Button, T } from '@/components/ui';
import { WordLine } from '@/components/WordLine';
import { applyAnswer, batchItems, nextBatchNumber, visibleFeed, type FeedItem } from '@/core/feed';
import { buildSession } from '@/core/quiz';
import { OUTCOME_LABEL, reviewOutcome, roundIds, type ReviewOutcome } from '@/core/review';
import { allWords, wordById } from '@/core/words';
import { CardFeed } from '@/features/feed/CardFeed';
import { NextHint } from '@/features/feed/NextHint';
import { Result } from '@/features/feed/Result';
import { WordCard } from '@/features/feed/WordCard';
import { planDailySummaries } from '@/features/summary/schedule';
import { syncLock } from '@/lock/sync';
import { closeScreen } from '@/navigation';
import { answerFeedback } from '@/platform/feedback';
import { useAppStore } from '@/store/app-store';
import { type } from '@/theme';

const wordOf = (x: FeedItem | undefined) => (x?.kind === 'word' ? x.question.wordId : '');

/** The cards of the round after these pages. None when nothing is left to review. */
function nextRound(pages: readonly FeedItem[]): FeedItem[] {
  const { ids } = roundIds(useAppStore.getState().study, new Set(pages.map(wordOf)), Date.now(), (id) => !!wordById(id));
  return batchItems(nextBatchNumber(pages), buildSession(ids.map((wordId) => ({ wordId, review: true })), allWords(), Math.random));
}

/**
 * Review: only the words due now, swiped like the word feed, up to 10 in a round. After a round
 * come the missed words and how far the others got. A swipe up from there goes on to the next
 * round if more are waiting, and then to the missed ones once more.
 * Right answers charge time as usual.
 */
export default function ReviewQuiz() {
  const answer = useAppStore((s) => s.answer);
  /** The cards of a round, its result, then the next round. */
  const [pages, setPages] = useState<FeedItem[]>(() => nextRound([]));
  const [at, setAt] = useState(0);
  const [outcomes, setOutcomes] = useState<Record<string, ReviewOutcome>>({});

  const choose = (i: number, choice: number) => {
    const item = pages[i];
    if (item?.kind !== 'word' || item.picked !== null) return;
    const { wordId, answerIndex } = item.question;
    const correct = choice === answerIndex;
    const outcome = reviewOutcome(useAppStore.getState().study.review[wordId], correct);
    const added = answer(wordId, correct);
    const r = applyAnswer(pages, i, choice, added);
    if (!r) return;
    answerFeedback(correct);
    setPages(r.batchDone ? [...r.items, ...nextRound(r.items)] : r.items);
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

  /** The words asked after page `i` were asked before: only the missed ones are left. */
  const retryAfter = (i: number) => pages.slice(0, i).some((x) => wordOf(x) !== '' && wordOf(x) === wordOf(pages[i + 1]));

  const result = (round: Extract<FeedItem, { kind: 'summary' }>, i: number, onNext: () => void) => {
    const next = pages[i + 1];
    const count = next?.kind === 'word' ? next.size : 0;
    const right = pages.flatMap((x) => (x.kind === 'word' && x.batch === round.batch && !round.missed.includes(x.question.wordId) ? x.question.wordId : []));
    return (
      <View style={{ flex: 1 }}>
        <Overflow color={dark.bg}>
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
        </Overflow>
        {count > 0 ? (
          <View style={styles.foot}>
            <NextHint what={retryAfter(i) ? `틀린 단어 ${count}개 다시 풀기` : `${count}개 더 복습`} onPress={onNext} />
            <Tap onPress={closeScreen} hitSlop={12} style={styles.done}>
              <T style={styles.doneText}>완료</T>
            </Tap>
          </View>
        ) : (
          <Button label="완료" onPress={closeScreen} style={{ marginTop: 10 }} />
        )}
      </View>
    );
  };

  const over = pages[at].kind === 'summary' && (at === pages.length - 1 || retryAfter(at));
  return (
    <DarkScreen title={over ? '복습 끝' : '복습'} right={close} fill>
      <CardFeed items={visibleFeed(pages)} index={at} onIndex={setAt} pageStyle={styles.page}>
        {(item, i, { next, still, shown }) =>
          item.kind === 'word' ? (
            <WordCard item={item} onChoose={(c) => still() && choose(i, c)} onNext={next} reviewing shown={shown} />
          ) : item.kind === 'summary' ? (
            result(item, i, next)
          ) : null
        }
      </CardFeed>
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
  page: { paddingBottom: 14 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  done: { marginTop: 10, paddingVertical: 8 },
  doneText: { color: dark.mute, fontWeight: '700' },
  none: { ...type.title, marginTop: 14, marginHorizontal: 4 },
  result: { paddingTop: 18, paddingBottom: 30, paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: dark.line, paddingVertical: 14, paddingHorizontal: 4 },
  label: { fontSize: 14, fontWeight: '600', marginHorizontal: 4, marginBottom: 10 },
});
