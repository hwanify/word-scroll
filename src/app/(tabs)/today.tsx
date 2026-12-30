import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DarkCard, DarkScreen, DMuted, DText, dark } from '@/components/dark';
import { MAX_TIME_MIN } from '@/constants';
import { dayLog, streakDays } from '@/core/charge';
import { deckById } from '@/core/decks';
import { formatMinutes } from '@/core/format';
import { progressOf } from '@/core/progress';
import { LEVEL_LABEL, wordsOf } from '@/core/words';
import { useLockPicker } from '@/features/lock/LockPicker';
import { EmergencyUnlock } from '@/features/time/EmergencyUnlock';
import { blocker } from '@/lock/blocker';
import { useAppStore, useNow } from '@/store/app-store';
import { colors } from '@/theme';

/** 오늘: remaining time, today's numbers, the word book, the summary card, locked apps. */
export default function Today() {
  const now = useNow(30_000);
  const time = useAppStore((s) => s.time);
  const study = useAppStore((s) => s.study);
  const deck = useAppStore((s) => s.deck);
  const level = useAppStore((s) => s.level);
  const p = useMemo(() => progressOf(study, wordsOf(deck), level), [study, deck, level]);
  const levelRatio = p.levelTotal ? p.levelLearned / p.levelTotal : 0;
  const picker = useLockPicker();
  const log = dayLog(time, now);
  const open = time.remainingSec >= 60;
  const ratio = Math.min(1, time.remainingSec / (MAX_TIME_MIN * 60));

  return (
    <DarkScreen title="오늘">
      <DarkCard style={{ marginTop: 6, backgroundColor: open ? '#0E3B2A' : dark.card }}>
        <DMuted style={{ fontWeight: '800', color: open ? '#3BE08A' : dark.mute }}>{open ? '열림' : '잠김'} · 남은 시간</DMuted>
        <DText style={styles.big}>{formatMinutes(time.remainingSec)}</DText>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
        </View>
      </DarkCard>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
        <Stat label="맞힌 단어" value={`${log.correct}개`} />
        <Stat label="연속 기록" value={`${streakDays(time, now)}일`} />
      </View>

      <DarkCard style={{ marginTop: 10 }}>
        <DMuted style={{ fontWeight: '800' }}>
          외운 단어 · {deckById(deck).name} {LEVEL_LABEL[level]}
        </DMuted>
        <DText style={styles.progress}>
          {p.levelLearned.toLocaleString('ko-KR')}
          <DText style={styles.progressOf}> / {p.levelTotal.toLocaleString('ko-KR')}개</DText>
        </DText>
        <View style={styles.track}>
          <View style={[styles.fill, styles.fillWords, { width: `${levelRatio * 100}%` }]} />
        </View>
      </DarkCard>

      <View style={styles.links}>
        <Link label="오늘의 결산" onPress={() => router.push('/card')} />
        <Link
          label={blocker.kind === 'ios-screentime' ? `잠근 앱 ${picker.count}개` : '잠근 앱'}
          onPress={() => router.navigate('/settings')}
        />
      </View>
      {!open && <EmergencyUnlock dark />}
    </DarkScreen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <DarkCard style={{ flex: 1, paddingVertical: 14 }}>
      <DMuted style={{ fontWeight: '700' }}>{label}</DMuted>
      <DText style={{ fontSize: 24, fontWeight: '900', marginTop: 2 }}>{value}</DText>
    </DarkCard>
  );
}

function Link({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.link, pressed && { opacity: 0.8 }]}>
      <DText style={{ flex: 1, fontWeight: '800' }}>{label}</DText>
      <Ionicons name="chevron-forward" size={18} color={dark.mute} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  big: { fontSize: 44, fontWeight: '900', letterSpacing: -1, marginTop: 4 },
  track: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden', marginTop: 10 },
  fill: { height: 8, borderRadius: 4, backgroundColor: '#3BE08A' },
  fillWords: { backgroundColor: colors.accent },
  progress: { fontSize: 32, fontWeight: '900', letterSpacing: -0.5, marginTop: 6 },
  progressOf: { fontSize: 16, fontWeight: '700', color: dark.mute },
  links: { marginTop: 22, borderTopWidth: StyleSheet.hairlineWidth, borderColor: dark.line },
  link: { flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: dark.line, paddingVertical: 17, paddingHorizontal: 4 },
});
