import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, H1, Muted, Row, Screen, T } from '@/components/ui';
import { APP_NAME, MAX_TIME_MIN } from '@/constants';
import { DECKS, deckById, type DeckId } from '@/core/decks';
import { LEVEL_LABEL, wordsOf, type Level } from '@/core/words';
import { useLockPicker } from '@/features/lock/LockPicker';
import { planDailySummaries } from '@/features/summary/schedule';
import { blocker } from '@/lock/blocker';
import { syncLock } from '@/lock/sync';
import { requestNotifications } from '@/platform/notifications';
import { useAppStore } from '@/store/app-store';
import { colors, radius } from '@/theme';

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
          <Muted style={{ marginTop: 10 }}>인스타·유튜브처럼 손이 먼저 가는 앱을 잠가 두고, 영어 단어를 맞힌 만큼만 열어요.</Muted>
          <View style={styles.steps}>
            <StepLine n="1" text="잠긴 앱을 열면 잠금 화면이 떠요" />
            <StepLine n="2" text="단어 카드를 넘기며 4지선다로 풀어요" />
            <StepLine n="3" text="맞힌 개수만큼 분 단위로 충전돼요" />
            <StepLine n="4" text={`충전한 시간을 다 쓰면 다시 잠겨요 (최대 ${MAX_TIME_MIN}분)`} />
          </View>
          <Muted style={{ fontSize: 13, marginTop: 18 }}>틀린 단어는 다음 퀴즈에 다시 나와요. 모든 기록은 이 폰에만 저장돼요.</Muted>
        </View>
      )}

      {step === 1 && (
        <View style={{ marginTop: 20 }}>
          <H1>어떤 단어를{'\n'}외울까요?</H1>
          <Muted style={{ marginTop: 8 }}>설정에서 언제든 바꿀 수 있어요. 바꿔도 기록은 그대로예요.</Muted>
          <View style={{ marginTop: 24, gap: 10 }}>
            {DECKS.filter((d) => wordsOf(d.id).length > 0).map((d) => {
              const active = deck === d.id;
              return (
                <Pressable
                  key={d.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => setDeck(d.id)}
                  style={[styles.option, styles.deckRow, active && styles.optionOn]}
                >
                  <View style={[styles.deckIcon, active && { backgroundColor: colors.accent }]}>
                    <Ionicons name={d.icon as keyof typeof Ionicons.glyphMap} size={20} color={active ? colors.white : colors.ink} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T style={{ fontSize: 17, fontWeight: '800' }}>{d.name}</T>
                    <Muted style={{ fontSize: 13 }}>
                      {d.desc} · {wordsOf(d.id).length}개
                    </Muted>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {step === 2 && (
        <View style={{ marginTop: 20 }}>
          <H1>{deckById(deck).levelQuestion}</H1>
          <Muted style={{ marginTop: 8 }}>여기에 맞춰 단어 레벨을 골라 드려요. 설정에서 언제든 바꿀 수 있어요.</Muted>
          <View style={{ marginTop: 24, gap: 10 }}>
            {deckById(deck).levels.map((o) => {
              const active = level === o.level;
              return (
                <Pressable
                  key={o.level}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => setLevel(o.level)}
                  style={[styles.option, active && styles.optionOn]}
                >
                  <T style={{ fontSize: 17, fontWeight: '800' }}>{o.title}</T>
                  <Muted style={{ fontSize: 13 }}>
                    {o.note} · {LEVEL_LABEL[o.level]} 단어
                  </Muted>
                </Pressable>
              );
            })}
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
              <View style={styles.permCard}>
                <T style={{ fontWeight: '700' }}>허용하면 이렇게 돼요</T>
                <Muted>· 고른 앱을 열면 잠금 화면이 떠요{'\n'}· 단어를 맞힌 만큼 열려요{'\n'}· 시간을 다 쓰면 다시 잠겨요</Muted>
              </View>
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

function StepLine({ n, text }: { n: string; text: string }) {
  return (
    <Row style={{ gap: 12 }}>
      <View style={styles.num}>
        <T style={{ color: colors.white, fontWeight: '800', fontSize: 13 }}>{n}</T>
      </View>
      <T style={{ flex: 1, fontWeight: '600' }}>{text}</T>
    </Row>
  );
}

const styles = StyleSheet.create({
  progress: { flex: 1, height: 4, borderRadius: 2 },
  brand: { color: colors.accent, fontWeight: '800', fontSize: 15 },
  steps: { marginTop: 28, gap: 14 },
  num: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  option: { borderRadius: radius.md, padding: 16, backgroundColor: colors.ground, borderWidth: 2, borderColor: 'transparent', gap: 2 },
  deckRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  deckIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  optionOn: { borderColor: colors.accent, backgroundColor: colors.white },
  permCard: { marginTop: 20, borderRadius: radius.md, padding: 16, backgroundColor: colors.ground, gap: 6 },
  note: { marginTop: 14, color: colors.wrong, fontWeight: '600' },
});
