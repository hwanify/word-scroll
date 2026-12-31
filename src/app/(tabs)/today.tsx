import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useScrollToTop } from 'expo-router';
import { useMemo, useRef, type ComponentRef } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';

import { DarkCard, DarkScreen, DMuted, DRow, DText, dark } from '@/components/dark';
import { Button } from '@/components/ui';
import { dayLog, recentDays } from '@/core/charge';
import { formatMinutes } from '@/core/format';
import { learnedIn } from '@/core/progress';
import { wordById } from '@/core/words';
import { useLockPicker } from '@/features/lock/LockPicker';
import { BookBar } from '@/features/progress/BookBar';
import { WeekBars } from '@/features/progress/WeekBars';
import { EmergencyUnlock } from '@/features/time/EmergencyUnlock';
import { blocker } from '@/lock/blocker';
import { openWords } from '@/navigation';
import { useAppStore, useMaxSec, useNow } from '@/store/app-store';
import { colors } from '@/theme';

/** 오늘: the remaining time first, then the last 7 days, the word book, and a few links, split by lines. */
export default function Today() {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scroll);
  const now = useNow(30_000);
  const remaining = useAppStore((s) => s.time.remainingSec);
  const left = formatMinutes(remaining);
  const maxSec = useMaxSec();
  const picker = useLockPicker();
  const native = blocker.kind === 'ios-screentime';
  // "나중에 고르기" in the first setup: nothing is locked yet, whatever the time says.
  const noApps = native && picker.count === 0;
  const toApps = () => router.navigate({ pathname: '/settings', params: { apps: String(Date.now()) } });
  const open = remaining >= 60;
  // Nothing to count yet: leave those parts out instead of showing zeros.
  const time = useAppStore((s) => s.time);
  const today = dayLog(time, now).correct;
  // On the first day the words of the book are the words of today.
  const week = recentDays(time, now).some((d, i, all) => i < all.length - 1 && d.correct > 0);

  const deck = useAppStore((s) => s.deck);
  const study = useAppStore((s) => s.study);
  const learned = useMemo(() => learnedIn(study, (id) => wordById(id)?.deck, deck), [study, deck]);

  return (
    <DarkScreen title="오늘" scroll={scroll}>
      <DarkCard style={[styles.time, open && { backgroundColor: '#0E3B2A', borderColor: '#0E3B2A' }]}>
        <DMuted style={[styles.label, open && { color: colors.good }]}>{open ? '남은 시간' : noApps ? '잠근 앱이 없어요' : '잠겨 있어요'}</DMuted>
        <DText style={[styles.big, left.length > 6 && styles.long]} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={1}>
          {left}
        </DText>
        {open ? (
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.min(1, remaining / maxSec) * 100}%` }]} />
          </View>
        ) : (
          <Button label={noApps ? '잠글 앱 고르기' : '단어 풀고 열기'} onPress={noApps ? toApps : openWords} style={{ marginTop: 14 }} />
        )}
      </DarkCard>

      {week && (
        <View style={styles.part}>
          <WeekBars now={now} />
        </View>
      )}

      <View style={[styles.part, week && styles.line]}>
        <BookBar />
      </View>

      {learned > 0 && <DRow title={`외운 단어 ${learned.toLocaleString('ko-KR')}개`} onPress={() => router.push('/words')} right={chevron} />}
      {today > 0 && <DRow title="오늘의 결산" onPress={() => router.push('/card')} right={chevron} />}
      {(open || !noApps) && <DRow title={noApps ? '잠글 앱 고르기' : native ? `잠근 앱 ${picker.count}개` : '잠근 앱'} onPress={toApps} right={chevron} />}
      {!open && !noApps && <EmergencyUnlock />}
    </DarkScreen>
  );
}

const chevron = <Ionicons name="chevron-forward" size={18} color={dark.mute} />;

const styles = StyleSheet.create({
  time: { marginTop: 6, padding: 20, borderRadius: 24 },
  label: { fontSize: 14, fontWeight: '600' },
  big: { fontSize: 60, fontWeight: '900', letterSpacing: -2 },
  // "23시간 55분"
  long: { fontSize: 46, letterSpacing: -1.5 },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden', marginTop: 10 },
  fill: { height: '100%', borderRadius: 3, backgroundColor: colors.good },
  part: { paddingVertical: 22, paddingHorizontal: 4 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: dark.line },
});
