import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, H1, Muted, ProgressBar, Row, Screen, T } from '@/components/ui';
import { formatMinutes } from '@/core/format';
import { POS_LABEL, wordById } from '@/core/words';
import { ChargeBurst } from '@/features/quiz/ChargeBurst';
import { Example } from '@/features/quiz/Example';
import { useQuiz } from '@/features/quiz/useQuiz';
import { closeScreen } from '@/navigation';
import { colors, radius } from '@/theme';

export default function Quiz() {
  const q = useQuiz();

  if (q.phase === 'done') return <Finished {...q} />;
  const question = q.question!;
  const word = wordById(question.wordId)!;
  const enKo = question.direction === 'en-ko';

  return (
    <Screen
      footer={
        q.phase === 'wrong' ? <Button label={q.index + 1 < q.total ? '다음' : '결과 보기'} variant="ink" onPress={q.next} /> : null
      }
    >
      <Row style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="그만 풀기" onPress={closeScreen} hitSlop={12}>
          <Ionicons name="close" size={24} color={colors.mute} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <ProgressBar ratio={(q.index + (q.picked === null ? 0 : 1)) / q.total} color={colors.charge} />
        </View>
        <T style={styles.count}>
          {q.index + 1}/{q.total}
        </T>
      </Row>

      <View style={styles.promptBox}>
        {q.phase === 'right' && <ChargeBurst key={q.index} text={q.lastAdded > 0 ? `+${formatMinutes(q.lastAdded)} 충전` : '시간이 가득 찼어요'} />}
        <Row style={{ gap: 6, marginBottom: 10 }}>
          {question.review && <Tag label="복습" tone={colors.wrong} />}
          <Tag label={enKo ? '뜻 고르기' : '영어 고르기'} tone={colors.mute} />
        </Row>
        <T style={enKo ? styles.promptWord : styles.promptMeaning}>{question.prompt}</T>
        <Muted style={{ marginTop: 6 }}>{POS_LABEL[word.pos]}</Muted>
      </View>

      <View style={{ gap: 10 }}>
        {question.choices.map((choice, i) => {
          const isAnswer = i === question.answerIndex;
          const isPicked = i === q.picked;
          const revealed = q.picked !== null;
          const bg = revealed && isAnswer ? colors.charge : revealed && isPicked ? colors.wrong : colors.ground;
          const fg = revealed && (isAnswer || isPicked) ? colors.white : colors.ink;
          return (
            <Pressable
              key={`${q.index}-${i}`}
              accessibilityRole="button"
              accessibilityState={{ disabled: revealed, selected: isPicked }}
              disabled={revealed}
              onPress={() => q.choose(i)}
              style={({ pressed }) => [
                styles.choice,
                { backgroundColor: bg, opacity: revealed && !isAnswer && !isPicked ? 0.45 : 1 },
                pressed && { transform: [{ scale: 0.98 }] },
              ]}
            >
              <T style={[styles.choiceText, { color: fg }, !enKo && styles.choiceWord]}>{choice}</T>
              {revealed && isAnswer && <Ionicons name="checkmark-circle" size={22} color={colors.white} />}
              {revealed && isPicked && !isAnswer && <Ionicons name="close-circle" size={22} color={colors.white} />}
            </Pressable>
          );
        })}
      </View>

      {q.phase === 'wrong' && (
        <Card style={{ marginTop: 18, gap: 8 }}>
          <Muted style={{ fontSize: 12, fontWeight: '700' }}>정답</Muted>
          <T style={{ fontSize: 18, fontWeight: '800' }}>
            {word.word} <T style={{ fontSize: 15, fontWeight: '600', color: colors.mute }}>· {word.meaning}</T>
          </T>
          <Example sentence={word.example} word={word.word} />
          <Muted style={{ fontSize: 12 }}>이 단어는 다음 세션에 다시 나와요.</Muted>
        </Card>
      )}
    </Screen>
  );
}

function Tag({ label, tone }: { label: string; tone: string }) {
  return (
    <View style={[styles.tag, { borderColor: tone }]}>
      <T style={[styles.tagText, { color: tone }]}>{label}</T>
    </View>
  );
}

function Finished({ total, right, chargedSec, missed, restart }: ReturnType<typeof useQuiz>) {
  const missedWords = missed.map(wordById).filter((w) => !!w);
  return (
    <Screen
      footer={
        <View style={{ gap: 8 }}>
          <Button label="한 번 더 풀기" onPress={restart} />
          <Button label="홈으로" variant="quiet" onPress={closeScreen} />
        </View>
      }
    >
      <View style={{ marginTop: 40, alignItems: 'center' }}>
        <View style={styles.badge}>
          <Ionicons name="flash" size={34} color={colors.white} />
        </View>
        <H1 style={{ marginTop: 18, textAlign: 'center' }}>
          {total}개 중 {right}개 맞혔어요
        </H1>
        <T style={styles.charged}>{chargedSec > 0 ? `+${formatMinutes(chargedSec)} 충전` : right > 0 ? '시간이 가득 차 있어요' : '이번엔 충전이 없어요'}</T>
      </View>
      {missedWords.length > 0 && (
        <Card style={{ marginTop: 28, gap: 10 }}>
          <Muted style={{ fontWeight: '700', fontSize: 13 }}>다음에 다시 나올 단어</Muted>
          {missedWords.map((w) => (
            <Row key={w.id} style={{ gap: 8 }}>
              <T style={{ fontWeight: '800' }}>{w.word}</T>
              <Muted style={{ flex: 1 }}>{w.meaning}</Muted>
            </Row>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { gap: 14, marginBottom: 8 },
  count: { color: colors.mute, fontWeight: '700', fontSize: 13, minWidth: 34, textAlign: 'right' },
  promptBox: { alignItems: 'center', paddingTop: 40, paddingBottom: 36 },
  promptWord: { fontSize: 38, fontWeight: '800', letterSpacing: -0.8, textAlign: 'center' },
  promptMeaning: { fontSize: 26, fontWeight: '800', letterSpacing: -0.6, textAlign: 'center', lineHeight: 34 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.md, paddingVertical: 17, paddingHorizontal: 18, minHeight: 58 },
  choiceText: { flex: 1, fontSize: 16, fontWeight: '600' },
  choiceWord: { fontSize: 18, fontWeight: '700' },
  tag: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  tagText: { fontSize: 12, fontWeight: '700' },
  badge: { width: 72, height: 72, borderRadius: 24, backgroundColor: colors.charge, alignItems: 'center', justifyContent: 'center' },
  charged: { color: colors.charge, fontSize: 20, fontWeight: '800', marginTop: 8 },
});
