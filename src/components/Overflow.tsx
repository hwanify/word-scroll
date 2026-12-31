import { useId, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

const FADE = 36;

/**
 * The part of a full-screen card that may be too long for it (long sentence, small phone, large
 * text setting). It takes the room that is left and only scrolls when its text doesn't fit;
 * otherwise a swipe on it moves on to the next card like anywhere else. While there is more
 * below, the last line fades into `color`, the color of the card.
 */
export function Overflow({ children, color, style }: { children: ReactNode; color: string; style?: StyleProp<ViewStyle> }) {
  const id = useId();
  const [box, setBox] = useState(0);
  const [content, setContent] = useState(0);
  const [y, setY] = useState(0);
  const over = box > 0 && content > box + 1;
  return (
    <View style={[{ flex: 1 }, style]}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        scrollEnabled={over}
        nestedScrollEnabled
        bounces={false}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={64}
        onScroll={(e) => setY(e.nativeEvent.contentOffset.y)}
        onLayout={(e) => setBox(e.nativeEvent.layout.height)}
        onContentSizeChange={(_, h) => setContent(h)}
      >
        {children}
      </ScrollView>
      {over && y < content - box - 4 && (
        <View style={styles.fade} pointerEvents="none">
          <Svg width="100%" height={FADE}>
            <Defs>
              <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={0} />
                <Stop offset="1" stopColor={color} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height={FADE} fill={`url(#${id})`} />
          </Svg>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: FADE },
});
