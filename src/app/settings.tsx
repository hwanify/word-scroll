import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Divider, H2, Mono, Muted, Row, Screen, Segmented, T } from '@/components/ui';
import { MAX_TIME_MIN, QUESTION_CHOICES } from '@/constants';
import { LEVEL_LABEL, LEVELS, type Level } from '@/core/words';
import { LockedAppList } from '@/features/lock/LockedAppList';
import { useLockPicker } from '@/features/lock/LockPicker';
import { planDailySummaries } from '@/features/summary/schedule';
import { EmergencyUnlock } from '@/features/time/EmergencyUnlock';
import { blocker } from '@/lock/blocker';
import { syncLock } from '@/lock/sync';
import { closeScreen } from '@/navigation';
import { ask } from '@/platform/ask';
import { notificationsAllowed, requestNotifications } from '@/platform/notifications';
import { useAppStore } from '@/store/app-store';
import { colors } from '@/theme';

export default function Settings() {
  const level = useAppStore((s) => s.level);
  const questions = useAppStore((s) => s.questionsPerSession);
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
    <Screen>
      {picker.element}
      <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <H2>설정</H2>
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={closeScreen} hitSlop={12}>
          <Ionicons name="close" size={24} color={colors.mute} />
        </Pressable>
      </Row>

      <Section title="잠글 앱">
        <Muted style={{ fontSize: 13 }}>{blocker.description}</Muted>
        {native && (
          <>
            <LockedAppList />
            <Button
              label={picker.saving ? '저장하는 중…' : picker.count > 0 ? '앱 바꾸기' : '잠글 앱 고르기'}
              variant="quiet"
              disabled={picker.saving}
              onPress={pick}
            />
          </>
        )}
        {note ? <Muted style={{ color: colors.wrong, fontSize: 13 }}>{note}</Muted> : null}
      </Section>

      <Section title="단어 레벨">
        <Segmented<Level> stretch options={LEVELS.map((id) => ({ id, label: LEVEL_LABEL[id] }))} value={level} onChange={(v) => update({ level: v })} />
        <Muted style={{ fontSize: 12 }}>새 단어를 이 레벨에서 먼저 내요. 다 풀면 가까운 레벨로 넘어가요.</Muted>
      </Section>

      <Section title="세션당 문제 수">
        <Segmented
          stretch
          options={QUESTION_CHOICES.map((n) => ({ id: String(n), label: `${n}문제` }))}
          value={String(questions)}
          onChange={(v) => update({ questionsPerSession: Number(v) })}
        />
        <Muted style={{ fontSize: 12 }}>정답 1개에 1분, 한 번에 최대 {MAX_TIME_MIN}분까지 모아 둘 수 있어요.</Muted>
      </Section>

      <Section title="긴급 해제">
        <Muted style={{ fontSize: 13 }}>정말 급할 때만: 30초 기다리면 5분 열려요. 하루 1번.</Muted>
        <EmergencyUnlock showUsed />
      </Section>

      {native && (
        <Section title="알림">
          {notify ? (
            <Muted style={{ fontSize: 13 }}>밤 10시에 오늘의 결산을 알려 드려요. 잠금 화면 버튼도 알림으로 이 앱을 열어요.</Muted>
          ) : (
            <>
              <Muted style={{ fontSize: 13 }}>알림을 켜면 밤 10시 결산과, 잠금 화면에서 바로 퀴즈로 오는 버튼을 쓸 수 있어요.</Muted>
              <Button label="알림 켜기" variant="quiet" onPress={allowNotify} />
            </>
          )}
        </Section>
      )}

      <Section title="데이터">
        <Muted style={{ fontSize: 13 }}>모든 기록은 이 폰에만 있어요. 지우면 퀴즈 기록, 복습 단어, 남은 시간, 연속 기록이 사라지고 처음 화면으로 돌아가요.</Muted>
        <Button
          label="모든 기록 지우기"
          variant="quiet"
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
      </Section>

      {native && (
        <View style={{ marginTop: 28 }}>
          <Divider />
          <Mono style={{ fontSize: 10, color: colors.mute, marginTop: 10, fontWeight: '500' }}>{blocker.diagnose()}</Mono>
        </View>
      )}
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <T style={styles.title}>{title}</T>
      <Card style={{ gap: 12 }}>{children}</Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 22, gap: 8 },
  title: { fontWeight: '800', fontSize: 15 },
});
