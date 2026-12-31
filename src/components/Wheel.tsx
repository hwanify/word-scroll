import { useRef, useState, type ComponentRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView } from 'react-native';

import { tickFeedback } from '@/platform/feedback';

import { DText } from './dark';

const ROW = 58;
/** Rows seen above and below the picked one. */
const AROUND = 2;

/** Numbers to spin through like the iPhone timer: the one in the middle is picked, big and white. */
export function Wheel({ label, options, start, onPick }: { label: string; options: { value: number; label: string }[]; start: number; onPick: (value: number) => void }) {
  const [first] = useState(() => Math.max(0, options.findIndex((o) => o.value === start)));
  const [y] = useState(() => new Animated.Value(first * ROW));
  const [at, setAt] = useState(first);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const placed = useRef(false);

  const onRow = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.max(0, Math.min(Math.round(e.nativeEvent.contentOffset.y / ROW), options.length - 1));
    if (i === at) return;
    setAt(i);
    onPick(options[i].value);
    tickFeedback();
  };
  const goTo = (i: number) => list.current?.scrollTo({ y: Math.max(0, Math.min(i, options.length - 1)) * ROW, animated: true });

  return (
    <View
      style={styles.wheel}
      accessible={Platform.OS !== 'web'}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: options[at].label }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => goTo(at + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
    >
      <Animated.ScrollView
        ref={list}
        testID="wheel"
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
        {options.map((o, i) => {
          const range = [i - 2, i - 1, i, i + 1, i + 2].map((n) => n * ROW);
          return (
            <Pressable key={o.value} onPress={() => goTo(i)} style={[styles.row, Platform.OS === 'web' && ({ scrollSnapAlign: 'center' } as object)]}>
              <Animated.View
                style={{
                  opacity: y.interpolate({ inputRange: range, outputRange: [0.18, 0.4, 1, 0.4, 0.18], extrapolate: 'clamp' }),
                  transform: [{ scale: y.interpolate({ inputRange: range, outputRange: [0.5, 0.62, 1, 0.62, 0.5], extrapolate: 'clamp' }) }],
                }}
              >
                <DText style={styles.text} maxFontSizeMultiplier={1.1}>
                  {o.label}
                </DText>
              </Animated.View>
            </Pressable>
          );
        })}
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wheel: { height: ROW * (AROUND * 2 + 1) },
  row: { height: ROW, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 44, lineHeight: 54, fontWeight: '800', letterSpacing: -1.2, fontVariant: ['tabular-nums'] },
});
