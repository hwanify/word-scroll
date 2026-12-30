import { StyleSheet, View } from 'react-native';

import { splitNote } from '@/core/meaning';

import type { Word } from '@/core/words';

import { DMuted, DText } from './dark';
import { PosBadge } from './PosBadge';

/** A word and its meaning under it, as in every word list (복습, 복습 끝, 5문제 결과). */
export function WordLine({ word, full = false }: { word: Word; /** The whole meaning with its note, not just one line. */ full?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <DText accessibilityLanguage="en-US" style={styles.word}>{word.word}</DText>
      <View style={styles.meaning}>
        <PosBadge word={word} size={18} line={21} />
        <DMuted style={styles.text} numberOfLines={full ? undefined : 1}>
          {full ? word.meaning : splitNote(word.meaning).text}
        </DMuted>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  word: { fontSize: 19, fontWeight: '800', letterSpacing: -0.4 },
  meaning: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 3 },
  text: { flex: 1, fontSize: 15, lineHeight: 21 },
});
