import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Overflow } from '@/components/Overflow';
import { Tap } from '@/components/Tap';
import { Button, T } from '@/components/ui';
import { formatMinutes } from '@/core/format';
import { PosBadge } from '@/components/PosBadge';
import { splitNote } from '@/core/meaning';
import { choiceWord, isPhrase } from '@/core/quiz';
import { wordById, wordsOf } from '@/core/words';
import { useReduceMotion } from '@/platform/motion';
import { sayAloud } from '@/platform/speech';
import { useAppStore } from '@/store/app-store';
import { Example } from './Example';
import { NextHint } from './NextHint';
import { Steps } from './Steps';
import { colors, radius } from '@/theme';

import type { FeedItem } from '@/core/feed';

type WordItem = Extract<FeedItem, { kind: 'word' }>;

/**
 * One word card. Front: the question above its 4 choices. Once answered it flips to the back,
 * green or red: the word, its meaning, a sentence using it, and what was picked if it was wrong.
 */
export function WordCard({
  item,
  onChoose,
  onNext,
  reviewing = false,
  practice = false,
  shown = false,
}: {
  item: WordItem;
  onChoose: (choice: number) => void;
  onNext: () => void;
  /** In the review round: its title says 복습 already. */
  reviewing?: boolean;
  /** The try-it card of the first setup: one question, no progress line, marked as practice, and a button instead of a swipe. */
  practice?: boolean;
  /** The card on screen, for reading its word aloud as it comes in. */
  shown?: boolean;
}) {
  const q = item.question;
  const word = wordById(q.wordId)!;
  const answered = item.picked !== null;
  const right = answered && item.picked === q.answerIndex;
  // The answer that made it a learned word: the third one in review, or the check after 3 days.
  const learned = useAppStore((s) => s.study.learned[q.wordId] !== undefined) && right && (q.review || !!q.check);
  // One question has no progress to show.
  const steps = !practice && item.size > 1;
  const reduce = useReduceMotion();
  // iPhone SE: closer together, so a long sentence and the picked answer still fit.
  const small = useWindowDimensions().height < 700;
  const [flip] = useState(() => new Animated.Value(answered ? 1 : 0));
  const [showBack, setShowBack] = useState(answered);
  const enKo = q.direction === 'en-ko';

  // "단어 자동으로 읽기": an English word that is the question is said as its card comes in. When
  // the English words are the choices, saying it would give the answer away: it waits for the answer.
  useEffect(() => {
    if (shown && !answered && enKo && useAppStore.getState().sayWords) sayAloud(word.word);
    // Not on `answered`: only as the card comes in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  useEffect(() => {
    if (!answered || showBack) return;
    // For VoiceOver: the choices are gone in a moment.
    AccessibilityInfo.announceForAccessibility(learned ? '정답, 이제 외운 단어예요' : right ? '정답' : `오답. 정답은 ${q.choices[q.answerIndex]}`);
    // Let the picked choice show for a moment, then turn the card over.
    const turn = Animated.sequence([
      Animated.delay(right ? 350 : 650),
      Animated.timing(flip, { toValue: 0.5, duration: 150, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    turn.start(({ finished }) => {
      if (!finished) return;
      setShowBack(true);
      if (!enKo && useAppStore.getState().sayWords) sayAloud(word.word);
    });
    return () => turn.stop();
  }, [answered, right, learned, showBack, flip, q, word, enKo]);

  // The second half starts once the back is drawn, so the front never shows again.
  useEffect(() => {
    if (showBack) Animated.timing(flip, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [showBack, flip]);

  // Edge-on halfway, then on from the other side: one turn in one direction. A little smaller
  // on the way, so the near edge doesn't cover the text above the card.
  const turning = reduce
    ? { opacity: flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 1] }) }
    : {
        transform: [
          { perspective: 1200 },
          { rotateY: flip.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: ['0deg', '90deg', '-90deg', '0deg'] }) },
          { scale: flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.88, 1] }) },
        ],
      };
  const bg = !showBack ? colors.accent : right ? colors.cardRight : colors.cardWrong;
  const pickedWord = showBack && answered && !right ? choiceWord(q, item.picked!, word?.deck ? wordsOf(word.deck) : []) : undefined;
  const long = q.choices.some((c) => c.length > (enKo ? 18 : 26));
  const prompt = enKo ? { text: q.prompt } : splitNote(q.prompt);
  const longPrompt = prompt.text.length > 20;
  const meaning = splitNote(word.meaning);

  return (
    <Animated.View style={[styles.card, { backgroundColor: bg }, turning]}>
      {steps && <Steps on={Array.from({ length: item.size }, (_, i) => i <= item.pos)} label={`${item.size}개 중 ${item.pos + 1}번째`} />}
      <T style={[styles.meta, !steps && { marginTop: 0 }]}>
        {showBack ? (learned ? '정답, 이제 외운 단어예요' : right ? '정답' : '오답') : practice ? '연습 문제' : q.review && !reviewing ? '복습' : q.check ? '한 번 더' : q.recall ? '전에 외운 단어' : ' '}
      </T>

      {!showBack ? (
        <>
          <View style={styles.prompt}>
            <View style={styles.promptRow}>
              {!enKo && <PosBadge word={word} on="card" size={26} line={longPrompt ? 34 : 40} />}
              <View style={{ flexShrink: 1 }}>
                {enKo ? (
                  <Say text={word.word}>
                    <T style={[styles.word, { fontSize: wordSize(q.prompt) }]} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={isPhrase(word) ? 4 : 1} accessibilityLanguage="en-US">
                      {prompt.text}
                    </T>
                  </Say>
                ) : (
                  <T style={[styles.meaning, longPrompt && styles.meaningLong]} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={4} accessibilityLanguage="ko-KR">
                    {prompt.text}
                  </T>
                )}
                {prompt.note && <T style={[styles.note, { fontSize: 17, lineHeight: 25 }]} maxFontSizeMultiplier={1.2}>{prompt.note}</T>}
              </View>
            </View>
          </View>
          <View style={{ gap: long ? 7 : 9 }}>
            {q.choices.map((c, i) => {
              const isAnswer = i === q.answerIndex;
              const isPicked = i === item.picked;
              return (
                <Pressable
                  key={i}
                  accessibilityRole="button"
                  accessibilityLabel={`${i + 1}번 ${c}`}
                  accessibilityState={{ disabled: answered, selected: isPicked }}
                  disabled={answered}
                  onPress={() => onChoose(i)}
                  style={({ pressed }) => [
                    styles.opt,
                    long && { paddingVertical: 11 },
                    answered && isAnswer && { backgroundColor: colors.pickRight },
                    answered && isPicked && !isAnswer && { backgroundColor: colors.cardWrong },
                    answered && !isAnswer && !isPicked && { opacity: 0.45 },
                    pressed && { transform: [{ scale: 0.98 }] },
                  ]}
                >
                  <T style={[styles.optText, !enKo && { fontSize: 18 }]} maxFontSizeMultiplier={long ? 1.15 : 1.4} numberOfLines={2} adjustsFontSizeToFit>
                    {c}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : (
        <>
          <Overflow color={bg} style={{ marginTop: small ? 8 : 14 }}>
            <Say text={word.word}>
              <T
                style={[styles.word, { fontSize: isPhrase(word) ? Math.min(word.word.length > 24 ? 28 : 34, wordSize(word.word)) : wordSize(word.word) }]}
                maxFontSizeMultiplier={1.2}
                adjustsFontSizeToFit
                numberOfLines={isPhrase(word) ? 4 : 1}
                accessibilityLanguage="en-US"
              >
                {word.word}
              </T>
            </Say>
            <View style={styles.backRow}>
              <PosBadge word={word} on="card" size={22} line={27} />
              <View style={{ flex: 1 }}>
                <T style={styles.backMeaning}>{meaning.text}</T>
                {meaning.note && <T style={styles.note}>{meaning.note}</T>}
              </View>
            </View>
            {/* A word of the user's own book has an example only when a built-in book knows it. */}
            {!!word.example && (
              <View style={[styles.example, small && { marginTop: 14, paddingTop: 14 }]}>
                {/* Not a button for VoiceOver, which reads the sentence itself. */}
                <Tap accessible={false} onPress={() => sayAloud(word.example)}>
                  <Example sentence={word.example} word={word.word} size={19} color={colors.white} strong={colors.mark} />
                </Tap>
                {word.exampleKo ? <T style={styles.exampleKo}>{word.exampleKo}</T> : null}
              </View>
            )}
            {!right && item.picked !== null && (
              // Word and meaning, whichever of the two was on the choice: that's the pair that got mixed up.
              <View accessible style={[styles.picked, small && { marginTop: 12, paddingTop: 10 }]}>
                <T style={styles.pickedLabel}>
                  고른 답{'  '}<T style={styles.pickedWord}>{pickedWord ? pickedWord.word : q.choices[item.picked]}</T>
                </T>
                {pickedWord && <T style={styles.pickedMeaning}>{pickedWord.meaning}</T>}
              </View>
            )}
            {right && (
              // At the bottom of the card, or after the text when that is long. Less than a minute: only
              // the last seconds up to the full 60 minutes were missing.
              <T style={[styles.added, item.added >= 60 ? styles.plus : styles.full]} maxFontSizeMultiplier={1.2}>
                {item.added >= 60 ? `+${formatMinutes(item.added)}` : '시간이 가득 찼어요'}
              </T>
            )}
          </Overflow>
          {practice ? (
            <Button label="다음" variant="paper" onPress={onNext} style={{ marginTop: 10 }} />
          ) : (
            <View style={styles.foot}>
              <NextHint onPress={onNext} />
              {right && !q.review && !q.check && !q.recall && <Known wordId={q.wordId} />}
            </View>
          )}
        </>
      )}
    </Animated.View>
  );
}

/** An English word that is said aloud when tapped. No speaker mark beside it: it didn't suit the card. */
function Say({ text, children }: { text: string; children: ReactNode }) {
  return (
    <Tap accessibilityLabel={`${text}, 발음 듣기`} onPress={() => sayAloud(text)}>
      {children}
    </Tap>
  );
}

/** On a new word answered right: skip the check in 3 days, it's a word known all along. Tap again to take it back. */
function Known({ wordId }: { wordId: string }) {
  const known = useAppStore((s) => s.study.learned[wordId] !== undefined);
  const setKnown = useAppStore((s) => s.setKnown);
  return (
    <Tap accessibilityLabel="이미 알아요" accessibilityState={{ selected: known }} onPress={() => setKnown(wordId, !known)} hitSlop={8} style={styles.known}>
      {known && <Ionicons name="checkmark" size={18} color={colors.white} />}
      <T style={[styles.knownText, known && { color: colors.white }]}>{known ? '외운 단어' : '이미 알아요'}</T>
    </Tap>
  );
}

/** 44 for most words. Smaller when a single word would not fit the line, or a phrase takes many lines. */
function wordSize(text: string): number {
  const longest = Math.max(...text.split(/[\s-]/).map((x) => x.length));
  const byWord = longest > 13 ? 30 : longest > 10 ? 36 : 44;
  const byLength = text.length > 24 ? 32 : text.length > 16 ? 38 : 44;
  return Math.min(byWord, byLength);
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 28, padding: 24 },
  meta: { color: colors.onCard, fontWeight: '700', fontSize: 14, marginTop: 14 },
  prompt: { flex: 1, justifyContent: 'center' },
  promptRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  word: { color: colors.white, fontSize: 44, fontWeight: '900', letterSpacing: -1 },
  meaning: { color: colors.white, fontSize: 30, fontWeight: '800', letterSpacing: -0.6, lineHeight: 40 },
  meaningLong: { fontSize: 25, lineHeight: 34 },
  backRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 6 },
  opt: { backgroundColor: 'rgba(255,255,255,0.13)', borderRadius: radius.md, paddingVertical: 15, paddingHorizontal: 16 },
  optText: { color: colors.white, fontWeight: '700', fontSize: 17 },
  backMeaning: { color: colors.white, fontWeight: '700', fontSize: 20, lineHeight: 27 },
  note: { color: colors.onCard, fontSize: 15, lineHeight: 22, marginTop: 2 },
  example: { marginTop: 20, paddingTop: 20, borderTopWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.35)' },
  exampleKo: { color: colors.onCard, fontSize: 16, lineHeight: 24, marginTop: 8 },
  picked: { marginTop: 18, paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.35)' },
  pickedLabel: { color: colors.onCard, fontSize: 14, lineHeight: 24 },
  pickedWord: { color: colors.white, fontSize: 18, fontWeight: '800', letterSpacing: -0.4 },
  pickedMeaning: { color: colors.onCard, fontSize: 15, lineHeight: 21, marginTop: 1 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 },
  known: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 10, paddingVertical: 8 },
  knownText: { color: colors.onCard, fontWeight: '700' },
  added: { marginTop: 'auto', paddingTop: 10 },
  plus: { color: colors.white, fontSize: 40, fontWeight: '900', letterSpacing: -1 },
  full: { color: colors.white, fontSize: 18, fontWeight: '700' },
});
