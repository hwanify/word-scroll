import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, Share, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DarkScreen, DMuted, DRow, DText, dark, listBody } from '@/components/dark';
import { Tap } from '@/components/Tap';
import { Button } from '@/components/ui';
import { addDraft, BOOK_NAME, BOOK_NAME_MAX, BOOK_WORDS_MAX, offersFor, savable, type DraftWord } from '@/core/myBooks';
import { packPages } from '@/core/pagePack';
import type { Page } from '@/core/pageWords';
import { askScanFrom, dropScan, passedScan, scanWords } from '@/features/books/scan';
import { closeScreen, openWords } from '@/navigation';
import { ask } from '@/platform/ask';
import { canScan } from '@/platform/pageScan';
import { useAppStore } from '@/store/app-store';
import { colors, font } from '@/theme';

/** A word on the list: `n` is its place on the page, `key` tells the rows apart. */
interface Line extends DraftWord {
  key: string;
  n: number;
}

/** Doubtful words first, so they are seen without a search; the rest as on the page. */
function lined(words: readonly DraftWord[], from = 0): Line[] {
  const all = words.map((w, i): Line => ({ ...w, key: w.id ?? `new-${from + i}`, n: from + i }));
  return [...all.filter((l) => l.unsure), ...all.filter((l) => !l.unsure)];
}

/**
 * The words of a book before they are saved: what was read from the photos, or a saved book
 * being changed. A tap on a word opens it to be corrected or removed.
 */
export default function MyBook() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const old = useAppStore((s) => s.myBooks.find((b) => b.id === id));
  const saveBook = useAppStore((s) => s.saveBook);
  const removeBook = useAppStore((s) => s.removeBook);
  const update = useAppStore((s) => s.updateSettings);
  const insets = useSafeAreaInsets();

  const [scan] = useState(() => (id ? null : passedScan()));
  const [name, setName] = useState(old?.name ?? scan?.title ?? '');
  const [lines, setLines] = useState<Line[]>(() => lined(old?.words ?? scan?.words ?? []));
  const [open, setOpen] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  /** Anything to lose by closing: a new scan, or a change to a saved book. */
  const [dirty, setDirty] = useState(!id && lines.length > 0);
  /** What the reader saw, for the hidden "send the reading" (a long press on the count). */
  const pages = useRef<Page[]>(scan?.pages ?? []);
  const count = useRef(lines.length);

  // The line being typed in is not one to be told about.
  const unsure = lines.filter((l) => l.key !== open && (l.unsure || !l.meaning.trim() || !l.word.trim())).length;

  const change = (key: string, patch: Partial<DraftWord>) => {
    setLines((all) => all.map((l) => (l.key === key ? { ...l, ...patch, unsure: false } : l)));
    setDirty(true);
  };
  const remove = (key: string) => {
    setLines((all) => all.filter((l) => l.key !== key));
    setOpen(null);
    setDirty(true);
  };
  const toggle = (key: string) => {
    // Looked at: no longer doubtful. A line left empty goes away; a meaning still waits for its word.
    setLines((all) => all.filter((l) => l.key !== open || l.word.trim() || l.meaning.trim()).map((l) => (l.key === open ? { ...l, unsure: false } : l)));
    setOpen(open === key ? null : key);
  };
  const add = () => {
    const key = `new-${count.current}`;
    setLines((all) => [...all, { key, n: count.current++, word: '', meaning: '' }]);
    setOpen(key);
    setDirty(true);
  };

  const more = async () => {
    const from = await askScanFrom();
    if (!from) return;
    setReading(true);
    try {
      const next = await scanWords(from);
      if (!next) return;
      const added = addDraft(lines, next.words).slice(lines.length);
      if (added.length === 0) {
        ask('새 단어가 없어요', '단어와 뜻이 함께 보이게 찍어 주세요.', [{ text: '확인' }]);
        return;
      }
      pages.current = [...pages.current, ...next.pages];
      setLines((all) => [...all, ...lined(added, count.current)]);
      count.current += added.length;
      setDirty(true);
    } catch {
      ask('사진을 읽지 못했어요', '다시 해 주세요.', [{ text: '확인' }]);
    } finally {
      setReading(false);
    }
  };

  const ordered = [...lines].sort((a, b) => a.n - b.n);
  const good = savable(ordered);
  const noMeaning = ordered.filter((l) => l.word.trim() && !l.meaning.trim()).length;
  const noWord = ordered.filter((l) => !l.word.trim() && l.meaning.trim()).length;

  /** Leave the screen: the scan it was opened with is done with. */
  const leave = () => {
    dropScan();
    closeScreen();
  };

  const save = () => {
    const go = () => {
      const saved = saveBook({ id: old?.id, name, words: good });
      dropScan();
      if (old) {
        closeScreen();
        return;
      }
      // A new book: straight to its first words.
      update({ deck: saved });
      openWords();
    };
    const left = noWord > 0 ? `단어나 뜻이 빠진 줄 ${noWord + noMeaning}개` : `뜻이 없는 단어 ${noMeaning}개`;
    if (noWord + noMeaning > 0) ask(left, '빼고 저장할까요?', [{ text: '취소', style: 'cancel' }, { text: '빼고 저장', onPress: go }]);
    else go();
  };

  const close = () => {
    if (!dirty) leave();
    else ask('저장하지 않고 닫을까요?', '고친 내용이 사라져요.', [{ text: '취소', style: 'cancel' }, { text: '닫기', style: 'destructive', onPress: leave }]);
  };

  const erase = () => {
    if (!old) return;
    ask(`‘${old.name}’ 단어장을 지울까요?`, '이 단어장의 기록도 함께 지워져요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '지우기',
        style: 'destructive',
        onPress: () => {
          removeBook(old.id);
          closeScreen();
        },
      },
    ]);
  };

  const sendReading = () => {
    if (pages.current.length > 0) void Share.share({ message: packPages(pages.current) });
  };

  return (
    <DarkScreen
      title="단어장"
      list
      right={
        <Tap accessibilityLabel="닫기" onPress={close} hitSlop={12}>
          <Ionicons name="close" size={26} color={dark.mute} />
        </Tap>
      }
    >
      <FlatList
        style={{ flex: 1 }}
        data={lines}
        keyExtractor={(l) => l.key}
        renderItem={({ item }) => (
          <WordRow line={item} open={open === item.key} onToggle={() => toggle(item.key)} onChange={(patch) => change(item.key, patch)} onRemove={() => remove(item.key)} />
        )}
        ListHeaderComponent={
          <View style={styles.head}>
            <TextInput
              accessibilityLabel="단어장 이름"
              value={name}
              onChangeText={(t) => {
                setName(t);
                setDirty(true);
              }}
              placeholder={BOOK_NAME}
              placeholderTextColor={dark.mute}
              maxLength={BOOK_NAME_MAX}
              returnKeyType="done"
              style={styles.name}
            />
            <Tap accessible={false} onLongPress={sendReading} delayLongPress={1500} style={styles.counts}>
              <DMuted style={styles.count}>{lines.length.toLocaleString('ko-KR')}개</DMuted>
              {unsure > 0 && <DText style={[styles.count, { color: colors.mark }]}>노란 단어 {unsure}개는 확인해 주세요</DText>}
            </Tap>
          </View>
        }
        ListFooterComponent={
          <View style={styles.foot}>
            <DRow title="단어 추가" onPress={add} right={chevron} />
            {canScan && <DRow title={reading ? '읽는 중…' : '사진 더 추가'} onPress={reading ? undefined : () => void more()} right={chevron} />}
            {old && <DRow title="단어장 지우기" color={colors.bad} onPress={erase} />}
          </View>
        }
        contentContainerStyle={listBody}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      />
      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Button label={good.length > BOOK_WORDS_MAX - 1 ? `${BOOK_WORDS_MAX}개까지 저장` : '저장'} onPress={save} disabled={good.length === 0 || reading || (!!old && !dirty)} />
      </View>
    </DarkScreen>
  );
}

function WordRow({
  line,
  open,
  onToggle,
  onChange,
  onRemove,
}: {
  line: Line;
  open: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<DraftWord>) => void;
  onRemove: () => void;
}) {
  const check = line.unsure || !line.meaning.trim() || !line.word.trim();
  if (!open) {
    // A meaning whose word the reader missed: the word is to be written.
    const named = !!line.word.trim();
    return (
      <Tap accessibilityLabel={`${named ? line.word : '단어 없음'}, ${line.meaning || '뜻 없음'}${check ? ', 확인할 단어' : ''}. 고치려면 누르세요`} onPress={onToggle} style={styles.line}>
        <DText accessibilityLanguage={named ? 'en-US' : 'ko-KR'} style={[styles.word, check && { color: colors.mark }, !named && styles.toWrite]}>
          {named ? line.word : '단어 적기'}
        </DText>
        <DMuted style={[styles.meaning, !line.meaning.trim() && { color: colors.mark }]} numberOfLines={2}>
          {line.meaning.trim() ? line.meaning : '뜻 적기'}
        </DMuted>
      </Tap>
    );
  }
  return (
    <View style={styles.edit}>
      <TextInput
        accessibilityLabel="단어"
        value={line.word}
        onChangeText={(word) => onChange({ word })}
        placeholder="단어"
        placeholderTextColor={dark.mute}
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus={!line.word}
        returnKeyType="done"
        onSubmitEditing={onToggle}
        style={[styles.input, styles.word]}
      />
      <TextInput
        accessibilityLabel="뜻"
        value={line.meaning}
        onChangeText={(meaning) => onChange({ meaning })}
        placeholder="뜻"
        placeholderTextColor={dark.mute}
        autoFocus={!!line.word && !line.meaning}
        returnKeyType="done"
        onSubmitEditing={onToggle}
        style={[styles.input, { fontSize: 17, lineHeight: 24 }]}
      />
      {offersFor(line).map((o) => {
        const text = o.word ?? o.meaning ?? '';
        // The meaning given up stays on offer: a tap back.
        const take = () => onChange(o.word ? { word: o.word } : { meaning: text, alt: line.meaning });
        return (
          <Tap key={text} accessibilityRole="button" accessibilityLabel={`${text}, 이걸로 바꾸기`} onPress={take} style={styles.offer}>
            <DText accessibilityLanguage={o.word ? 'en-US' : 'ko-KR'} style={styles.offerText} numberOfLines={1}>
              {text}
            </DText>
          </Tap>
        );
      })}
      <View style={styles.editEnd}>
        <Tap accessibilityRole="button" onPress={onRemove} hitSlop={8}>
          <DText style={{ color: colors.bad, fontSize: 15, fontWeight: '700' }}>지우기</DText>
        </Tap>
        <Tap accessibilityRole="button" onPress={onToggle} hitSlop={8}>
          <DText style={{ fontSize: 15, fontWeight: '700' }}>완료</DText>
        </Tap>
      </View>
    </View>
  );
}

const chevron = <Ionicons name="chevron-forward" size={18} color={dark.mute} />;

const styles = StyleSheet.create({
  head: { marginHorizontal: 4, marginTop: 4, marginBottom: 12 },
  name: { color: dark.text, fontFamily: font.family, fontSize: 30, fontWeight: '900', letterSpacing: -0.8, paddingVertical: 4 },
  counts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, marginTop: 2 },
  count: { fontSize: 15, lineHeight: 22 },
  line: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 16, paddingVertical: 9, paddingHorizontal: 4 },
  word: { fontSize: 19, lineHeight: 26, fontWeight: '800', letterSpacing: -0.4, flexShrink: 0, maxWidth: '62%' },
  meaning: { flexShrink: 1, fontSize: 15, lineHeight: 22, textAlign: 'right' },
  toWrite: { fontSize: 15, lineHeight: 26, fontWeight: '400', letterSpacing: 0 },
  offer: { paddingVertical: 9 },
  offerText: { color: colors.tap, fontSize: 16, lineHeight: 22, fontWeight: '700' },
  edit: { marginVertical: 8, paddingHorizontal: 14, paddingTop: 6, paddingBottom: 12, borderRadius: 14, backgroundColor: dark.card, gap: 2 },
  input: { color: dark.text, fontFamily: font.family, paddingVertical: 8, maxWidth: '100%', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.22)' },
  editEnd: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  foot: { marginTop: 14 },
  bar: { paddingHorizontal: 16, paddingTop: 10, backgroundColor: dark.bg },
});
