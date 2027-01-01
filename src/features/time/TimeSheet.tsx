import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dark, DMuted, DText } from '@/components/dark';
import { Button } from '@/components/ui';
import { Wheel } from '@/components/Wheel';
import { formatMinutes } from '@/core/format';
import { HIGHEST_MAX_MIN, LOWEST_MAX_MIN, MAX_HOURS, MAX_MINUTES, ruleHint, rulePicked, waits, WORD_MINUTES, type TimeRules } from '@/core/timeRules';
import { planDailySummaries } from '@/features/summary/schedule';
import { blocker } from '@/lock/blocker';
import { useReduceMotion } from '@/platform/motion';
import { useAppStore, useNow } from '@/store/app-store';
import { MAX_WIDTH } from '@/theme';

export const RULE_TITLE: Record<keyof TimeRules, string> = { perWord: '단어 1개 맞히면', maxTime: '최대로 모으는 시간' };

/** Comes up from the bottom to spin one of the time rules. Nothing changes until the button. */
export function TimeSheet({ rule, onClose }: { rule: keyof TimeRules; onClose: () => void }) {
  const now = useNow(60_000);
  const saved = useAppStore((s) => s[rule]);
  const wordMin = useAppStore((s) => rulePicked(s.perWord));
  const setRule = useAppStore((s) => s.setRule);
  const [hours, setHours] = useState(() => (rule === 'maxTime' ? Math.floor(rulePicked(saved) / 60) : 0));
  const [minutes, setMinutes] = useState(() => rulePicked(saved) - hours * 60);
  // The minutes may still be spinning back from under the lowest or over the highest.
  const min = rule === 'maxTime' ? Math.max(LOWEST_MAX_MIN, Math.min(hours * 60 + minutes, HIGHEST_MAX_MIN)) : minutes;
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
          <View style={styles.wheels}>
            {rule === 'perWord' ? (
              <Wheel unit="분" values={WORD_MINUTES} start={minutes} onPick={setMinutes} />
            ) : (
              <>
                <Wheel unit="시간" values={MAX_HOURS} start={hours} onPick={setHours} />
                <Wheel
                  unit="분"
                  values={MAX_MINUTES}
                  start={minutes}
                  lowest={hours === 0 ? LOWEST_MAX_MIN : 0}
                  highest={hours * 60 === HIGHEST_MAX_MIN ? 0 : undefined}
                  onPick={setMinutes}
                />
              </>
            )}
          </View>
          <DMuted style={styles.hint}>{ruleHint(rule, min, wordMin)}</DMuted>
          <Button label={same ? '그대로 두기' : `${waits(rule, saved, min, now) ? '내일부터 ' : ''}${formatMinutes(min * 60)}으로 바꾸기`} onPress={save} />
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', backgroundColor: dark.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 26, paddingHorizontal: 20 },
  title: { fontSize: 18, fontWeight: '700', textAlign: 'center', marginBottom: 6 },
  wheels: { flexDirection: 'row' },
  hint: { fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: 6, marginBottom: 20 },
});
