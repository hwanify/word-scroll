import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { MAX_TIME_MIN } from '@/constants';
import { colors } from '@/theme';

/**
 * Onboarding's "how it works": three tiny phone screens the user will really see —
 * the lock screen, a word card, then the app open with +1분.
 */
export function HowItWorks() {
  return (
    <View style={styles.row} accessible accessibilityLabel={`잠근 앱을 열면 잠금 화면이 떠요. 단어를 맞히면 1분 열려요. 최대 ${MAX_TIME_MIN}분까지예요.`}>
      <Step title="잠긴 앱" sub="열면 잠금 화면">
        <View style={[styles.fill, styles.center, { gap: 5 }]}>
          <T style={styles.tiny}>잠김</T>
          <T style={styles.zero}>0분</T>
          <View style={styles.lockBtn} />
        </View>
      </Step>
      <Arrow />
      <Step title="단어 맞히기" sub="4지선다">
        <View style={styles.card}>
          <T style={styles.cardWord}>capacity</T>
          <View style={{ gap: 3 }}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={[styles.choice, i === 0 && { backgroundColor: colors.charge }]} />
            ))}
          </View>
        </View>
      </Step>
      <Arrow />
      <Step title="1분 열림" sub={`최대 ${MAX_TIME_MIN}분`}>
        <View style={[styles.fill, { backgroundColor: '#2A2E38' }]}>
          <View style={styles.plus}>
            <T style={styles.plusText}>+1분</T>
          </View>
          <View style={[styles.block, { bottom: 58, right: 24, height: 6 }]} />
          <View style={[styles.block, { bottom: 10, height: 42 }]} />
        </View>
      </Step>
    </View>
  );
}

function Step({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <View style={styles.phone}>{children}</View>
      <T style={styles.title}>{title}</T>
      <T style={styles.sub}>{sub}</T>
    </View>
  );
}

function Arrow() {
  return (
    <View style={{ paddingTop: 52 }}>
      <Ionicons name="chevron-forward" size={18} color={colors.line} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 32 },
  phone: { width: 78, height: 126, borderRadius: 14, borderWidth: 2.5, borderColor: colors.night, backgroundColor: colors.night, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  center: { alignItems: 'center', justifyContent: 'center' },
  tiny: { fontSize: 9, fontWeight: '800', color: colors.nightMute },
  zero: { fontSize: 18, fontWeight: '900', color: colors.white },
  lockBtn: { width: 46, height: 14, borderRadius: 5, backgroundColor: colors.accent },
  card: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    margin: 4,
    borderRadius: 9,
    backgroundColor: colors.accent,
    padding: 7,
    justifyContent: 'space-between',
  },
  cardWord: { fontSize: 11, fontWeight: '900', color: colors.white },
  choice: { height: 9, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.22)' },
  plus: { position: 'absolute', top: 8, alignSelf: 'center', backgroundColor: colors.charge, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  plusText: { fontSize: 10, fontWeight: '900', color: colors.white },
  block: { position: 'absolute', left: 7, right: 7, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.12)' },
  title: { fontSize: 14, fontWeight: '800', marginTop: 10 },
  sub: { fontSize: 12, color: colors.mute, marginTop: 2 },
});
