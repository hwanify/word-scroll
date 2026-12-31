import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { DarkScreen, DMuted, DText, dark, listBody } from '@/components/dark';
import { Tap } from '@/components/Tap';
import { Segmented } from '@/components/ui';
import { deckById } from '@/core/decks';
import { myWords, progressOf, type MyWords } from '@/core/progress';
import { LEVEL_LABEL, wordsOf } from '@/core/words';
import { WordRow } from '@/features/words/WordRow';
import { closeScreen } from '@/navigation';
import { useAppStore } from '@/store/app-store';

type Part = keyof MyWords;

/** Tab name, the line above the words, and the line when there are none. */
const PARTS: { id: Part; name: string; rule?: string; none: string }[] = [
  { id: 'learned', name: '외운', none: '한 번 맞힌 단어를 3일 뒤에 또 맞히면 여기에 모여요' },
  { id: 'once', name: '한 번 맞힌', rule: '한 번 더 맞히면 외운 단어가 돼요', none: '지금은 없어요' },
  { id: 'missed', name: '틀린', rule: '세 번 맞히면 외운 단어가 돼요', none: '틀린 단어가 없어요' },
];

const ko = (n: number) => n.toLocaleString('ko-KR');

/** 내 단어: every word of the chosen book answered so far, by how well it is known. */
export default function Words() {
  const study = useAppStore((s) => s.study);
  const deck = useAppStore((s) => s.deck);
  const level = useAppStore((s) => s.level);
  const mine = useMemo(() => myWords(study, wordsOf(deck)), [study, deck]);
  const p = useMemo(() => progressOf(study, wordsOf(deck), level), [study, deck, level]);
  // Nothing is learned in the first three days: open on the words there are.
  const [part, setPart] = useState<Part>(() => PARTS.find((x) => mine[x.id].length > 0)?.id ?? 'learned');
  const { rule, none } = PARTS.find((x) => x.id === part)!;
  const list = mine[part];

  const top = (
    <View style={styles.top}>
      <DText style={styles.book}>
        {deckById(deck).name} {LEVEL_LABEL[level]} {ko(p.levelTotal)}개 중 {ko(p.levelRight)}개 맞혔어요
      </DText>
      <Segmented<Part> options={PARTS.map(({ id, name }) => ({ id, label: `${name} ${ko(mine[id].length)}` }))} value={part} onChange={setPart} />
      {(rule || list.length === 0) && <DMuted style={styles.rule}>{list.length === 0 ? none : rule}</DMuted>}
    </View>
  );

  return (
    <DarkScreen
      title="내 단어"
      list
      right={
        <Tap accessibilityLabel="닫기" onPress={closeScreen} hitSlop={12}>
          <Ionicons name="close" size={26} color={dark.mute} />
        </Tap>
      }
    >
      <FlatList
        // Each part starts at its top.
        key={part}
        data={list}
        keyExtractor={(x) => x.word.id}
        renderItem={({ item }) => <WordRow word={item.word} step={item.step} />}
        ListHeaderComponent={top}
        contentContainerStyle={listBody}
        showsVerticalScrollIndicator={false}
      />
    </DarkScreen>
  );
}

const styles = StyleSheet.create({
  top: { paddingTop: 8, paddingBottom: 14, gap: 18 },
  book: { fontSize: 16, fontWeight: '600', marginHorizontal: 4 },
  rule: { fontSize: 14, marginHorizontal: 4 },
});
