import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { Overflow } from '@/components/Overflow';
import { Tap } from '@/components/Tap';
import { T } from '@/components/ui';
import { formatMinutes } from '@/core/format';
import { PosBadge } from '@/components/PosBadge';
import { isPhrase } from '@/core/quiz';
import { wordById } from '@/core/words';
import { useReduceMotion } from '@/platform/motion';
import { Example } from './Example';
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
  tapNext = false,
  practice = false,
}: {
  item: WordItem;
  onChoose: (choice: number) => void;
  onNext: () => void;
  /** Not in a swipe feed (review round): show a plain "next" button instead of the swipe hint. */
  tapNext?: boolean;
  /** The try-it card of the first setup: one question, no progress line, marked as practice. */
  practice?: boolean;
}) {
  const q = item.question;
  const word = wordById(q.wordId)!;
  const answered = item.picked !== null;
  const right = answered && item.picked === q.answerIndex;
  const reduce = useReduceMotion();
  const [flip] = useState(() => new Animated.Value(answered ? 1 : 0));
  const [showBack, setShowBack] = useState(answered);

  useEffect(() => {
    if (!answered || showBack) return;
    // For VoiceOver: the choices are gone in a moment.
    AccessibilityInfo.announceForAccessibility(right ? '정답' : `오답. 정답은 ${q.choices[q.answerIndex]}`);
    // Let the picked choice show for a moment, then turn the card over.
    const turn = Animated.sequence([
      Animated.delay(right ? 350 : 650),
      Animated.timing(flip, { toValue: 0.5, duration: 150, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    turn.start(({ finished }) => finished && setShowBack(true));
    return () => turn.stop();
  }, [answered, right, showBack, flip, q]);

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
  const enKo = q.direction === 'en-ko';
  const bg = !showBack ? colors.accent : right ? colors.cardRight : colors.cardWrong;
  const long = q.choices.some((c) => c.length > (enKo ? 18 : 26));

  return (
    <Animated.View style={[styles.card, { backgroundColor: bg }, turning]}>
      {!practice && <Steps on={Array.from({ length: item.size }, (_, i) => i <= item.pos)} label={`${item.size}개 중 ${item.pos + 1}번째`} />}
      <T style={[styles.meta, practice && { marginTop: 0 }]}>
        {showBack ? (right ? '정답' : '오답') : practice ? '연습 문제' : q.review && !tapNext ? '복습' : q.check ? '한 번 더' : ' '}
      </T>

      {!showBack ? (
        <>
          <View style={styles.prompt}>
            <T
              style={[{ flexShrink: 1 }, enKo ? [styles.word, { fontSize: wordSize(q.prompt) }] : [styles.meaning, q.prompt.length > 20 && styles.meaningLong]]}
              maxFontSizeMultiplier={1.2}
              adjustsFontSizeToFit
              numberOfLines={enKo && !isPhrase(word) ? 1 : 4}
              accessibilityLanguage={enKo ? 'en-US' : 'ko-KR'}
            >
              {q.prompt}
            </T>
            {!enKo && (
              <View style={styles.subRow}>
                <PosBadge word={word} on="card" />
              </View>
            )}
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
                  <T style={[styles.optText, !enKo && { fontSize: 18 }]} maxFontSizeMultiplier={long ? 1.15 : 1.4} numberOfLines={2}>
                    {c}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : (
        <>
          <Overflow color={bg} style={{ marginTop: 14 }}>
            <T
              style={[styles.word, { fontSize: isPhrase(word) ? Math.min(word.word.length > 24 ? 28 : 34, wordSize(word.word)) : wordSize(word.word) }]}
              maxFontSizeMultiplier={1.2}
              adjustsFontSizeToFit
              numberOfLines={isPhrase(word) ? 4 : 1}
              accessibilityLanguage="en-US"
            >
              {word.word}
            </T>
            <View style={styles.backRow}>
              <PosBadge word={word} on="card" size={22} line={27} />
              <T style={[styles.backMeaning, { flex: 1 }]}>{word.meaning}</T>
            </View>
            <View style={styles.example}>
              <Example sentence={word.example} word={word.word} size={19} color={colors.white} strong={colors.mark} />
              {word.exampleKo ? <T style={styles.exampleKo}>{word.exampleKo}</T> : null}
            </View>
            {!right && item.picked !== null && (
              <T style={styles.picked} numberOfLines={2}>
                고른 답 <T style={styles.pickedText}>{q.choices[item.picked]}</T>
              </T>
            )}
            {right && (
              // At the bottom of the card, or after the text when that is long.
              <T style={[styles.added, item.added > 0 ? styles.plus : styles.full]} maxFontSizeMultiplier={1.2}>
                {item.added > 0 ? `+${formatMinutes(item.added)}` : '시간이 가득 찼어요'}
              </T>
            )}
          </Overflow>
          <Tap accessibilityLabel="다음 단어" onPress={onNext} style={[styles.next, tapNext && styles.nextButton]} hitSlop={8}>
            <T style={[styles.nextText, tapNext && styles.nextButtonText]}>{tapNext ? '다음' : '위로 넘겨서 다음 단어'}</T>
          </Tap>
        </>
      )}
    </Animated.View>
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
  word: { color: colors.white, fontSize: 44, fontWeight: '900', letterSpacing: -1 },
  meaning: { color: colors.white, fontSize: 30, fontWeight: '800', letterSpacing: -0.6, lineHeight: 40 },
  meaningLong: { fontSize: 25, lineHeight: 34 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  backRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 6 },
  opt: { backgroundColor: 'rgba(255,255,255,0.13)', borderRadius: radius.md, paddingVertical: 15, paddingHorizontal: 16 },
  optText: { color: colors.white, fontWeight: '700', fontSize: 17 },
  backMeaning: { color: colors.white, fontWeight: '700', fontSize: 20, lineHeight: 27 },
  example: { marginTop: 20, paddingTop: 20, borderTopWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.35)' },
  exampleKo: { color: colors.onCard, fontSize: 16, lineHeight: 24, marginTop: 8 },
  picked: { color: colors.onCard, fontSize: 14, lineHeight: 21, marginTop: 20 },
  pickedText: { color: colors.white, fontSize: 14, fontWeight: '700' },
  added: { marginTop: 'auto', paddingTop: 10 },
  plus: { color: colors.white, fontSize: 40, fontWeight: '900', letterSpacing: -1 },
  full: { color: colors.white, fontSize: 18, fontWeight: '700' },
  next: { marginTop: 10, paddingVertical: 8 },
  nextButton: { backgroundColor: colors.paper, borderRadius: radius.md, paddingVertical: 15, alignItems: 'center' },
  nextText: { color: colors.onCard, fontWeight: '700' },
  nextButtonText: { color: colors.ink, fontSize: 16 },
});
