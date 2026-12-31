import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DMuted, DRow, DText, dark } from '@/components/dark';
import { Pager } from '@/components/Pager';
import { Tap } from '@/components/Tap';
import { Button, T } from '@/components/ui';
import { APP_NAME, DEFAULT_WORD_MIN } from '@/constants';
import { DECKS, deckById, type DeckId } from '@/core/decks';
import { WORD_MINUTES } from '@/core/timeRules';
import { wordsOf, type Level } from '@/core/words';
import { WordCard } from '@/features/feed/WordCard';
import { LockedAppList } from '@/features/lock/LockedAppList';
import { useLockPicker } from '@/features/lock/LockPicker';
import { planDailySummaries } from '@/features/summary/schedule';
import { blocker } from '@/lock/blocker';
import { syncLock } from '@/lock/sync';
import { requestNotifications } from '@/platform/notifications';
import { useAppStore } from '@/store/app-store';
import { colors, MAX_WIDTH, type } from '@/theme';

import type { WordItem } from '@/core/feed';

const STEPS = 5;

/** The question to try on the first page: "habit" from the 수능 book. It doesn't count for anything. */
const TRY: WordItem = {
  kind: 'word',
  key: 'try',
  batch: 0,
  pos: 0,
  size: 1,
  question: { wordId: 's0023', direction: 'en-ko', prompt: 'habit', choices: ['날씨', '습관', '선물', '실수'], answerIndex: 1, review: false },
  picked: null,
  added: DEFAULT_WORD_MIN * 60,
};

/**
 * 1. try one word card  2. word book  3. starting level  4. minutes per word
 * 5. apps to lock + Screen Time permission. Picking a word book, a level or the minutes goes straight to the next page.
 */
export default function Onboarding() {
  const complete = useAppStore((s) => s.completeOnboarding);
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(TRY);
  const [deck, setDeck] = useState<DeckId | null>(null);
  const [level, setLevel] = useState<Level | null>(null);
  const [wordMin, setWordMin] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const native = blocker.kind === 'ios-screentime';
  const picker = useLockPicker();
  const book = deckById(deck ?? 'toeic');

  const pickApps = async () => {
    setNote('');
    if (!(await picker.open())) setNote('스크린타임 권한이 없으면 앱을 잠글 수 없어요. 나중에 설정 탭에서 고를 수 있어요.');
  };

  const finish = async () => {
    complete({ deck: book.id, level: level ?? 'core', wordMin: wordMin ?? DEFAULT_WORD_MIN });
    // Lock right away: the picked apps start with 0 minutes.
    void syncLock();
    if (native) await requestNotifications();
    // The lock screen's button works through a notification.
    void blocker.refreshShield();
    void planDailySummaries();
    router.replace('/');
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {picker.element}
      <View style={styles.column}>
        <View style={styles.steps} accessible accessibilityLabel={`${STEPS}단계 중 ${step + 1}단계`}>
          {Array.from({ length: STEPS }, (_, i) => (
            <View key={i} style={[styles.piece, i <= step && { backgroundColor: colors.white }]} />
          ))}
        </View>
        <Pager at={step} gap={40}>
          {(page) => (
            <>
              {page > 0 && (
                <Tap onPress={() => setStep(page - 1)} hitSlop={12} style={styles.back}>
                  <DMuted style={{ fontSize: 15, fontWeight: '600' }}>이전</DMuted>
                </Tap>
              )}

              {page === 0 && (
                <>
                  <DText accessibilityRole="header" style={[styles.title, { marginTop: 24, marginBottom: 20 }]} maxFontSizeMultiplier={1.2}>
                    {/* Says the rest of the rule once the card is answered. */}
                    {tried.picked === null
                      ? '단어 1개 맞히면\n릴스 1분이 열려요'
                      : tried.picked === TRY.question.answerIndex
                        ? '1분을 다 쓰면\n다시 잠겨요'
                        : '틀려도 괜찮아요\n나중에 또 나와요'}
                  </DText>
                  <View style={styles.card}>
                    <WordCard item={tried} onChoose={(picked) => setTried({ ...TRY, picked })} onNext={() => setStep(1)} practice />
                  </View>
                </>
              )}

              {page === 1 && (
                <ScrollView showsVerticalScrollIndicator={false}>
                  <DText accessibilityRole="header" style={styles.title}>어떤 단어를{'\n'}외울까요?</DText>
                  <View style={styles.choices}>
                    {DECKS.filter((d) => wordsOf(d.id).length > 0).map((d) => (
                      <Choice
                        key={d.id}
                        active={deck === d.id}
                        title={d.name}
                        sub={d.desc}
                        onPress={() => {
                          // Another book asks a different level question, so a level picked before no longer fits.
                          if (deck !== d.id) setLevel(null);
                          setDeck(d.id);
                          setStep(2);
                        }}
                      />
                    ))}
                  </View>
                  <DMuted style={styles.foot}>나중에 바꿀 수 있어요.</DMuted>
                </ScrollView>
              )}

              {page === 2 && (
                <ScrollView showsVerticalScrollIndicator={false}>
                  <DText accessibilityRole="header" style={styles.title}>{book.levelQuestion}</DText>
                  <View style={styles.choices}>
                    {book.levels.map((o) => (
                      <Choice
                        key={o.level}
                        active={level === o.level}
                        title={o.title}
                        sub={o.words}
                        onPress={() => {
                          setLevel(o.level);
                          setStep(3);
                        }}
                      />
                    ))}
                  </View>
                </ScrollView>
              )}

              {page === 3 && (
                <ScrollView showsVerticalScrollIndicator={false}>
                  <DText accessibilityRole="header" style={styles.title}>단어 1개에{'\n'}몇 분 열까요?</DText>
                  <View style={styles.choices}>
                    {WORD_MINUTES.map((m) => (
                      <Choice
                        key={m}
                        active={wordMin === m}
                        title={`${m}분`}
                        sub={`단어 10개에 ${m * 10}분`}
                        onPress={() => {
                          setWordMin(m);
                          setStep(4);
                        }}
                      />
                    ))}
                  </View>
                  <DMuted style={styles.foot}>나중에 바꿀 수 있어요.</DMuted>
                </ScrollView>
              )}

              {page === 4 && (
                <>
                  <ScrollView showsVerticalScrollIndicator={false} style={styles.wide} contentContainerStyle={styles.wideBody}>
                    <DText accessibilityRole="header" style={styles.title}>{picker.count > 0 ? `${picker.count}개를\n잠글게요` : '어떤 앱을\n잠글까요?'}</DText>
                    {!native ? (
                      <DMuted style={styles.text}>{blocker.description}</DMuted>
                    ) : picker.count > 0 ? (
                      <View style={styles.apps}>
                        <LockedAppList />
                        <DRow title="앱 바꾸기" onPress={pickApps} right={<Ionicons name="chevron-forward" size={18} color={dark.mute} />} />
                      </View>
                    ) : note ? (
                      <T style={styles.note}>{note}</T>
                    ) : (
                      <DMuted style={styles.text}>스크린타임 권한이 필요해요. 어떤 앱을 골랐는지는 {APP_NAME}도 볼 수 없어요.</DMuted>
                    )}
                  </ScrollView>
                  <View style={{ gap: 6 }}>
                    {!native ? (
                      <Button label="시작하기" onPress={finish} />
                    ) : picker.count > 0 ? (
                      <>
                        <DMuted style={styles.ask}>다음에 뜨는 알림도 허용해 주세요. 잠금 화면에서 {APP_NAME}으로 넘어올 때 필요해요.</DMuted>
                        <Button label="잠그고 시작하기" onPress={finish} disabled={picker.saving} />
                      </>
                    ) : (
                      <>
                        <Button label={picker.saving ? '저장하는 중…' : '잠글 앱 고르기'} onPress={pickApps} disabled={picker.saving} />
                        {/* Also after a refused permission, or the setup would end here. */}
                        {(picker.closedOnce || note !== '') && <Button variant="ghost" label="나중에 고르기" onPress={finish} />}
                      </>
                    )}
                  </View>
                </>
              )}
            </>
          )}
        </Pager>
      </View>
    </SafeAreaView>
  );
}

/** One row of a pick-one list. The check only shows on what was picked before (after "이전"). */
function Choice({ active, onPress, title, sub }: { active: boolean; onPress: () => void; title: string; sub: string }) {
  return (
    <Tap
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={styles.choice}
    >
      <View style={{ flex: 1, gap: 3 }}>
        <DText style={{ fontSize: 20, fontWeight: '700' }}>{title}</DText>
        <DMuted style={{ fontSize: 15, lineHeight: 21 }}>{sub}</DMuted>
      </View>
      {active && <Ionicons name="checkmark" size={22} color={colors.white} />}
    </Tap>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: dark.bg, overflow: 'hidden' },
  column: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14 },
  steps: { flexDirection: 'row', gap: 4 },
  piece: { flex: 1, height: 3, borderRadius: 1.5, backgroundColor: 'rgba(255,255,255,0.25)' },
  back: { alignSelf: 'flex-start', paddingVertical: 14 },
  title: { ...type.title, marginTop: 10 },
  // As wide as the cards in the feed.
  card: { flex: 1, marginHorizontal: -6 },
  choices: { marginTop: 24, borderTopWidth: StyleSheet.hairlineWidth, borderColor: dark.line },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 18, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: dark.line },
  foot: { fontSize: 14, marginTop: 16 },
  text: { fontSize: 16, lineHeight: 25, marginTop: 14 },
  // Rows and the app list are 4 wider than the text on each side, as in 설정. A scroll view cuts what
  // sticks out, so the scroll view itself is wider.
  wide: { marginHorizontal: -4 },
  wideBody: { paddingHorizontal: 4, paddingBottom: 12 },
  apps: { marginTop: 24, marginHorizontal: -4 },
  ask: { fontSize: 14, lineHeight: 21, marginTop: 10, marginBottom: 8 },
  note: { fontSize: 16, lineHeight: 25, marginTop: 14, color: colors.bad, fontWeight: '600' },
});
