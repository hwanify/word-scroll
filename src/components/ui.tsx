import type { ReactNode } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { colors, font, MAX_WIDTH, radius } from '@/theme';

/* ---------- layout ---------- */

export function Screen({
  children,
  scroll = true,
  bg = colors.paper,
  edges = ['top', 'bottom'],
  footer,
}: {
  children: ReactNode;
  scroll?: boolean;
  bg?: string;
  edges?: ('top' | 'bottom')[];
  footer?: ReactNode;
}) {
  const inner = scroll ? (
    <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.scrollContent, { flex: 1 }]}>{children}</View>
  );
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: bg }]} edges={edges}>
      <View style={styles.column}>
        <View style={{ flex: 1 }}>{inner}</View>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </SafeAreaView>
  );
}

/* ---------- text ---------- */

type TProps = TextProps & { style?: StyleProp<TextStyle>; children: ReactNode };

export function T({ style, ...rest }: TProps) {
  // Korean lines break between words, not in the middle of one.
  return <Text lineBreakStrategyIOS="hangul-word" {...rest} style={[styles.text, style]} />;
}
export function H1(p: TProps) {
  return <T {...p} style={[styles.h1, p.style]} />;
}
export function H2(p: TProps) {
  return <T {...p} style={[styles.h2, p.style]} />;
}
export function Muted(p: TProps) {
  return <T {...p} style={[styles.muted, p.style]} />;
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
  variant?: 'primary' | 'quiet' | 'ink' | 'paper' | 'ghost' | 'dark';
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
  quiet: { bg: colors.ground, fg: colors.ink },
  ink: { bg: colors.ink, fg: colors.white },
  paper: { bg: colors.paper, fg: colors.ink },
  ghost: { bg: 'transparent', fg: colors.mute },
  dark: { bg: '#262A33', fg: colors.white },
} as const;

export function Chip({
  label,
  active,
  onPress,
  tone = 'accent',
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  tone?: 'accent' | 'ink';
}) {
  const on = tone === 'accent' ? colors.accent : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: active ? on : colors.ground }]}
    >
      <T style={[styles.chipText, { color: active ? colors.white : colors.mute }]}>{label}</T>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  stretch,
  plain,
  dark,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  /** Fill the available width, items sharing it equally. */
  stretch?: boolean;
  /** No grey track behind the options; only the active one is filled. */
  plain?: boolean;
  /** On a dark screen: dark track, white active option. */
  dark?: boolean;
}) {
  return (
    <View
      style={[
        styles.segment,
        stretch && { alignSelf: 'stretch' },
        plain && { backgroundColor: 'transparent', padding: 0, gap: 4 },
        dark && { backgroundColor: '#262A33' },
      ]}
    >
      {options.map((o) => {
        const active = o.id === value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.id)}
            style={[styles.segmentItem, stretch && { flex: 1, alignItems: 'center' }, active && { backgroundColor: dark ? colors.white : colors.ink }]}
          >
            <Text style={[styles.text, styles.chipText, { color: active ? (dark ? colors.night : colors.paper) : dark ? colors.nightMute : colors.mute }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- bits ---------- */

export function Card({ children, style, tone = 'ground' }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: 'ground' | 'ink' | 'accent' | 'paper' }) {
  const bg = { ground: colors.ground, ink: colors.ink, accent: colors.accent, paper: colors.paper }[tone];
  return <View style={[styles.card, { backgroundColor: bg }, style]}>{children}</View>;
}

export function Ring({
  ratio,
  size = 184,
  stroke = 14,
  color = colors.accent,
  children,
}: {
  ratio: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, ratio));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.dim} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - clamped)}
        />
      </Svg>
      {children}
    </View>
  );
}

export function ProgressBar({ ratio, color = colors.accent, track = colors.ground, height = 8 }: { ratio: number; color?: string; track?: string; height?: number }) {
  return (
    <View style={{ height, borderRadius: height, backgroundColor: track, overflow: 'hidden' }}>
      <View style={{ height, width: `${Math.max(0, Math.min(1, ratio)) * 100}%`, backgroundColor: color, borderRadius: height }} />
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>;
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line }} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  scrollContent: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24, flexGrow: 1 },
  footer: { paddingHorizontal: 24, paddingBottom: 16, paddingTop: 8 },
  text: { color: colors.ink, fontFamily: font.family, fontSize: 15, ...Platform.select({ web: { wordBreak: 'keep-all' } as object, default: {} }) },
  h1: { fontSize: 28, fontWeight: '800', letterSpacing: -0.8, lineHeight: 36 },
  h2: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  muted: { color: colors.mute, fontSize: 14, lineHeight: 21 },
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
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill },
  chipText: { fontSize: 13, fontWeight: '700' },
  segment: { flexDirection: 'row', backgroundColor: colors.ground, borderRadius: radius.pill, padding: 4 },
  segmentItem: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill },
  card: { borderRadius: radius.md, padding: 16 },
});
