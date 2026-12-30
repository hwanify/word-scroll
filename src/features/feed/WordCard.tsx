import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { formatMinutes } from '@/core/format';
import { PosBadge } from '@/components/PosBadge';
import { wordById } from '@/core/words';
import { Example } from './Example';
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
}: {
  item: WordItem;
  onChoose: (choice: number) => void;
  onNext: () => void;
  /** Not in a swipe feed (review round): show a plain "next" button instead of the swipe hint. */
  tapNext?: boolean;
}) {
  const q = item.question;
  const word = wordById(q.wordId)!;
  const answered = item.picked !== null;
  const right = answered && item.picked === q.answerIndex;
  const [flip] = useState(() => new Animated.Value(answered ? 1 : 0));
  const [showBack, setShowBack] = useState(answered);

  useEffect(() => {
    if (!answered || showBack) return;
    // Let the picked choice show for a moment, then turn the card over.
    Animated.sequence([
      Animated.delay(right ? 350 : 650),
      Animated.timing(flip, { toValue: 0.5, duration: 160, useNativeDriver: true }),
    ]).start(() => {
      setShowBack(true);
      Animated.timing(flip, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    });
  }, [answered, right, showBack, flip]);

  const rotateY = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '90deg', '0deg'] });
  const enKo = q.direction === 'en-ko';
  const bg = !showBack ? colors.accent : right ? colors.cardRight : colors.cardWrong;
  // Long words (announcement, specification) get a smaller size so they stay on one line.
  const wordSize = word.word.length > 13 ? 30 : word.word.length > 10 ? 36 : 44;

  return (
    <Animated.View style={[styles.card, { backgroundColor: bg, transform: [{ perspective: 900 }, { rotateY }] }]}>
      <View style={styles.steps} accessible accessibilityLabel={`${item.size}개 중 ${item.pos + 1}번째`}>
        {Array.from({ length: item.size }, (_, i) => (
          <View key={i} style={[styles.step, i <= item.pos && styles.stepOn]} />
        ))}
      </View>
      <T style={styles.meta}>{showBack ? (right ? '정답' : '오답') : q.review && !tapNext ? '복습' : q.check ? '한 번 더' : ' '}</T>

      {!showBack ? (
        <>
          <View style={styles.prompt}>
            <T style={enKo ? [styles.word, { fontSize: wordSize }] : styles.meaning} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={enKo ? 1 : 3}>
              {q.prompt}
            </T>
            {!enKo && (
              <View style={styles.subRow}>
                <PosBadge pos={word.pos} on="card" />
              </View>
            )}
          </View>
          <View style={{ gap: 9 }}>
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
                    answered && isAnswer && { backgroundColor: colors.cardRight },
                    answered && isPicked && !isAnswer && { backgroundColor: colors.cardWrong },
                    answered && !isAnswer && !isPicked && { opacity: 0.45 },
                    pressed && { transform: [{ scale: 0.98 }] },
                  ]}
                >
                  <T style={[styles.optText, !enKo && { fontSize: 18 }]} maxFontSizeMultiplier={1.4} numberOfLines={2}>
                    {c}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : (
        <>
          <T style={[styles.word, { fontSize: wordSize, marginTop: 14 }]} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={1}>
            {word.word}
          </T>
          <View style={styles.backRow}>
            <PosBadge pos={word.pos} on="card" size={22} />
            <T style={[styles.backMeaning, { flex: 1 }]}>{word.meaning}</T>
          </View>
          <View style={styles.example}>
            <Example sentence={word.example} word={word.word} size={19} color={colors.white} strong="#FFE27A" />
            {word.exampleKo ? <T style={styles.exampleKo}>{word.exampleKo}</T> : null}
          </View>
          {!right && item.picked !== null && (
            <T style={styles.picked} numberOfLines={2}>
              고른 답 <T style={styles.pickedText}>{q.choices[item.picked]}</T>
            </T>
          )}
          <View style={{ flex: 1 }} />
          {right && (
            <T style={item.added > 0 ? styles.plus : styles.full} maxFontSizeMultiplier={1.2}>
              {item.added > 0 ? `+${formatMinutes(item.added)}` : '시간이 가득 찼어요'}
            </T>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel="다음 단어" onPress={onNext} style={[styles.next, tapNext && styles.nextButton]} hitSlop={8}>
            <T style={styles.nextText}>{tapNext ? '다음' : '위로 넘겨서 다음 단어'}</T>
          </Pressable>
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 28, padding: 24, backfaceVisibility: 'hidden' },
  steps: { flexDirection: 'row', gap: 4 },
  step: { flex: 1, height: 3, borderRadius: 1.5, backgroundColor: 'rgba(255,255,255,0.25)' },
  stepOn: { backgroundColor: colors.white },
  meta: { color: 'rgba(255,255,255,0.8)', fontWeight: '700', fontSize: 14, marginTop: 14 },
  prompt: { flex: 1, justifyContent: 'center' },
  word: { color: colors.white, fontSize: 44, fontWeight: '900', letterSpacing: -1 },
  meaning: { color: colors.white, fontSize: 30, fontWeight: '800', letterSpacing: -0.6, lineHeight: 40 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  opt: { backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: radius.md, paddingVertical: 15, paddingHorizontal: 16 },
  optText: { color: colors.white, fontWeight: '700', fontSize: 16 },
  backMeaning: { color: colors.white, fontWeight: '700', fontSize: 20 },
  example: { marginTop: 24, paddingTop: 24, borderTopWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.35)' },
  exampleKo: { color: 'rgba(255,255,255,0.8)', fontSize: 15, lineHeight: 23, marginTop: 8 },
  picked: { color: 'rgba(255,255,255,0.7)', fontSize: 14, lineHeight: 21, marginTop: 20 },
  pickedText: { color: colors.white, fontSize: 14, fontWeight: '700' },
  plus: { color: colors.white, fontSize: 44, fontWeight: '900', letterSpacing: -1 },
  full: { color: colors.white, fontSize: 18, fontWeight: '700' },
  next: { marginTop: 10, paddingVertical: 8 },
  nextButton: { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: radius.md, paddingVertical: 15, alignItems: 'center' },
  nextText: { color: 'rgba(255,255,255,0.85)', fontWeight: '700' },
});
