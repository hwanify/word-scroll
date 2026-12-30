import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AppState, Linking, StyleSheet, View, type ScrollView } from 'react-native';

import { DarkScreen, DMuted, DRow, DSection, dark } from '@/components/dark';
import { Mono, Segmented } from '@/components/ui';
import { DECKS, levelAbout } from '@/core/decks';
import { LEVEL_LABEL, LEVELS, wordsOf, type Level } from '@/core/words';
import { LockedAppList } from '@/features/lock/LockedAppList';
import { useLockPicker } from '@/features/lock/LockPicker';
import { planDailySummaries } from '@/features/summary/schedule';
import { EmergencyUnlock } from '@/features/time/EmergencyUnlock';
import { blocker } from '@/lock/blocker';
import { syncLock } from '@/lock/sync';
import { ask } from '@/platform/ask';
import { notificationsAllowed, notificationsBlocked, requestNotifications } from '@/platform/notifications';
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
  /** Technical details of the lock, only shown when asked for. */
  const [diagnose, setDiagnose] = useState(false);

  // "잠근 앱" on 오늘 opens this screen at the top, where the apps are.
  const { apps } = useLocalSearchParams<{ apps?: string }>();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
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
    if (!(await picker.open())) setNote('스크린타임 권한이 없으면 앱을 잠글 수 없어요. 설정 앱 > 스크린타임에서 허용해 주세요.');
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

  return (
    <DarkScreen title="설정" scroll={scroll}>
      {picker.element}

      <DSection title="잠글 앱" style={{ marginTop: 14 }}>
        {!native ? (
          <DMuted style={styles.text}>{blocker.description}</DMuted>
        ) : (
          <View>
            {picker.count > 0 && (
              // iOS draws the app names in black (set in modules/locked-apps), so they sit on a lighter inset.
              <View style={styles.apps}>
                <LockedAppList />
              </View>
            )}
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
              sub={d.desc}
              selected={d.id === deck}
              onPress={() => update({ deck: d.id })}
              right={d.id === deck ? <Ionicons name="checkmark" size={22} color={dark.text} /> : null}
            />
          ))}
        </View>
      </DSection>

      <DSection title="레벨">
        <Segmented<Level> options={LEVELS.map((id) => ({ id, label: LEVEL_LABEL[id] }))} value={level} onChange={(v) => update({ level: v })} />
        <DMuted style={styles.text}>{levelAbout(deck, level)}</DMuted>
      </DSection>

      <DSection title="그 밖에">
        <View>
          <EmergencyUnlock row />
          {native && (
            <DRow
              title="알림"
              sub={notify === false ? '켜야 잠금 화면에서 단어로 바로 올 수 있어요' : '밤 10시 결산, 잠금 화면에서 단어로 오기'}
              onPress={notify === false ? allowNotify : undefined}
              right={notify === null ? null : <DMuted style={{ fontSize: 15, fontWeight: '600', color: notify ? dark.mute : dark.text }}>{notify ? '켜짐' : '켜기'}</DMuted>}
            />
          )}
          <DRow title="모든 기록 지우기" sub="기록은 이 폰에만 있어요" color={colors.bad} onPress={erase} />
          {native && <DRow title="잠금 진단" onPress={() => setDiagnose((x) => !x)} right={chevron} />}
          {native && diagnose && <Mono style={styles.diagnose}>{blocker.diagnose()}</Mono>}
        </View>
      </DSection>
    </DarkScreen>
  );
}

const chevron = <Ionicons name="chevron-forward" size={18} color={dark.mute} />;

const styles = StyleSheet.create({
  text: { fontSize: 14, lineHeight: 21, marginHorizontal: 4 },
  apps: { backgroundColor: '#C3C8D2', borderRadius: radius.md, paddingHorizontal: 14, marginBottom: 8 },
  diagnose: { fontSize: 10, color: dark.mute, marginHorizontal: 4, fontWeight: '500' },
});
