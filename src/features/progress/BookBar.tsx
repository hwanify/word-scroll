import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { DMuted } from '@/components/dark';
import { deckById } from '@/core/decks';
import { nextMilestone, progressOf } from '@/core/progress';
import { LEVEL_LABEL, wordsOf } from '@/core/words';
import { useAppStore } from '@/store/app-store';
import { colors } from '@/theme';

import { StatHead } from './StatHead';

/**
 * 오늘 tab: words of the chosen book and level answered right at least once. The bar runs to the
 * next round number, not to the end of the level: out of 3,749 words a day's work can't be seen.
 */
export function BookBar() {
  const study = useAppStore((s) => s.study);
  const deck = useAppStore((s) => s.deck);
  const level = useAppStore((s) => s.level);
  const p = useMemo(() => progressOf(study, wordsOf(deck), level), [study, deck, level]);
  const goal = Math.min(nextMilestone(p.levelRight), p.levelTotal);
  const name = `${deckById(deck).name} ${LEVEL_LABEL[level]}`;
  const part = (n: number) => ({ width: `${goal ? (n / goal) * 100 : 0}%` }) as const;

  return (
    <View accessible accessibilityLabel={`${name}, ${p.levelTotal}개 중 ${p.levelRight}개 맞혔어요. 외운 단어 ${p.learned}개`}>
      {/* Learned words of the whole book, as on the celebration card: they stay when the level changes. */}
      <StatHead label={`${name} 맞힌 단어`} count={p.levelRight} note={p.learned > 0 ? `외운 단어 ${p.learned.toLocaleString('ko-KR')}개` : undefined} />
      <View style={styles.row}>
        <View style={styles.track}>
          {/* Right at least once, and learned for good on top of it. */}
          <View style={[styles.fill, styles.right, part(p.levelRight)]} />
          <View style={[styles.fill, part(p.levelLearned)]} />
        </View>
        <DMuted style={styles.goal}>{goal.toLocaleString('ko-KR')}개</DMuted>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3, backgroundColor: colors.accent },
  right: { position: 'absolute', backgroundColor: 'rgba(47,91,255,0.45)' },
  goal: { fontSize: 13 },
});
