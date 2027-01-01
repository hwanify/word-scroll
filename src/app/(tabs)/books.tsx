import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useScrollToTop } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';

import { DarkScreen, DMuted, DRow, DSection, dark } from '@/components/dark';
import { Tap } from '@/components/Tap';
import { Segmented } from '@/components/ui';
import { DECKS, isMyDeck, levelAbout } from '@/core/decks';
import { countsByBook } from '@/core/progress';
import { LEVEL_LABEL, LEVELS, wordById, wordsOf, type Level } from '@/core/words';
import { askScanFrom, passScan, scanWords } from '@/features/books/scan';
import { ask } from '@/platform/ask';
import { canScan } from '@/platform/pageScan';
import { useAppStore } from '@/store/app-store';

/** "외운 단어 99개" of a book, or "맞힌 단어 12개" in the first days. */
function bookNote(c: { learned: number; right: number } | undefined): string {
  if (!c || c.right === 0) return '';
  return c.learned > 0 ? `외운 단어 ${c.learned.toLocaleString('ko-KR')}개` : `맞힌 단어 ${c.right.toLocaleString('ko-KR')}개`;
}

/** 단어장: the book being studied and its level, the user's own books, and making one from photos. */
export default function Books() {
  const deck = useAppStore((s) => s.deck);
  const level = useAppStore((s) => s.level);
  const myBooks = useAppStore((s) => s.myBooks);
  const update = useAppStore((s) => s.updateSettings);
  const study = useAppStore((s) => s.study);
  // Words of the other books are kept: their numbers stay in the list after switching.
  const books = useMemo(() => countsByBook(study, (id) => wordById(id)?.deck), [study]);
  /** Photos are being read. */
  const [reading, setReading] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scroll);

  const makeBook = async () => {
    const from = await askScanFrom();
    if (!from) return;
    setReading(true);
    try {
      const scan = await scanWords(from);
      if (!scan) return;
      if (scan.words.length === 0) {
        ask('단어를 찾지 못했어요', '단어와 뜻이 함께 보이게 찍어 주세요.', [{ text: '확인' }]);
        return;
      }
      passScan(scan);
      router.push('/my-book');
    } catch {
      ask('사진을 읽지 못했어요', '다시 해 주세요.', [{ text: '확인' }]);
    } finally {
      setReading(false);
    }
  };

  const check = <Ionicons name="checkmark" size={22} color={dark.text} style={{ marginRight: -6 }} />;

  return (
    <DarkScreen title="단어장" scroll={scroll}>
      <View style={{ marginTop: 14 }}>
        {DECKS.filter((d) => wordsOf(d.id).length > 0).map((d) => (
          <DRow
            key={d.id}
            title={d.name}
            selected={d.id === deck}
            onPress={() => update({ deck: d.id })}
            left={d.id === deck && check}
            right={<DMuted style={{ fontSize: 14 }}>{bookNote(books[d.id])}</DMuted>}
          />
        ))}
      </View>

      {/* A book of the user's own has no levels. */}
      {!isMyDeck(deck) && (
        <DSection title="레벨">
          <Segmented<Level> options={LEVELS.map((id) => ({ id, label: LEVEL_LABEL[id] }))} value={level} onChange={(v) => update({ level: v })} />
          <DMuted style={styles.text}>{levelAbout(deck, level)}</DMuted>
        </DSection>
      )}

      {(canScan || myBooks.length > 0) && (
        <DSection title="내 단어장">
          <View>
            {/* A tap studies the book; the number at the end opens its words. */}
            {myBooks.map((b) => (
              <DRow
                key={b.id}
                title={b.name}
                selected={b.id === deck}
                onPress={() => update({ deck: b.id })}
                left={b.id === deck && check}
                right={
                  <Tap accessibilityLabel={`${b.name} 단어 ${b.words.length}개, 고치기`} onPress={() => router.push({ pathname: '/my-book', params: { id: b.id } })} hitSlop={10} style={styles.value}>
                    <DMuted style={{ fontSize: 14 }}>{b.words.length.toLocaleString('ko-KR')}개</DMuted>
                    {chevron}
                  </Tap>
                }
              />
            ))}
            {canScan && <DRow title={reading ? '읽는 중…' : '사진으로 만들기'} onPress={reading ? undefined : () => void makeBook()} right={chevron} />}
          </View>
        </DSection>
      )}
    </DarkScreen>
  );
}

const chevron = <Ionicons name="chevron-forward" size={18} color={dark.mute} />;

const styles = StyleSheet.create({
  text: { fontSize: 14, lineHeight: 21, marginHorizontal: 4 },
  value: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
