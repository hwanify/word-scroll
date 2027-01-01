import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { DarkScreen, DMuted, DText, dark, listBody } from '@/components/dark';
import { Tap } from '@/components/Tap';
import { splitNote } from '@/core/meaning';
import { learnedWords } from '@/core/progress';
import { wordsOf, type Word } from '@/core/words';
import { Example } from '@/features/feed/Example';
import { closeScreen } from '@/navigation';
import { useAppStore } from '@/store/app-store';
import { colors, type } from '@/theme';

/** Learned words of the chosen book, newest first: how many, then one line for each. */
export default function Words() {
  const study = useAppStore((s) => s.study);
  const deck = useAppStore((s) => s.deck);
  const words = useMemo(() => learnedWords(study, wordsOf(deck)), [study, deck]);

  return (
    <DarkScreen
      title="외운 단어"
      list
      right={
        <Tap accessibilityLabel="닫기" onPress={closeScreen} hitSlop={12}>
          <Ionicons name="close" size={26} color={dark.mute} />
        </Tap>
      }
    >
      <FlatList
        data={words}
        keyExtractor={(w) => w.id}
        renderItem={({ item }) => <Line word={item} />}
        ListHeaderComponent={
          words.length > 0 ? (
            <DText style={styles.count} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={1}>
              {words.length.toLocaleString('ko-KR')}
              <DText style={styles.unit}>개</DText>
            </DText>
          ) : (
            <DText style={styles.none}>아직 외운{'\n'}단어가 없어요</DText>
          )
        }
        contentContainerStyle={listBody}
        showsVerticalScrollIndicator={false}
      />
    </DarkScreen>
  );
}

/** The word on the left, its meaning on the right. A tap shows the whole meaning and the example. */
function Line({ word: w }: { word: Word }) {
  const [open, setOpen] = useState(false);
  return (
    <Tap
      accessibilityLabel={`${w.word}, ${w.meaning}${open ? `. ${w.example} ${w.exampleKo ?? ''}` : ''}`}
      accessibilityState={{ expanded: open }}
      onPress={() => setOpen((o) => !o)}
      style={styles.line}
    >
      <View style={styles.pair}>
        <DText accessibilityLanguage="en-US" style={styles.word}>{w.word}</DText>
        <DMuted style={[styles.meaning, open && { color: dark.text }]} numberOfLines={open ? undefined : w.word.length > 20 ? 2 : 1}>
          {open ? w.meaning : splitNote(w.meaning).text}
        </DMuted>
      </View>
      {open && !!w.example && (
        <View style={styles.example}>
          <Example sentence={w.example} word={w.word} size={16} color={dark.text} strong={colors.mark} />
          {w.exampleKo ? <DMuted style={styles.exampleKo}>{w.exampleKo}</DMuted> : null}
        </View>
      )}
    </Tap>
  );
}

const styles = StyleSheet.create({
  count: { fontSize: 72, lineHeight: 84, fontWeight: '900', letterSpacing: -2.5, marginHorizontal: 4, marginTop: 4, marginBottom: 14 },
  unit: { fontSize: 40, fontWeight: '900', letterSpacing: -1 },
  none: { ...type.title, marginTop: 14, marginHorizontal: 4 },
  line: { paddingVertical: 9, paddingHorizontal: 4 },
  pair: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 16 },
  // A long phrase wraps, and its meaning may take two lines beside it.
  word: { fontSize: 19, lineHeight: 26, fontWeight: '800', letterSpacing: -0.4, flexShrink: 0, maxWidth: '62%' },
  meaning: { flexShrink: 1, fontSize: 15, lineHeight: 22, textAlign: 'right' },
  example: { marginTop: 6, marginBottom: 10 },
  exampleKo: { marginTop: 4, fontSize: 14, lineHeight: 21 },
});
