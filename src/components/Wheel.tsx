import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView } from 'react-native';

import { tickFeedback } from '@/platform/feedback';

import { DText } from './dark';

const ROW = 58;
/** Rows seen above and below the picked one. */
const AROUND = 2;

/**
 * Numbers to spin through like the iPhone timer: the one in the middle is picked, big and white.
 * Only the numbers move; the unit stands still next to the middle one.
 */
export function Wheel({
  unit,
  values,
  start,
  lowest = values[0],
  highest = values[values.length - 1],
  onPick,
}: {
  unit: string;
  values: readonly number[];
  start: number;
  /** Numbers outside these can't be picked: the wheel spins back to the nearest one. */
  lowest?: number;
  highest?: number;
  onPick: (value: number) => void;
}) {
  const [first] = useState(() => Math.max(0, values.indexOf(start)));
  const [y] = useState(() => new Animated.Value(first * ROW));
  const [at, setAt] = useState(first);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const placed = useRef(false);

  const onRow = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.max(0, Math.min(Math.round(e.nativeEvent.contentOffset.y / ROW), values.length - 1));
    if (i === at) return;
    setAt(i);
    onPick(values[i]);
    tickFeedback();
  };
  const last = values.length - 1;
  const goTo = useCallback((i: number) => list.current?.scrollTo({ y: Math.max(0, Math.min(i, last)) * ROW, animated: true }), [last]);

  const nearest = Math.max(values.indexOf(lowest), Math.min(at, values.indexOf(highest)));
  useEffect(() => {
    if (at === nearest) return;
    const id = setTimeout(() => goTo(nearest), 350);
    return () => clearTimeout(id);
  }, [at, nearest, goTo]);

  return (
    <View
      style={styles.wheel}
      accessible={Platform.OS !== 'web'}
      accessibilityRole="adjustable"
      accessibilityLabel={unit}
      accessibilityValue={{ text: `${values[at]}${unit}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => goTo(at + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
    >
      <Animated.ScrollView
        ref={list}
        testID={`wheel-${unit}`}
        style={Platform.OS === 'web' ? ({ scrollSnapType: 'y mandatory' } as object) : undefined}
        contentContainerStyle={{ paddingVertical: ROW * AROUND }}
        contentOffset={{ x: 0, y: first * ROW }}
        // The web has no contentOffset.
        onContentSizeChange={() => {
          if (!placed.current) list.current?.scrollTo({ y: first * ROW, animated: false });
          placed.current = true;
        }}
        snapToInterval={ROW}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: Platform.OS !== 'web', listener: onRow })}
      >
        {values.map((v, i) => {
          const range = [i - 2, i - 1, i, i + 1, i + 2].map((n) => n * ROW);
          return (
            <Pressable key={v} onPress={() => goTo(i)} style={[styles.row, Platform.OS === 'web' && ({ scrollSnapAlign: 'center' } as object)]}>
              <Animated.View
                style={[
                  styles.number,
                  {
                    opacity: y.interpolate({ inputRange: range, outputRange: [0.18, 0.4, 1, 0.4, 0.18], extrapolate: 'clamp' }),
                    transform: [{ scale: y.interpolate({ inputRange: range, outputRange: [0.5, 0.62, 1, 0.62, 0.5], extrapolate: 'clamp' }) }],
                  },
                ]}
              >
                <DText style={styles.text} maxFontSizeMultiplier={1.1}>
                  {v}
                </DText>
              </Animated.View>
              {/* Keeps the numbers clear of the unit, whatever its width. */}
              <DText style={[styles.unit, { opacity: 0 }]} maxFontSizeMultiplier={1.1} aria-hidden>
                {unit}
              </DText>
            </Pressable>
          );
        })}
      </Animated.ScrollView>
      <View style={[styles.row, styles.middle]} pointerEvents="none">
        <View style={styles.number} />
        <DText style={styles.unit} maxFontSizeMultiplier={1.1}>
          {unit}
        </DText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wheel: { flex: 1, height: ROW * (AROUND * 2 + 1) },
  row: { height: ROW, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  middle: { position: 'absolute', left: 0, right: 0, top: ROW * AROUND },
  // Up against the unit, so the space between them is the same for 3 and 30.
  number: { width: 64, alignItems: 'flex-end', transformOrigin: 'right' },
  text: { fontSize: 44, lineHeight: 54, fontWeight: '800', letterSpacing: -1.2, fontVariant: ['tabular-nums'] },
  unit: { fontSize: 24, lineHeight: 32, marginTop: 9, marginLeft: 7, fontWeight: '700' },
});
