import { StyleSheet, View } from 'react-native';

import type { Word } from '@/core/words';

import { DMuted, DText } from './dark';
import { PosBadge } from './PosBadge';

/** A word and its meaning under it, as in every word list (복습, 복습 끝, 5문제 결과). */
export function WordLine({ word, full = false }: { word: Word; /** The whole meaning, not cut to one line. */ full?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <DText style={styles.word}>{word.word}</DText>
      <View style={styles.meaning}>
        <PosBadge word={word} size={18} />
        <DMuted style={{ flex: 1 }} numberOfLines={full ? undefined : 1}>
          {word.meaning}
        </DMuted>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  word: { fontSize: 19, fontWeight: '800', letterSpacing: -0.4 },
  meaning: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
});
