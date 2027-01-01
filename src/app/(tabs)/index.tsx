import { Redirect } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Row, T } from '@/components/ui';
import { levelFor } from '@/core/decks';
import { dayLog, streakDays } from '@/core/charge';
import { BatchSummary } from '@/features/feed/BatchSummary';
import { CardFeed, type CardFeedHandle } from '@/features/feed/CardFeed';
import { TimePill } from '@/features/feed/TimePill';
import { useFeed } from '@/features/feed/useFeed';
import { LevelCard } from '@/features/feed/LevelCard';
import { MilestoneCard } from '@/features/feed/MilestoneCard';
import { WordCard } from '@/features/feed/WordCard';
import { onOpenWords } from '@/navigation';
import { useAppStore, useNow } from '@/store/app-store';
import { colors, MAX_WIDTH } from '@/theme';

/** Away this long, the answered card you left on is old news: come back to the open question. */
const AWAY_MS = 30_000;

export default function Index() {
  const onboarded = useAppStore((s) => s.onboarded);
  // A new word book or level starts a fresh feed.
  const deck = useAppStore((s) => s.deck);
  const level = useAppStore((s) => levelFor(s.deck, s.level));
  // So does saving a book of the user's own: its words changed.
  const changed = useAppStore((s) => s.booksChanged);
  if (!onboarded) return <Redirect href="/onboarding" />;
  return <Feed key={`${deck}-${level}-${changed}`} />;
}

/** The main screen: word cards like a vertical reel. Answer, then swipe up for the next one. */
function Feed() {
  const feed = useFeed();
  const level = useAppStore((s) => s.level);
  const now = useNow(60_000);
  const streak = useAppStore((s) => streakDays(s.time, now));
  const today = useAppStore((s) => dayLog(s.time, now).correct);
  const cards = useRef<CardFeedHandle>(null);

  // The open question is always the last card. Go there from the lock screen, from "단어 풀고 열기"
  // and with a tap on 단어 while already here…
  const last = feed.items.length - 1;
  useEffect(() => onOpenWords(() => cards.current?.goTo(last)), [last]);
  // …and after being away, usually in the apps that were just opened.
  const leftAt = useRef<number | null>(null);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') leftAt.current = Date.now();
      if (st !== 'active' || leftAt.current === null) return;
      if (Date.now() - leftAt.current >= AWAY_MS) cards.current?.goTo(last, false);
      leftAt.current = null;
    });
    return () => sub.remove();
  }, [last]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.column}>
        <Row style={styles.top}>
          <TimePill />
          {/* Dim until today counts too. */}
          {streak > 1 && (
            <View style={styles.streak}>
              <T style={[styles.streakText, today === 0 && { color: colors.nightMute }]}>연속 {streak}일</T>
            </View>
          )}
        </Row>
        <CardFeed ref={cards} items={feed.items} index={feed.index} onIndex={feed.setIndex} pageStyle={styles.page}>
          {(item, i, { next, still, shown }) =>
            item.kind === 'word' ? (
              <WordCard item={item} onChoose={(c) => still() && feed.choose(i, c)} onNext={next} shown={shown} />
            ) : item.kind === 'summary' ? (
              <BatchSummary item={item} onNext={next} />
            ) : item.kind === 'level' ? (
              <LevelCard hint={item.hint} from={level} still={still} onNext={next} />
            ) : (
              <MilestoneCard count={item.count} onNext={next} />
            )
          }
        </CardFeed>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.night },
  column: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  top: { justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  page: { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 14 },
  streak: { backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 999, paddingVertical: 7, paddingHorizontal: 12 },
  streakText: { color: colors.white, fontWeight: '700', fontSize: 14 },
});
