import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { colors } from '@/theme';

/** The card below an unanswered one: you can peek at it, then the feed springs back. */
export function LockedCard() {
  return (
    <View style={styles.card} accessibilityLabel="위 단어를 먼저 풀어 주세요">
      <Ionicons name="arrow-up-circle-outline" size={40} color={colors.nightMute} />
      <T style={styles.title}>위 단어를 먼저 풀어 주세요</T>
      <T style={styles.sub}>답을 고르면 다음 단어로 넘어갈 수 있어요</T>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 28, backgroundColor: '#1A1D24', borderWidth: 1, borderColor: colors.nightLine, alignItems: 'center', justifyContent: 'center', gap: 10, opacity: 0.85 },
  title: { color: colors.white, fontWeight: '800', fontSize: 18 },
  sub: { color: colors.nightMute, fontSize: 13 },
});
