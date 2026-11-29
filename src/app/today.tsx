import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Muted, Row, Screen, T } from '@/components/ui';
import { dayLog, streakDays } from '@/core/charge';
import { formatMinutes } from '@/core/format';
import { dueCount } from '@/core/review';
import { wordById } from '@/core/words';
import { useLockPicker } from '@/features/lock/LockPicker';
import { EmergencyUnlock } from '@/features/time/EmergencyUnlock';
import { blocker } from '@/lock/blocker';
import { useAppStore, useNow } from '@/store/app-store';
import { colors, radius } from '@/theme';

/** "오늘" sheet: today's numbers, words to review, the summary card, locked apps. */
export default function Today() {
  const now = useNow(30_000);
  const time = useAppStore((s) => s.time);
  const study = useAppStore((s) => s.study);
  const picker = useLockPicker();
  const log = dayLog(time, now);
  const due = Object.entries(study.review)
    .filter(([, r]) => r.step === 0 || r.due <= now)
    .map(([id]) => wordById(id))
    .filter((w) => !!w);
  const open = time.remainingSec >= 60;

  return (
    <Screen>
      <View style={styles.handle} />
      <T style={styles.title}>오늘</T>
      <Row style={{ gap: 22, marginTop: 14, alignItems: 'flex-end' }}>
        <Stat label="남은 시간" value={formatMinutes(time.remainingSec)} color={open ? colors.charge : colors.ink} />
        <Stat label="맞힌 단어" value={String(log.correct)} />
        <Stat label="연속" value={`${streakDays(time, now)}일`} />
      </Row>

      <T style={styles.section}>복습할 단어 {dueCount(study, now)}</T>
      {due.length === 0 ? (
        <Muted style={{ marginTop: 6, fontSize: 13 }}>지금은 없어요. 틀린 단어가 생기면 여기에 모여요.</Muted>
      ) : (
        <View style={styles.chips}>
          {due.slice(0, 12).map((w) => (
            <View key={w.id} style={styles.chip}>
              <T style={{ fontWeight: '700', fontSize: 14 }}>{w.word}</T>
            </View>
          ))}
        </View>
      )}

      <Link icon="image-outline" label="오늘 결산 카드 보기" onPress={() => router.push('/card')} />
      <Link
        icon={open ? 'lock-open-outline' : 'lock-closed-outline'}
        label={blocker.kind === 'ios-screentime' ? `잠근 앱 ${picker.count}개 · ${open ? '열림' : '잠김'}` : `잠근 앱 · ${open ? '열림' : '잠김'} (체험판)`}
        onPress={() => router.push('/settings')}
      />
      {!open && <EmergencyUnlock />}
    </Screen>
  );
}

function Stat({ label, value, color = colors.ink }: { label: string; value: string; color?: string }) {
  return (
    <View>
      <Muted style={{ fontSize: 12, fontWeight: '700' }}>{label}</Muted>
      <T style={{ fontSize: 32, fontWeight: '900', color, letterSpacing: -0.8 }}>{value}</T>
    </View>
  );
}

function Link({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.link}>
      <Ionicons name={icon} size={18} color={colors.ink} />
      <T style={{ flex: 1, fontWeight: '800' }}>{label}</T>
      <Ionicons name="chevron-forward" size={18} color={colors.mute} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: colors.line, alignSelf: 'center', marginBottom: 14 },
  title: { fontSize: 22, fontWeight: '900' },
  section: { marginTop: 22, fontWeight: '800', fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  chip: { backgroundColor: colors.ground, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  link: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.ground, borderRadius: radius.md, padding: 15 },
});
