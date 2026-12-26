import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DarkCard, DarkScreen, DMuted, DSection, DText, dark } from '@/components/dark';
import { MAX_TIME_MIN } from '@/constants';
import { dayLog, streakDays } from '@/core/charge';
import { deckById } from '@/core/decks';
import { formatMinutes } from '@/core/format';
import { nextMilestone, progressOf } from '@/core/progress';
import { LEVEL_LABEL, wordById, wordsOf } from '@/core/words';
import { useLockPicker } from '@/features/lock/LockPicker';
import { EmergencyUnlock } from '@/features/time/EmergencyUnlock';
import { blocker } from '@/lock/blocker';
import { useAppStore, useNow } from '@/store/app-store';
import { colors } from '@/theme';

/** 오늘: remaining time, today's numbers, words to review, the summary card, locked apps. */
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
  const due = Object.entries(study.review)
    .filter(([, r]) => r.step === 0 || r.due <= now)
    .map(([id]) => wordById(id))
    .filter((w) => !!w);
  const open = time.remainingSec >= 60;
  const ratio = Math.min(1, time.remainingSec / (MAX_TIME_MIN * 60));

  return (
    <DarkScreen title="오늘">
      <DarkCard style={{ marginTop: 6, backgroundColor: open ? '#0E3B2A' : dark.card }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name={open ? 'lock-open' : 'lock-closed'} size={14} color={open ? '#3BE08A' : dark.mute} />
          <DMuted style={{ fontWeight: '800', color: open ? '#3BE08A' : dark.mute }}>{open ? '열림' : '잠김'} · 남은 시간</DMuted>
        </View>
        <DText style={styles.big}>{formatMinutes(time.remainingSec)}</DText>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
        </View>
        <DMuted style={{ marginTop: 8 }}>최대 {MAX_TIME_MIN}분까지 모아 둘 수 있어요</DMuted>
      </DarkCard>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
        <Stat icon="checkmark-circle" label="맞힌 단어" value={`${log.correct}개`} />
        <Stat icon="flame" label="연속 기록" value={`${streakDays(time, now)}일`} />
      </View>

      <DSection title="단어장 진행">
        <DarkCard>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <DMuted style={{ fontWeight: '800' }}>
              {deckById(deck).name} · {LEVEL_LABEL[level]} 단어
            </DMuted>
            <DMuted style={{ fontWeight: '800' }}>{Math.floor(levelRatio * 100)}%</DMuted>
          </View>
          <DText style={styles.progress}>
            {p.levelLearned.toLocaleString('ko-KR')}
            <DText style={styles.progressOf}> / {p.levelTotal.toLocaleString('ko-KR')}개</DText>
          </DText>
          <View style={styles.track}>
            <View style={[styles.fill, styles.fillWords, { width: `${levelRatio * 100}%` }]} />
          </View>
          <DMuted style={{ marginTop: 10 }}>
            외운 단어 {p.learned.toLocaleString('ko-KR')}개 · 한 번 더 확인할 단어 {p.checking.toLocaleString('ko-KR')}개
          </DMuted>
          <DMuted style={{ marginTop: 2 }}>다음 목표 {nextMilestone(p.learned).toLocaleString('ko-KR')}개</DMuted>
        </DarkCard>
      </DSection>

      <DSection title={`지금 복습할 단어 ${due.length}`}>
        {due.length === 0 ? (
          <DMuted style={{ marginLeft: 4 }}>지금은 없어요. 틀린 단어가 생기면 여기에 모여요.</DMuted>
        ) : (
          <View style={styles.chips}>
            {due.slice(0, 12).map((w) => (
              <View key={w.id} style={styles.chip}>
                <DText style={{ fontWeight: '800', fontSize: 14 }}>{w.word}</DText>
              </View>
            ))}
          </View>
        )}
      </DSection>

      <DSection title="바로가기">
        <Link icon="image-outline" label="오늘 결산 카드 보기" onPress={() => router.push('/card')} />
        <Link
          icon={open ? 'lock-open-outline' : 'lock-closed-outline'}
          label={blocker.kind === 'ios-screentime' ? `잠근 앱 ${picker.count}개 관리` : '잠근 앱 관리'}
          onPress={() => router.navigate('/settings')}
        />
      </DSection>
      {!open && <EmergencyUnlock dark />}
    </DarkScreen>
  );
}

function Stat({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <DarkCard style={{ flex: 1, paddingVertical: 14 }}>
      <Ionicons name={icon} size={18} color={colors.accent} />
      <DMuted style={{ marginTop: 6, fontWeight: '700' }}>{label}</DMuted>
      <DText style={{ fontSize: 24, fontWeight: '900', marginTop: 2 }}>{value}</DText>
    </DarkCard>
  );
}

function Link({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.link, pressed && { opacity: 0.8 }]}>
      <Ionicons name={icon} size={19} color={colors.white} />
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { backgroundColor: dark.cardHi, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: dark.card, borderRadius: 18, borderWidth: 1, borderColor: dark.line, padding: 16 },
});
