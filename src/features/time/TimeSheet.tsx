import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dark, DMuted, DText } from '@/components/dark';
import { Button } from '@/components/ui';
import { Wheel } from '@/components/Wheel';
import { formatMinutes } from '@/core/format';
import { MAX_MINUTES, ruleHint, rulePicked, waits, WORD_MINUTES, type TimeRules } from '@/core/timeRules';
import { planDailySummaries } from '@/features/summary/schedule';
import { blocker } from '@/lock/blocker';
import { useReduceMotion } from '@/platform/motion';
import { useAppStore, useNow } from '@/store/app-store';
import { MAX_WIDTH } from '@/theme';

export const RULE_TITLE: Record<keyof TimeRules, string> = { perWord: '단어 1개 맞히면', maxTime: '최대로 모으는 시간' };

const OPTIONS = {
  perWord: WORD_MINUTES.map((m) => ({ value: m, label: formatMinutes(m * 60) })),
  maxTime: MAX_MINUTES.map((m) => ({ value: m, label: formatMinutes(m * 60) })),
};

/** Comes up from the bottom to spin one of the time rules. Nothing changes until the button. */
export function TimeSheet({ rule, onClose }: { rule: keyof TimeRules; onClose: () => void }) {
  const now = useNow(60_000);
  const saved = useAppStore((s) => s[rule]);
  const wordMin = useAppStore((s) => rulePicked(s.perWord));
  const setRule = useAppStore((s) => s.setRule);
  const [min, setMin] = useState(() => rulePicked(saved));
  const insets = useSafeAreaInsets();

  const reduce = useReduceMotion();
  const [up] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(up, { toValue: 1, duration: reduce ? 0 : 280, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
  }, [up, reduce]);

  const same = min === rulePicked(saved);
  const save = () => {
    onClose();
    if (same) return;
    setRule(rule, min);
    // Both say how many minutes a word brings.
    void planDailySummaries();
    void blocker.refreshShield();
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.screen} accessibilityViewIsModal>
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose} style={StyleSheet.absoluteFill} />
        <Animated.View
          style={[styles.sheet, { paddingBottom: insets.bottom + 16, transform: [{ translateY: up.interpolate({ inputRange: [0, 1], outputRange: [420, 0] }) }] }]}
        >
          <DText accessibilityRole="header" style={styles.title}>
            {RULE_TITLE[rule]}
          </DText>
          <Wheel label={RULE_TITLE[rule]} options={OPTIONS[rule]} start={min} onPick={setMin} />
          <DMuted style={styles.hint}>{ruleHint(rule, min, wordMin)}</DMuted>
          <Button label={same ? '그대로 두기' : `${waits(saved, min, now) ? '내일부터 ' : ''}${formatMinutes(min * 60)}으로 바꾸기`} onPress={save} />
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', backgroundColor: dark.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 26, paddingHorizontal: 20 },
  title: { fontSize: 18, fontWeight: '700', textAlign: 'center', marginBottom: 6 },
  hint: { fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: 6, marginBottom: 20 },
});
