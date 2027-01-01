import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams, useScrollToTop } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { AppState, Linking, StyleSheet, View, type ScrollView } from 'react-native';

import { DarkScreen, DMuted, DRow, DSection, dark } from '@/components/dark';
import { Tap } from '@/components/Tap';
import { Mono, Segmented } from '@/components/ui';
import { DECKS, isMyDeck, levelAbout } from '@/core/decks';
import { countsByBook } from '@/core/progress';
import { formatMinutes } from '@/core/format';
import { ruleAt, waitingNote, type TimeRules } from '@/core/timeRules';
import { LEVEL_LABEL, LEVELS, wordById, wordsOf, type Level } from '@/core/words';
import { NewVersion, VersionRow } from '@/features/about/Version';
import { askScanFrom, passScan, scanWords } from '@/features/books/scan';
import { LockedAppList } from '@/features/lock/LockedAppList';
import { useLockPicker } from '@/features/lock/LockPicker';
import { planDailySummaries } from '@/features/summary/schedule';
import { EmergencyUnlock } from '@/features/time/EmergencyUnlock';
import { RULE_TITLE, TimeSheet } from '@/features/time/TimeSheet';
import { blocker } from '@/lock/blocker';
import { syncLock } from '@/lock/sync';
import { ask } from '@/platform/ask';
import { notificationsAllowed, notificationsBlocked, requestNotifications } from '@/platform/notifications';
import { canScan } from '@/platform/pageScan';
import { useAppStore, useNow } from '@/store/app-store';
import { colors } from '@/theme';

/** "외운 단어 99개" of a book, or "맞힌 단어 12개" in the first days. */
function bookNote(c: { learned: number; right: number } | undefined): string {
  if (!c || c.right === 0) return '';
  return c.learned > 0 ? `외운 단어 ${c.learned.toLocaleString('ko-KR')}개` : `맞힌 단어 ${c.right.toLocaleString('ko-KR')}개`;
}

export default function Settings() {
  const level = useAppStore((s) => s.level);
  const sayWords = useAppStore((s) => s.sayWords);
  const deck = useAppStore((s) => s.deck);
  const myBooks = useAppStore((s) => s.myBooks);
  /** Photos are being read. */
  const [reading, setReading] = useState(false);
  const update = useAppStore((s) => s.updateSettings);
  const resetAll = useAppStore((s) => s.resetAll);
  const perWord = useAppStore((s) => s.perWord);
  const maxTime = useAppStore((s) => s.maxTime);
  const rules = { perWord, maxTime };
  /** The time rule being changed. */
  const [sheet, setSheet] = useState<keyof TimeRules | null>(null);
  const now = useNow(60_000);
  const study = useAppStore((s) => s.study);
  // Words of the other books are kept: their numbers stay in the list after switching.
  const books = useMemo(() => countsByBook(study, (id) => wordById(id)?.deck), [study]);
  const picker = useLockPicker();
  const native = blocker.kind === 'ios-screentime';
  const [note, setNote] = useState('');
  const [notify, setNotify] = useState<boolean | null>(null);
  /** Technical details of the lock, only shown when asked for. */
  const [diagnose, setDiagnose] = useState(false);

  // "잠근 앱" on 오늘 opens this screen at the top, where the apps are.
  const { apps } = useLocalSearchParams<{ apps?: string }>();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scroll);
  useEffect(() => {
    if (apps) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [apps]);

  useEffect(() => {
    const check = () => void notificationsAllowed().then(setNotify);
    check();
    // Coming back from the 설정 app.
    const sub = AppState.addEventListener('change', (st) => st === 'active' && check());
    return () => sub.remove();
  }, []);

  const pick = async () => {
    setNote('');
    if (!(await picker.open())) setNote('스크린타임 권한이 없으면 앱을 잠글 수 없어요. 설정 앱의 스크린타임에서 허용해 주세요.');
  };

  const allowNotify = async () => {
    if (await notificationsBlocked()) return void Linking.openSettings();
    const ok = await requestNotifications();
    setNotify(ok);
    if (!ok) return;
    void planDailySummaries();
    void blocker.refreshShield();
  };

  const erase = () =>
    ask('모든 기록을 지울까요?', '단어 기록, 복습 단어, 남은 시간, 연속 기록이 모두 사라져요. 되돌릴 수 없어요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '지우기',
        style: 'destructive',
        onPress: () => {
          resetAll();
          void syncLock();
          void planDailySummaries();
          router.replace('/onboarding');
        },
      },
    ]);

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

  return (
    <DarkScreen title="설정" scroll={scroll}>
      {picker.element}
      {sheet && <TimeSheet rule={sheet} onClose={() => setSheet(null)} />}
      <NewVersion />

      <DSection title="잠글 앱" style={{ marginTop: 14 }}>
        {!native ? (
          <DMuted style={styles.text}>{blocker.description}</DMuted>
        ) : (
          <View>
            {picker.count > 0 && <LockedAppList max={4} />}
            <DRow title={picker.saving ? '저장하는 중…' : picker.count > 0 ? '앱 바꾸기' : '잠글 앱 고르기'} onPress={picker.saving ? undefined : pick} right={chevron} />
          </View>
        )}
        {note ? <DMuted style={[styles.text, { color: colors.bad }]}>{note}</DMuted> : null}
      </DSection>

      <DSection title="단어장">
        <View>
          {DECKS.filter((d) => wordsOf(d.id).length > 0).map((d) => (
            <DRow
              key={d.id}
              title={d.name}
              selected={d.id === deck}
              onPress={() => update({ deck: d.id })}
              left={d.id === deck && <Ionicons name="checkmark" size={22} color={dark.text} style={{ marginRight: -6 }} />}
              right={<DMuted style={{ fontSize: 14 }}>{bookNote(books[d.id])}</DMuted>}
            />
          ))}
          {/* The user's own books: a tap studies it, the number at the end opens its words. */}
          {myBooks.map((b) => (
            <DRow
              key={b.id}
              title={b.name}
              selected={b.id === deck}
              onPress={() => update({ deck: b.id })}
              left={b.id === deck && <Ionicons name="checkmark" size={22} color={dark.text} style={{ marginRight: -6 }} />}
              right={
                <Tap accessibilityLabel={`${b.name} 단어 ${b.words.length}개, 고치기`} onPress={() => router.push({ pathname: '/my-book', params: { id: b.id } })} hitSlop={10} style={styles.value}>
                  <DMuted style={{ fontSize: 14 }}>{b.words.length.toLocaleString('ko-KR')}개</DMuted>
                  {chevron}
                </Tap>
              }
            />
          ))}
          {canScan && <DRow title={reading ? '읽는 중…' : '사진으로 단어장 만들기'} onPress={reading ? undefined : () => void makeBook()} right={chevron} />}
        </View>
      </DSection>

      {/* A book of the user's own has no levels. */}
      {!isMyDeck(deck) && (
        <DSection title="레벨">
          <Segmented<Level> options={LEVELS.map((id) => ({ id, label: LEVEL_LABEL[id] }))} value={level} onChange={(v) => update({ level: v })} />
          <DMuted style={styles.text}>{levelAbout(deck, level)}</DMuted>
        </DSection>
      )}

      <DSection title="시간">
        <View>
          {(['perWord', 'maxTime'] as const).map((id) => (
            <DRow
              key={id}
              title={RULE_TITLE[id]}
              sub={waitingNote(rules[id], now)}
              onPress={() => setSheet(id)}
              right={
                <View style={styles.value}>
                  <DMuted style={{ fontSize: 16 }}>{formatMinutes(ruleAt(rules[id], now) * 60)}</DMuted>
                  {chevron}
                </View>
              }
            />
          ))}
        </View>
      </DSection>

      <DSection title="그 밖에">
        <View>
          {!(native && picker.count === 0) && <EmergencyUnlock />}
          <DRow
            title="단어 자동으로 읽기"
            sub={sayWords ? '영어 단어가 나오면 바로 읽어 줘요' : '꺼도 단어를 누르면 읽어 줘요'}
            onPress={() => update({ sayWords: !sayWords })}
            right={<DMuted style={{ fontSize: 15 }}>{sayWords ? '켜짐' : '꺼짐'}</DMuted>}
          />
          {native && (
            <DRow
              title="알림"
              sub={notify === false ? '켜야 잠금 화면에서 단어로 넘어와요' : '밤 10시 결산, 잠금 화면에서 단어로 오기'}
              // Once on, only the 설정 app can turn it off.
              onPress={notify ? () => void Linking.openSettings() : undefined}
              right={notify ? <DMuted style={{ fontSize: 15 }}>켜짐</DMuted> : null}
              action={notify === false ? { label: '켜기', onPress: () => void allowNotify() } : undefined}
            />
          )}
          <DRow title="모든 기록 지우기" sub="기록은 이 폰에만 있어요" color={colors.bad} onPress={erase} />
          {/* Tapping the version shows the technical details of the lock. */}
          <VersionRow onPress={native ? () => setDiagnose((x) => !x) : undefined} />
          {native && diagnose && <Mono style={styles.diagnose}>{blocker.diagnose()}</Mono>}
        </View>
      </DSection>
    </DarkScreen>
  );
}

const chevron = <Ionicons name="chevron-forward" size={18} color={dark.mute} />;

const styles = StyleSheet.create({
  text: { fontSize: 14, lineHeight: 21, marginHorizontal: 4 },
  value: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  diagnose: { fontSize: 10, color: dark.mute, marginHorizontal: 4, fontWeight: '500' },
});
