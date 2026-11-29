import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { T } from '@/components/ui';
import { dueCount } from '@/core/review';
import { useAppStore, useNow } from '@/store/app-store';
import { colors } from '@/theme';

/** Bottom bar of the feed: 단어 (here) · 복습 · 오늘 · 설정. */
export function BottomBar() {
  const insets = useSafeAreaInsets();
  const now = useNow(60_000);
  const study = useAppStore((s) => s.study);
  const due = dueCount(study, now);
  const items = [
    { label: '단어', on: true, go: () => {} },
    { label: due > 0 ? `복습 ${due}` : '복습', on: false, go: () => router.push('/review') },
    { label: '오늘', on: false, go: () => router.push('/today') },
    { label: '설정', on: false, go: () => router.push('/settings') },
  ];
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {items.map((it) => (
        <Pressable key={it.label} accessibilityRole="tab" accessibilityState={{ selected: it.on }} onPress={it.go} style={styles.item} hitSlop={6}>
          {it.on && <View style={styles.dot} />}
          <T style={[styles.text, it.on && { color: colors.white }]}>{it.label}</T>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.nightLine, paddingTop: 12, backgroundColor: colors.night },
  item: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.white },
  text: { color: colors.nightMute, fontWeight: '700', fontSize: 13 },
});
