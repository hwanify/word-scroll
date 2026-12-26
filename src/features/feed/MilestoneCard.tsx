import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { nextMilestone } from '@/core/progress';
import { colors } from '@/theme';

/** Shown in the feed when the learned-word count reaches 10, 30, 50, 100, … */
export function MilestoneCard({ count, streak, onNext }: { count: number; streak: number; onNext: () => void }) {
  return (
    <View style={styles.card} accessible accessibilityLabel={`단어 ${count}개를 외웠어요. 다음 목표 ${nextMilestone(count)}개`}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <View style={styles.badge}>
          <Ionicons name="trophy" size={34} color={colors.night} />
        </View>
        <T style={styles.count}>{count.toLocaleString('ko-KR')}개</T>
        <T style={styles.title}>단어를 외웠어요</T>
        <T style={styles.sub}>
          두 번 맞힌 단어만 세요.{'\n'}다음 목표는 {nextMilestone(count).toLocaleString('ko-KR')}개예요.
        </T>
        {streak > 1 && (
          <View style={styles.streak}>
            <Ionicons name="flame" size={15} color={colors.accent} />
            <T style={styles.streakText}>연속 {streak}일째</T>
          </View>
        )}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="계속 풀기" onPress={onNext} style={styles.next}>
        <Ionicons name="arrow-up" size={18} color={colors.white} />
        <T style={styles.nextText}>계속 풀기</T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 28, padding: 24, backgroundColor: '#1E222B', borderWidth: 1, borderColor: colors.nightLine },
  badge: { width: 76, height: 76, borderRadius: 24, backgroundColor: '#FFC94D', alignItems: 'center', justifyContent: 'center' },
  count: { color: colors.white, fontSize: 44, fontWeight: '900', marginTop: 20 },
  title: { color: colors.white, fontSize: 22, fontWeight: '800', marginTop: 2 },
  sub: { color: colors.nightMute, textAlign: 'center', marginTop: 16, lineHeight: 22 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 18, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 },
  streakText: { color: colors.white, fontWeight: '800', fontSize: 13 },
  next: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10 },
  nextText: { color: colors.white, fontWeight: '800' },
});
