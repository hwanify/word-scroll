import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DarkCard, DarkScreen, DMuted, DText, dark } from '@/components/dark';
import { Button } from '@/components/ui';
import { MAX_TIME_MIN } from '@/constants';
import { deckById } from '@/core/decks';
import { formatMinutes } from '@/core/format';
import { progressOf } from '@/core/progress';
import { LEVEL_LABEL, wordsOf } from '@/core/words';
import { useLockPicker } from '@/features/lock/LockPicker';
import { WeekBars } from '@/features/progress/WeekBars';
import { EmergencyUnlock } from '@/features/time/EmergencyUnlock';
import { blocker } from '@/lock/blocker';
import { useAppStore, useNow } from '@/store/app-store';
import { colors } from '@/theme';

/** 오늘: the remaining time first, then the last 7 days, the word book, and two links, split by lines. */
export default function Today() {
  const now = useNow(30_000);
  const remaining = useAppStore((s) => s.time.remainingSec);
  const study = useAppStore((s) => s.study);
  const deck = useAppStore((s) => s.deck);
  const level = useAppStore((s) => s.level);
  const p = useMemo(() => progressOf(study, wordsOf(deck), level), [study, deck, level]);
  const picker = useLockPicker();
  const open = remaining >= 60;

  return (
    <DarkScreen title="오늘">
      <DarkCard style={[styles.time, open && { backgroundColor: '#0E3B2A', borderColor: '#0E3B2A' }]}>
        <DMuted style={[styles.label, open && { color: '#3BE08A' }]}>{open ? '남은 시간' : '잠겨 있어요'}</DMuted>
        <DText style={styles.big} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={1}>
          {formatMinutes(remaining)}
        </DText>
        {open ? (
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.min(1, remaining / (MAX_TIME_MIN * 60)) * 100}%` }]} />
          </View>
        ) : (
          <Button label="단어 풀고 열기" onPress={() => router.navigate('/')} style={{ marginTop: 14 }} />
        )}
      </DarkCard>

      <View style={styles.part}>
        <WeekBars now={now} />
      </View>

      <View style={[styles.part, styles.line]}>
        <View style={styles.row}>
          <DText style={styles.name}>
            {deckById(deck).name} {LEVEL_LABEL[level]}
          </DText>
          <DText style={styles.name}>
            {p.levelLearned.toLocaleString('ko-KR')}
            <DText style={styles.of}> / {p.levelTotal.toLocaleString('ko-KR')}개</DText>
          </DText>
        </View>
        <View style={[styles.track, { height: 4, marginTop: 12 }]}>
          <View style={[styles.fill, styles.fillWords, { width: `${p.levelTotal ? (p.levelLearned / p.levelTotal) * 100 : 0}%` }]} />
        </View>
      </View>

      <Link label="오늘의 결산" onPress={() => router.push('/card')} />
      <Link
        label={blocker.kind === 'ios-screentime' ? `잠근 앱 ${picker.count}개` : '잠근 앱'}
        onPress={() => router.navigate('/settings')}
      />
      {!open && <EmergencyUnlock dark />}
    </DarkScreen>
  );
}

function Link({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.link, styles.line, pressed && { opacity: 0.6 }]}>
      <DText style={styles.name}>{label}</DText>
      <Ionicons name="chevron-forward" size={18} color={dark.mute} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  time: { marginTop: 6, padding: 20, borderRadius: 24 },
  label: { fontSize: 14, fontWeight: '600' },
  big: { fontSize: 60, fontWeight: '900', letterSpacing: -2 },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden', marginTop: 10 },
  fill: { height: '100%', borderRadius: 3, backgroundColor: '#3BE08A' },
  fillWords: { backgroundColor: colors.accent },
  part: { paddingVertical: 22, paddingHorizontal: 4 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: dark.line },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  name: { fontSize: 16, fontWeight: '700' },
  of: { fontSize: 16, fontWeight: '500', color: dark.mute },
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 18, paddingHorizontal: 4 },
});
