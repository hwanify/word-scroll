import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, MAX_WIDTH } from '@/theme';

import { T } from './ui';

/**
 * Dark screens for the tabs (복습 · 오늘 · 설정), in the same look as the word feed:
 * near-black background, raised dark cards, white text.
 */
export const dark = {
  bg: colors.night,
  card: '#1E222B',
  cardHi: '#262A33',
  line: colors.nightLine,
  text: colors.white,
  mute: colors.nightMute,
} as const;

export function DarkScreen({
  title,
  right,
  children,
  footer,
  fill = false,
}: {
  title: string;
  right?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** One card that takes the whole screen (it still scrolls when the text doesn't fit). */
  fill?: boolean;
}) {
  return (
    <SafeAreaView style={styles.screen} edges={fill ? ['top', 'bottom'] : ['top']}>
      <View style={styles.column}>
        <View style={styles.head}>
          <T style={styles.title}>{title}</T>
          {right}
        </View>
        <ScrollView contentContainerStyle={[styles.body, fill && styles.bodyFill]} showsVerticalScrollIndicator={false}>
          {fill ? <View style={styles.fill}>{children}</View> : children}
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </SafeAreaView>
  );
}

export function DarkCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function DText({
  children,
  style,
  numberOfLines,
  maxFontSizeMultiplier,
  adjustsFontSizeToFit,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  /** Cap on the phone's text-size setting for big display numbers so they don't overflow. */
  maxFontSizeMultiplier?: number;
  adjustsFontSizeToFit?: boolean;
}) {
  return (
    <T style={[{ color: dark.text }, style]} numberOfLines={numberOfLines} maxFontSizeMultiplier={maxFontSizeMultiplier} adjustsFontSizeToFit={adjustsFontSizeToFit}>
      {children}
    </T>
  );
}

export function DMuted({ children, style, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  return (
    <T style={[{ color: dark.mute, fontSize: 13, lineHeight: 19 }, style]} numberOfLines={numberOfLines}>
      {children}
    </T>
  );
}

/** One line of a list: title, a quiet note under it, something on the right. Lines above, no box. */
export function DRow({
  title,
  sub,
  right,
  onPress,
  selected,
  color = dark.text,
}: {
  title: string;
  sub?: string;
  right?: ReactNode;
  onPress?: () => void;
  /** Set for pick-one lists. */
  selected?: boolean;
  color?: string;
}) {
  return (
    <Pressable
      accessibilityRole={selected === undefined ? 'button' : 'radio'}
      accessibilityState={{ selected, disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.5 }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ color, fontSize: 17, fontWeight: '700' }}>{title}</T>
        {sub ? <T style={{ color: dark.mute, fontSize: 14, lineHeight: 20 }}>{sub}</T> : null}
      </View>
      {right}
    </Pressable>
  );
}

/** Small section heading inside a dark screen. */
export function DSection({ title, children, style }: { title: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ marginTop: 34, gap: 10 }, style]}>
      <T style={styles.section}>{title}</T>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: dark.bg },
  column: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 6 },
  title: { color: dark.text, fontSize: 26, fontWeight: '900', letterSpacing: -0.6 },
  body: { paddingHorizontal: 16, paddingBottom: 28 },
  bodyFill: { flexGrow: 1, paddingBottom: 12 },
  fill: { flexGrow: 1, flexShrink: 0, minHeight: 440 },
  footer: { paddingHorizontal: 16, paddingBottom: 12, paddingTop: 8 },
  card: { backgroundColor: dark.card, borderRadius: 22, borderWidth: 1, borderColor: dark.line, padding: 16 },
  section: { color: dark.mute, fontWeight: '600', fontSize: 14, marginLeft: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 4, borderTopWidth: StyleSheet.hairlineWidth, borderColor: dark.line },
});
