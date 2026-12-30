import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useReduceMotion } from '@/platform/motion';

/**
 * Shows page `at`. When it changes, the old page moves out and the new one follows it in, the way
 * the word feed moves: up for the next card (axis y), sideways for the first setup (axis x).
 * With iOS 동작 줄이기 on, the old page fades out and then the new one fades in.
 */
export function Pager({ at, axis, gap, children }: { at: number; axis: 'x' | 'y'; /** Space between two pages. */ gap: number; children: (page: number) => ReactNode }) {
  const reduce = useReduceMotion();
  const [size, setSize] = useState(0);
  const [pos] = useState(() => new Animated.Value(at));
  /** The page being left, kept until it is out of sight. */
  const [from, setFrom] = useState(at);

  useEffect(() => {
    if (from === at) return;
    const move = Animated.timing(pos, { toValue: at, duration: 360, easing: Easing.bezier(0.32, 0.72, 0, 1), useNativeDriver: true });
    move.start(({ finished }) => finished && setFrom(at));
    return () => move.stop();
  }, [at, from, pos]);

  const pages = from === at ? [at] : [from, at];
  return (
    <View style={{ flex: 1 }} onLayout={(e) => setSize(e.nativeEvent.layout[axis === 'x' ? 'width' : 'height'] + gap)}>
      {pages.map((i) => {
        const move = pos.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [size, 0, -size] });
        const fade = pos.interpolate({ inputRange: [i - 0.5, i, i + 0.5], outputRange: [0, 1, 0], extrapolate: 'clamp' });
        return (
          <Animated.View
            key={i}
            aria-hidden={i !== at}
            // Nothing can be tapped on the way: a double tap on 다음 would answer the next question.
            pointerEvents={from === at ? 'auto' : 'none'}
            style={[
              StyleSheet.absoluteFill,
              reduce ? { opacity: fade } : { transform: [axis === 'x' ? { translateX: move } : { translateY: move }] },
            ]}
          >
            {children(i)}
          </Animated.View>
        );
      })}
    </View>
  );
}
