import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react';
import { FlatList, View, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type ViewStyle } from 'react-native';

import type { FeedItem } from '@/core/feed';
import { useReduceMotion } from '@/platform/motion';

/** How long the next card takes to come in after tapping the line at the bottom of a card. */
const MOVE_MS = 500;

export interface CardFeedHandle {
  goTo: (index: number, animated?: boolean) => void;
}

interface PageActions {
  /** Move on to the next card. */
  next: () => void;
  /** False while a card is coming in: a double tap on "다음 단어" would land on one of its choices. */
  still: () => boolean;
  /** This card is the one on screen. */
  shown: boolean;
}

/**
 * Cards like a vertical reel, one per screen (단어 and the review round). Give it the cards up to
 * the one that still needs an answer: the list ends there, so a swipe up only pulls and bounces back.
 */
export function CardFeed({
  ref,
  items,
  index,
  onIndex,
  pageStyle,
  children,
}: {
  ref?: Ref<CardFeedHandle>;
  items: FeedItem[];
  /** The card on screen. */
  index: number;
  onIndex: (index: number) => void;
  /** Space around a card. */
  pageStyle: StyleProp<ViewStyle>;
  children: (item: FeedItem, index: number, actions: PageActions) => ReactNode;
}) {
  const [pageH, setPageH] = useState(0);
  const list = useRef<FlatList<FeedItem>>(null);
  const movingUntil = useRef(0);
  const reduce = useReduceMotion();

  const goTo = useCallback(
    (i: number, animated = true) => {
      onIndex(i);
      if (animated) movingUntil.current = Date.now() + MOVE_MS;
      list.current?.scrollToOffset({ offset: i * pageH, animated: animated && !reduce });
    },
    [onIndex, pageH, reduce],
  );
  useImperativeHandle(ref, () => ({ goTo }), [goTo]);

  // Coming back from another screen: stay on the card you were on (the web resets the scroll
  // position of hidden screens). Only then: on every new card it would cut the move short.
  const at = useRef(index);
  useEffect(() => {
    at.current = index;
  }, [index]);
  useFocusEffect(
    useCallback(() => {
      if (!pageH) return;
      const id = setTimeout(() => list.current?.scrollToOffset({ offset: at.current * pageH, animated: false }), 0);
      return () => clearTimeout(id);
    }, [pageH]),
  );

  // Which card the list came to rest on. Debounced so it works for touch, momentum and mouse wheel.
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!pageH) return;
    // On a slow phone the move after a tap takes longer: it lasts until the list stands still.
    const now = Date.now();
    if (now < movingUntil.current) movingUntil.current = Math.max(movingUntil.current, now + 150);
    const y = e.nativeEvent.contentOffset.y;
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      // Held in the bounce past the first or last card, it still belongs to that card.
      const i = Math.max(0, Math.min(Math.round(y / pageH), items.length - 1));
      if (i !== index) onIndex(i);
    }, 140);
  };

  return (
    <View style={{ flex: 1 }} onLayout={(e) => setPageH(e.nativeEvent.layout.height)}>
      {pageH > 0 && (
        <FlatList
          ref={list}
          data={items}
          extraData={index}
          keyExtractor={(it) => it.key}
          pagingEnabled
          snapToInterval={pageH}
          decelerationRate="fast"
          bounces
          alwaysBounceVertical
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={32}
          getItemLayout={(_, i) => ({ length: pageH, offset: pageH * i, index: i })}
          renderItem={({ item, index: i }) => (
            <View style={[{ height: pageH }, pageStyle]}>{children(item, i, { next: () => goTo(i + 1), still: () => Date.now() >= movingUntil.current, shown: i === index })}</View>
          )}
        />
      )}
    </View>
  );
}
