import { Redirect, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Row, T } from '@/components/ui';
import { dayLog, streakDays } from '@/core/charge';
import { BatchSummary } from '@/features/feed/BatchSummary';
import { TimePill } from '@/features/feed/TimePill';
import { useFeed, type FeedItem } from '@/features/feed/useFeed';
import { LockedCard } from '@/features/feed/LockedCard';
import { MilestoneCard } from '@/features/feed/MilestoneCard';
import { WordCard } from '@/features/feed/WordCard';
import { useAppStore, useNow } from '@/store/app-store';
import { colors, MAX_WIDTH } from '@/theme';

/** Gap between cards: the next card peeks in below the current one. */
const PEEK = 14;
/** How long the next card takes to come in after tapping the line at the bottom of a card. */
const MOVE_MS = 500;

export default function Index() {
  const onboarded = useAppStore((s) => s.onboarded);
  // A new word book or level starts a fresh feed.
  const deck = useAppStore((s) => s.deck);
  const level = useAppStore((s) => s.level);
  if (!onboarded) return <Redirect href="/onboarding" />;
  return <Feed key={`${deck}-${level}`} />;
}

/** The main screen: word cards like a vertical reel. Answer, then swipe up for the next one. */
function Feed() {
  const feed = useFeed();
  const now = useNow(60_000);
  const streak = useAppStore((s) => streakDays(s.time, now));
  const today = useAppStore((s) => dayLog(s.time, now).correct);
  const [pageH, setPageH] = useState(0);
  const list = useRef<FlatList<FeedItem>>(null);
  const movingUntil = useRef(0);

  const goTo = useCallback(
    (i: number) => {
      feed.setIndex(i);
      movingUntil.current = Date.now() + MOVE_MS;
      list.current?.scrollToOffset({ offset: i * pageH, animated: true });
    },
    [feed, pageH],
  );

  // A double tap on that line would land on a choice of the card coming in.
  const choose = (i: number, choice: number) => {
    if (Date.now() >= movingUntil.current) feed.choose(i, choice);
  };

  // Coming back from 복습 / 오늘 / 설정: stay on the card you were on (the web resets the scroll
  // position of hidden screens).
  const { index } = feed;
  useFocusEffect(
    useCallback(() => {
      if (!pageH) return;
      const id = setTimeout(() => list.current?.scrollToOffset({ offset: index * pageH, animated: false }), 0);
      return () => clearTimeout(id);
    }, [index, pageH]),
  );

  // Where the list comes to rest. Resting on the locked card (or past it) springs back to the
  // card that still needs an answer. Debounced so it works for touch, momentum and mouse wheel.
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!pageH) return;
    const y = e.nativeEvent.contentOffset.y;
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const i = Math.round(y / pageH);
      if (i > feed.lastOpen) {
        list.current?.scrollToOffset({ offset: feed.lastOpen * pageH, animated: true });
        if (feed.index !== feed.lastOpen) feed.setIndex(feed.lastOpen);
      } else if (i !== feed.index) {
        feed.setIndex(i);
      }
    }, 140);
  };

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
        <View style={{ flex: 1 }} onLayout={(e) => setPageH(e.nativeEvent.layout.height)}>
          {pageH > 0 && (
            <FlatList
              ref={list}
              data={feed.items}
              keyExtractor={(it) => it.key}
              pagingEnabled
              snapToInterval={pageH}
              decelerationRate="fast"
              showsVerticalScrollIndicator={false}
              onScroll={onScroll}
              scrollEventThrottle={32}
              getItemLayout={(_, i) => ({ length: pageH, offset: pageH * i, index: i })}
              renderItem={({ item, index }) => (
                <View style={{ height: pageH, paddingHorizontal: 14, paddingTop: 6, paddingBottom: PEEK }}>
                  {item.kind === 'word' ? (
                    <WordCard item={item} onChoose={(c) => choose(index, c)} onNext={() => goTo(index + 1)} />
                  ) : item.kind === 'summary' ? (
                    <BatchSummary item={item} onNext={() => goTo(index + 1)} />
                  ) : item.kind === 'milestone' ? (
                    <MilestoneCard count={item.count} onNext={() => goTo(index + 1)} />
                  ) : (
                    <LockedCard />
                  )}
                </View>
              )}
            />
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.night },
  column: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  top: { justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  streak: { backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 999, paddingVertical: 7, paddingHorizontal: 12 },
  streakText: { color: colors.white, fontWeight: '700', fontSize: 14 },
});
