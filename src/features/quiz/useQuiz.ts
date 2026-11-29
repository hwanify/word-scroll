import { useCallback, useEffect, useState } from 'react';

import { buildSession, type Question } from '@/core/quiz';
import { pickSession } from '@/core/review';
import { WORDS } from '@/core/words';
import { planDailySummaries } from '@/features/summary/schedule';
import { syncLock } from '@/lock/sync';
import { answerFeedback } from '@/platform/feedback';
import { useAppStore } from '@/store/app-store';

export type Phase = 'answering' | 'right' | 'wrong' | 'done';

/** How long a right answer stays on screen before the next question. */
const RIGHT_PAUSE_MS = 900;

function newSession(): Question[] {
  const { study, level, questionsPerSession } = useAppStore.getState();
  return buildSession(pickSession(study, WORDS, level, questionsPerSession, Date.now(), Math.random), WORDS, Math.random);
}

/** Quiz screen state: one session of questions, the current answer, and the running score. */
export function useQuiz() {
  const answer = useAppStore((s) => s.answer);
  const [questions, setQuestions] = useState<Question[]>(newSession);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  const [chargedSec, setChargedSec] = useState(0);
  /** Seconds the last right answer added (0 when the stored time was already full). */
  const [lastAdded, setLastAdded] = useState(0);
  const [missed, setMissed] = useState<string[]>([]);

  const question = questions[index] as Question | undefined;
  const phase: Phase = !question ? 'done' : picked === null ? 'answering' : picked === question.answerIndex ? 'right' : 'wrong';

  const choose = useCallback(
    (choice: number) => {
      if (!question || picked !== null) return;
      const correct = choice === question.answerIndex;
      const added = answer(question.wordId, correct);
      answerFeedback(correct);
      setPicked(choice);
      if (correct) {
        setRight((n) => n + 1);
        setChargedSec((s) => s + added);
        setLastAdded(added);
      } else {
        setMissed((m) => [...m, question.wordId]);
      }
    },
    [answer, picked, question],
  );

  const next = useCallback(() => {
    setPicked(null);
    setIndex((i) => i + 1);
  }, []);

  // Open the apps for the new time once the session ends (or the quiz is closed early).
  useEffect(() => {
    if (phase !== 'done') return;
    if (chargedSec > 0) void syncLock();
    void planDailySummaries();
  }, [phase, chargedSec]);
  useEffect(
    () => () => {
      void syncLock();
      void planDailySummaries();
    },
    [],
  );

  // A right answer moves on by itself; a wrong one waits for "다음" so the example can be read.
  useEffect(() => {
    if (phase !== 'right') return;
    const id = setTimeout(next, RIGHT_PAUSE_MS);
    return () => clearTimeout(id);
  }, [phase, next]);

  const restart = useCallback(() => {
    setQuestions(newSession());
    setIndex(0);
    setPicked(null);
    setRight(0);
    setChargedSec(0);
    setLastAdded(0);
    setMissed([]);
  }, []);

  return { questions, question, index, total: questions.length, picked, phase, right, chargedSec, lastAdded, missed, choose, next, restart };
}
