import type { ReactNode } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { colors, font, radius } from '@/theme';

import { Tap } from './Tap';

/* ---------- text ---------- */

type TProps = TextProps & { style?: StyleProp<TextStyle>; children: ReactNode };

export function T({ style, ...rest }: TProps) {
  // Korean lines break between words, not in the middle of one.
  return <Text lineBreakStrategyIOS="hangul-word" {...rest} style={[styles.text, style]} />;
}
export function Mono(p: TProps) {
  return <T {...p} style={[styles.mono, p.style]} />;
}

/* ---------- buttons ---------- */

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'paper' | 'ghost';
  disabled?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const v = BUTTON[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: v.bg },
        variant === 'ghost' && { paddingVertical: 12 },
        pressed && { transform: [{ scale: 0.98 }] },
        disabled && { opacity: 0.4 },
        style,
      ]}
    >
      {icon}
      <T style={[styles.buttonText, { color: v.fg }, variant === 'ghost' && { fontSize: 14 }]}>{label}</T>
    </Pressable>
  );
}

const BUTTON = {
  primary: { bg: colors.accent, fg: colors.white },
  paper: { bg: colors.paper, fg: colors.ink },
  ghost: { bg: 'transparent', fg: colors.nightMute },
} as const;

/** Pick one of a few short options on a dark screen: dark track, white active option. */
export function Segmented<K extends string>({ options, value, onChange }: { options: { id: K; label: string }[]; value: K; onChange: (v: K) => void }) {
  return (
    <View style={styles.segment}>
      {options.map((o) => {
        const active = o.id === value;
        return (
          <Tap key={o.id} accessibilityRole="radio" accessibilityState={{ selected: active }} onPress={() => onChange(o.id)} style={[styles.segmentItem, active && { backgroundColor: colors.white }]}>
            <T numberOfLines={1} maxFontSizeMultiplier={1.4} style={[styles.segmentText, { color: active ? colors.night : colors.nightMute }]}>{o.label}</T>
          </Tap>
        );
      })}
    </View>
  );
}

/* ---------- bits ---------- */

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  text: { color: colors.ink, fontFamily: font.family, fontSize: 15, ...Platform.select({ web: { wordBreak: 'keep-all' } as object, default: {} }) },
  mono: { fontFamily: font.mono, fontWeight: '700' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.md,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  buttonText: { fontSize: 16, fontWeight: '700' },
  segmentText: { fontSize: 14, fontWeight: '700' },
  segment: { flexDirection: 'row', backgroundColor: '#262A33', borderRadius: radius.pill, padding: 4 },
  // As wide as its text needs, then the rest shared: a longer name next to short ones still fits.
  segmentItem: { flexGrow: 1, flexShrink: 1, alignItems: 'center', paddingVertical: 13, paddingHorizontal: 8, borderRadius: radius.pill },
});
