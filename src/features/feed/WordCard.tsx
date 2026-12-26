import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { formatMinutes } from '@/core/format';
import { PosBadge } from '@/components/PosBadge';
import { LEVEL_LABEL, topicOf, wordById } from '@/core/words';
import { Example } from './Example';
import { colors, radius } from '@/theme';

import type { FeedItem } from '@/core/feed';

type WordItem = Extract<FeedItem, { kind: 'word' }>;

/**
 * One word card. Front: the question and 4 choices. Once answered it flips to the back:
 * green with "+1분" for a right answer, red with the right answer and an example otherwise.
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
  const tag = topicOf(word);
  // Long words (announcement, specification) get a smaller size so they stay on one line.
  const wordSize = word.word.length > 13 ? 30 : word.word.length > 10 ? 36 : 44;

  return (
    <Animated.View style={[styles.card, { backgroundColor: bg, transform: [{ perspective: 900 }, { rotateY }] }]}>
      <T style={styles.meta}>
        {tag ? `#${tag} · ` : ''}
        {LEVEL_LABEL[word.level]}
        {q.review ? ' · 복습' : q.check ? ' · 한 번 더' : ''} · {item.pos + 1}/{item.size}
      </T>

      {!showBack ? (
        <>
          <T style={enKo ? [styles.word, { fontSize: wordSize }] : styles.meaning} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={enKo ? 1 : 3}>
            {q.prompt}
          </T>
          <View style={styles.subRow}>
            {!enKo && <PosBadge pos={word.pos} on="card" />}
            <T style={styles.subText}>{enKo ? '뜻을 고르세요' : '영어 단어를 고르세요'}</T>
          </View>
          <View style={{ flex: 1 }} />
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
          <T style={styles.result}>{right ? '정답!' : '아쉬워요'}</T>
          <T style={[styles.word, { fontSize: wordSize }]} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={1}>
            {word.word}
          </T>
          <View style={styles.backRow}>
            <PosBadge pos={word.pos} on="card" size={22} />
            <T style={[styles.backMeaning, { flex: 1, marginTop: 0 }]}>{word.meaning}</T>
          </View>
          <View style={styles.example}>
            <Example sentence={word.example} word={word.word} color={colors.white} strong="#FFE27A" />
            {word.exampleKo ? <T style={styles.exampleKo}>{word.exampleKo}</T> : null}
          </View>
          {!right && <T style={styles.note}>이 단어는 조금 뒤에 다시 나와요</T>}
          <View style={{ flex: 1 }} />
          {right && <T style={styles.plus} maxFontSizeMultiplier={1.2}>{item.added > 0 ? `+${formatMinutes(item.added)}` : '시간이 가득 찼어요'}</T>}
          <Pressable accessibilityRole="button" accessibilityLabel="다음 단어" onPress={onNext} style={[styles.next, tapNext && styles.nextButton]} hitSlop={8}>
            {!tapNext && <Ionicons name="arrow-up" size={18} color={colors.white} />}
            <T style={styles.nextText}>{tapNext ? '다음' : '위로 넘겨서 다음 단어'}</T>
            {tapNext && <Ionicons name="arrow-forward" size={18} color={colors.white} />}
          </Pressable>
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 28, padding: 24, backfaceVisibility: 'hidden' },
  meta: { color: 'rgba(255,255,255,0.8)', fontWeight: '800', fontSize: 13 },
  word: { color: colors.white, fontSize: 44, fontWeight: '900', letterSpacing: -1, marginTop: 24 },
  meaning: { color: colors.white, fontSize: 30, fontWeight: '900', letterSpacing: -0.6, marginTop: 24, lineHeight: 38 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  subText: { color: 'rgba(255,255,255,0.8)', fontWeight: '700' },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  opt: { backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: radius.md, paddingVertical: 15, paddingHorizontal: 16 },
  optText: { color: colors.white, fontWeight: '700', fontSize: 16 },
  result: { color: 'rgba(255,255,255,0.9)', fontWeight: '900', fontSize: 15 },
  backMeaning: { color: colors.white, fontWeight: '800', fontSize: 20, marginTop: 6 },
  example: { marginTop: 22, backgroundColor: 'rgba(0,0,0,0.18)', borderRadius: radius.md, padding: 14 },
  exampleKo: { color: 'rgba(255,255,255,0.75)', fontSize: 14, lineHeight: 20, marginTop: 8 },
  note: { color: 'rgba(255,255,255,0.85)', fontWeight: '700', marginTop: 14, fontSize: 13 },
  plus: { color: colors.white, fontSize: 48, fontWeight: '900', textAlign: 'center' },
  next: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 14, paddingVertical: 8 },
  nextButton: { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: radius.md, paddingVertical: 14 },
  nextText: { color: 'rgba(255,255,255,0.9)', fontWeight: '800' },
});
