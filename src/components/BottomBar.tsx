import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Tap } from './Tap';
import { T } from '@/components/ui';
import { dueCount } from '@/core/review';
import { openWords } from '@/navigation';
import { useAppStore, useNow } from '@/store/app-store';
import { colors } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

const TABS: Record<string, { label: string; on: IconName; off: IconName }> = {
  index: { label: '단어', on: 'albums', off: 'albums-outline' },
  review: { label: '복습', on: 'refresh-circle', off: 'refresh-circle-outline' },
  books: { label: '단어장', on: 'book', off: 'book-outline' },
  today: { label: '오늘', on: 'today', off: 'today-outline' },
  settings: { label: '설정', on: 'settings', off: 'settings-outline' },
};

/** Bottom tab bar (always visible): 단어 · 복습 · 단어장 · 오늘 · 설정, with a badge for words to review. */
export function BottomBar({ state, navigateToTab, emitter }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const now = useNow(60_000);
  const study = useAppStore((s) => s.study);
  const due = dueCount(study, now);

  return (
    <View accessibilityRole="tablist" style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {state.routes.map((route, i) => {
        const tab = TABS[route.name];
        if (!tab) return null;
        const on = state.index === i;
        const press = () => {
          if (!on) navigateToTab(route.key);
          // The tab you are on: back to the open question, or to the top of the list (useScrollToTop).
          else if (route.name === 'index') openWords();
          else emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
        };
        return (
          <Tap
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={route.name === 'review' && due > 0 ? `${tab.label}, ${due}개` : tab.label}
            accessibilityState={{ selected: on }}
            onPress={press}
            style={styles.item}
            hitSlop={6}
          >
            <View>
              <Ionicons name={on ? tab.on : tab.off} size={23} color={on ? colors.white : colors.nightMute} />
              {route.name === 'review' && due > 0 && (
                <View style={styles.badge}>
                  <T style={styles.badgeText}>{due > 99 ? '99+' : due}</T>
                </View>
              )}
            </View>
            <T style={[styles.text, on && { color: colors.white }]}>{tab.label}</T>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.nightLine, paddingTop: 8, backgroundColor: colors.night },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 2 },
  text: { color: colors.nightMute, fontWeight: '700', fontSize: 11 },
  badge: { position: 'absolute', top: -4, left: 15, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.wrong, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.night },
  badgeText: { color: colors.white, fontSize: 10, fontWeight: '800' },
});
