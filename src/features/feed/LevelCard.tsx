import { StyleSheet, View } from 'react-native';

import { dark } from '@/components/dark';
import { Button, T } from '@/components/ui';
import type { LevelHint } from '@/core/progress';
import { LEVEL_LABEL, LEVELS, type Level } from '@/core/words';
import { useAppStore } from '@/store/app-store';
import { colors } from '@/theme';

import { NextHint } from './NextHint';

/** Shown once in the feed when the first words of a level were nearly all known, or half of them missed. */
export function LevelCard({ hint, from, still, onNext }: { hint: LevelHint; from: Level; /** False while the card is coming in. */ still: () => boolean; onNext: () => void }) {
  const update = useAppStore((s) => s.updateSettings);
  const up = LEVELS.indexOf(hint.to) > LEVELS.indexOf(from);
  const to = LEVEL_LABEL[hint.to];
  return (
    <View style={styles.card}>
      <View style={styles.body}>
        <T accessibilityRole="header" style={styles.title} maxFontSizeMultiplier={1.2}>
          {to} 단어로{'\n'}{up ? '올려' : '내려'} 볼까요?
        </T>
        <T style={styles.sub}>{up ? `${hint.size}개 중 ${hint.known}개를 이미 알아요` : `${hint.size}개 중 ${hint.size - hint.known}개를 틀렸어요`}</T>
      </View>
      {/* A new level starts a fresh feed; the records stay. A double tap on "다음 5개" must not land on this. */}
      <Button label={`${to}으로 ${up ? '올리기' : '내리기'}`} variant="paper" onPress={() => still() && update({ level: hint.to })} />
      <NextHint what="그대로 하기" onPress={() => still() && onNext()} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 28, padding: 24, backgroundColor: dark.card },
  body: { flex: 1, justifyContent: 'center' },
  title: { color: colors.white, fontSize: 40, lineHeight: 52, fontWeight: '900', letterSpacing: -1.4 },
  sub: { color: colors.onCard, fontSize: 18, fontWeight: '700', marginTop: 14 },
});
