import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { HowItWorks } from '@/components/HowItWorks';
import { Button, H1, Muted, Row, Screen, T } from '@/components/ui';
import { APP_NAME } from '@/constants';
import { DECKS, deckById, type DeckId } from '@/core/decks';
import { LEVEL_LABEL, wordsOf, type Level } from '@/core/words';
import { useLockPicker } from '@/features/lock/LockPicker';
import { planDailySummaries } from '@/features/summary/schedule';
import { blocker } from '@/lock/blocker';
import { syncLock } from '@/lock/sync';
import { requestNotifications } from '@/platform/notifications';
import { useAppStore } from '@/store/app-store';
import { colors } from '@/theme';

const STEPS = 4;

/** 1. what it is  2. word book  3. starting level  4. apps to lock + Screen Time permission */
export default function Onboarding() {
  const complete = useAppStore((s) => s.completeOnboarding);
  const [step, setStep] = useState(0);
  const [deck, setDeck] = useState<DeckId>('toeic');
  const [level, setLevel] = useState<Level>('core');
  const [note, setNote] = useState('');
  const native = blocker.kind === 'ios-screentime';
  const picker = useLockPicker();

  const pickApps = async () => {
    setNote('');
    if (!(await picker.open())) setNote('스크린타임 권한이 없으면 앱을 잠글 수 없어요. 한 번만 허용해 주세요.');
  };

  const finish = async () => {
    complete({ deck, level });
    // Lock right away: the picked apps start with 0 minutes.
    void syncLock();
    if (native) await requestNotifications();
    void planDailySummaries();
    router.replace('/');
  };

  const footer =
    step === 0 ? (
      <Button label="다음" onPress={() => setStep(1)} />
    ) : step === 1 ? (
      <Button label="다음" onPress={() => setStep(2)} />
    ) : step === 2 ? (
      <Button label="다음" onPress={() => setStep(3)} />
    ) : !native ? (
      <Button label="시작하기" onPress={finish} />
    ) : picker.count > 0 ? (
      <Button label={`${picker.count}개 잠그고 시작하기`} onPress={finish} disabled={picker.saving} />
    ) : (
      <View style={{ gap: 6 }}>
        <Button label={picker.saving ? '저장하는 중…' : '허용하고 잠글 앱 고르기'} onPress={pickApps} disabled={picker.saving} />
        {picker.closedOnce && <Button variant="ghost" label="일단 넘어가기 (설정에서 다시 고를 수 있어요)" onPress={finish} />}
      </View>
    );

  return (
    <Screen footer={footer}>
      {picker.element}
      <Row style={{ gap: 6, marginTop: 4 }}>
        {Array.from({ length: STEPS }, (_, i) => (
          <View key={i} style={[styles.progress, { backgroundColor: i <= step ? colors.accent : colors.line }]} />
        ))}
      </Row>
      {step > 0 && (
        <Pressable accessibilityRole="button" onPress={() => setStep(step - 1)} style={{ marginTop: 16 }}>
          <T style={{ color: colors.mute, fontWeight: '600' }}>이전</T>
        </Pressable>
      )}

      {step === 0 && (
        <View style={{ marginTop: 40 }}>
          <T style={styles.brand}>{APP_NAME}</T>
          <H1 style={{ marginTop: 10 }}>단어 1개 맞히면{'\n'}릴스 1분이 열려요</H1>
          <Muted style={{ marginTop: 10 }}>시간을 다 쓰면 다시 잠겨요.</Muted>
          <HowItWorks />
        </View>
      )}

      {step === 1 && (
        <View style={{ marginTop: 20 }}>
          <H1>어떤 단어를{'\n'}외울까요?</H1>
          <Muted style={{ marginTop: 8 }}>나중에 바꿀 수 있어요.</Muted>
          <View style={styles.choices}>
            {DECKS.filter((d) => wordsOf(d.id).length > 0).map((d) => (
              <Choice key={d.id} active={deck === d.id} onPress={() => setDeck(d.id)} title={d.name} sub={`${d.desc} · ${wordsOf(d.id).length.toLocaleString('ko-KR')}개`} />
            ))}
          </View>
        </View>
      )}

      {step === 2 && (
        <View style={{ marginTop: 20 }}>
          <H1>{deckById(deck).levelQuestion}</H1>
          <Muted style={{ marginTop: 8 }}>나중에 바꿀 수 있어요.</Muted>
          <View style={styles.choices}>
            {deckById(deck).levels.map((o) => (
              <Choice
                key={o.level}
                active={level === o.level}
                onPress={() => setLevel(o.level)}
                title={o.title}
                sub={`${o.note} · ${LEVEL_LABEL[o.level]} 단어`}
              />
            ))}
          </View>
        </View>
      )}

      {step === 3 && (
        <View style={{ marginTop: 20 }}>
          <H1>무엇을 잠글까요?</H1>
          {native ? (
            <>
              <Muted style={{ marginTop: 8 }}>
                아이폰 스크린타임 권한을 허용한 뒤 잠글 앱을 골라 주세요. 어떤 앱을 골랐는지는 애플만 알고 {APP_NAME}은(는) 몰라요.
              </Muted>
              {picker.count > 0 && (
                <Pressable accessibilityRole="button" onPress={pickApps} style={{ marginTop: 16 }}>
                  <T style={{ fontWeight: '700' }}>
                    {picker.count}개 골랐어요 <T style={{ color: colors.mute, fontWeight: '600' }}>· 다시 고르기</T>
                  </T>
                </Pressable>
              )}
              <Muted style={{ marginTop: 16, fontSize: 13 }}>시작하면 알림 허용도 물어봐요. 잠금 화면 버튼과 밤 10시 결산에 써요.</Muted>
            </>
          ) : (
            <Muted style={{ marginTop: 8 }}>{blocker.description}</Muted>
          )}
          {note ? <T style={styles.note}>{note}</T> : null}
        </View>
      )}
    </Screen>
  );
}

/** One row of a pick-one list: plain line, title + note, radio on the right. */
function Choice({ active, onPress, title, sub }: { active: boolean; onPress: () => void; title: string; sub: string }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: active }} onPress={onPress} style={styles.choice}>
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ fontSize: 17, fontWeight: '800', color: active ? colors.accent : colors.ink }}>{title}</T>
        <Muted style={{ fontSize: 13 }}>{sub}</Muted>
      </View>
      {active ? <Ionicons name="checkmark-circle" size={24} color={colors.accent} /> : <View style={styles.radio} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  progress: { flex: 1, height: 4, borderRadius: 2 },
  brand: { color: colors.accent, fontWeight: '800', fontSize: 15 },
  choices: { marginTop: 24, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 15,
    paddingHorizontal: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.line, margin: 1 },
  note: { marginTop: 14, color: colors.wrong, fontWeight: '600' },
});
