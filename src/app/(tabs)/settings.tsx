import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DarkCard, DarkScreen, DMuted, DSection, DText, dark } from '@/components/dark';
import { Button, Mono, Segmented } from '@/components/ui';
import { MAX_TIME_MIN } from '@/constants';
import { DECKS } from '@/core/decks';
import { LEVEL_LABEL, LEVELS, wordsOf, type Level } from '@/core/words';
import { LockedAppList } from '@/features/lock/LockedAppList';
import { useLockPicker } from '@/features/lock/LockPicker';
import { planDailySummaries } from '@/features/summary/schedule';
import { EmergencyUnlock } from '@/features/time/EmergencyUnlock';
import { blocker } from '@/lock/blocker';
import { syncLock } from '@/lock/sync';
import { ask } from '@/platform/ask';
import { notificationsAllowed, requestNotifications } from '@/platform/notifications';
import { useAppStore } from '@/store/app-store';
import { colors, radius } from '@/theme';

export default function Settings() {
  const level = useAppStore((s) => s.level);
  const deck = useAppStore((s) => s.deck);
  const update = useAppStore((s) => s.updateSettings);
  const resetAll = useAppStore((s) => s.resetAll);
  const picker = useLockPicker();
  const native = blocker.kind === 'ios-screentime';
  const [note, setNote] = useState('');
  const [notify, setNotify] = useState<boolean | null>(null);

  useEffect(() => {
    void notificationsAllowed().then(setNotify);
  }, []);

  const pick = async () => {
    setNote('');
    if (!(await picker.open())) setNote('스크린타임 권한이 없으면 앱을 잠글 수 없어요. 설정 앱 > 스크린타임에서 허용해 주세요.');
  };

  const allowNotify = async () => {
    const ok = await requestNotifications();
    setNotify(ok);
    if (ok) void planDailySummaries();
  };

  return (
    <DarkScreen title="설정">
      {picker.element}

      <DSection title="잠글 앱" style={{ marginTop: 6 }}>
        <DarkCard style={{ gap: 12 }}>
          <DMuted>{blocker.description}</DMuted>
          {native && (
            <>
              {picker.count > 0 && (
                // App names and icons are drawn by iOS in dark text, so they sit on a light inset.
                <View style={{ backgroundColor: colors.paper, borderRadius: radius.md, paddingHorizontal: 12 }}>
                  <LockedAppList />
                </View>
              )}
              <Button
                label={picker.saving ? '저장하는 중…' : picker.count > 0 ? '앱 바꾸기' : '잠글 앱 고르기'}
                variant="dark"
                disabled={picker.saving}
                onPress={pick}
              />
            </>
          )}
          {note ? <DMuted style={{ color: colors.wrong }}>{note}</DMuted> : null}
        </DarkCard>
      </DSection>

      <DSection title="단어장">
        <DarkCard style={{ paddingVertical: 4 }}>
          {DECKS.filter((d) => wordsOf(d.id).length > 0).map((d, i) => {
            const active = d.id === deck;
            return (
              <Pressable
                key={d.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => update({ deck: d.id })}
                style={[styles.deckRow, i > 0 && styles.deckLine]}
              >
                <View style={{ flex: 1 }}>
                  <DText style={{ fontWeight: '800', color: active ? dark.text : dark.mute }}>{d.name}</DText>
                  <DMuted style={{ fontSize: 12 }}>
                    {d.desc} · {wordsOf(d.id).length}개
                  </DMuted>
                </View>
                {active ? <Ionicons name="checkmark-circle" size={22} color={colors.accent} /> : <View style={styles.radio} />}
              </Pressable>
            );
          })}
        </DarkCard>
        <DMuted style={{ marginHorizontal: 4 }}>바꾸면 새 단어장에서 다음 단어가 나와요. 복습할 단어와 기록은 그대로예요.</DMuted>
      </DSection>

      <DSection title="단어 레벨">
        <DarkCard style={{ gap: 10 }}>
          <Segmented<Level> dark stretch options={LEVELS.map((id) => ({ id, label: LEVEL_LABEL[id] }))} value={level} onChange={(v) => update({ level: v })} />
          <DMuted>새 단어를 이 레벨에서 먼저 내요. 다 풀면 가까운 레벨로 넘어가요. 정답 1개에 1분, 최대 {MAX_TIME_MIN}분까지 모여요.</DMuted>
        </DarkCard>
      </DSection>

      <DSection title="긴급 해제">
        <DarkCard style={{ gap: 4 }}>
          <DMuted>정말 급할 때만: 30초 기다리면 5분 열려요. 하루 1번.</DMuted>
          <EmergencyUnlock showUsed dark />
        </DarkCard>
      </DSection>

      {native && (
        <DSection title="알림">
          <DarkCard style={{ gap: 12 }}>
            {notify ? (
              <DMuted>밤 10시에 오늘의 결산을 알려 드려요. 잠금 화면 버튼도 알림으로 이 앱을 열어요.</DMuted>
            ) : (
              <>
                <DMuted>알림을 켜면 밤 10시 결산과, 잠금 화면에서 바로 단어로 오는 버튼을 쓸 수 있어요.</DMuted>
                <Button label="알림 켜기" variant="dark" onPress={allowNotify} />
              </>
            )}
          </DarkCard>
        </DSection>
      )}

      <DSection title="데이터">
        <DarkCard style={{ gap: 12 }}>
          <DMuted>모든 기록은 이 폰에만 있어요. 지우면 단어 기록, 복습 단어, 남은 시간, 연속 기록이 사라지고 처음 화면으로 돌아가요.</DMuted>
          <Button
            label="모든 기록 지우기"
            variant="dark"
            onPress={() =>
              ask('모든 기록을 지울까요?', '되돌릴 수 없어요.', [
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
              ])
            }
          />
        </DarkCard>
      </DSection>

      {native && (
        <Mono style={{ fontSize: 10, color: dark.mute, marginTop: 24, marginHorizontal: 4, fontWeight: '500' }}>{blocker.diagnose()}</Mono>
      )}
    </DarkScreen>
  );
}

const styles = StyleSheet.create({
  deckRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  deckLine: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: dark.line },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: dark.cardHi, margin: 1 },
});
