import { StyleSheet } from 'react-native';

import { T } from '@/components/ui';
import { formatMinutes } from '@/core/format';
import { colors, type } from '@/theme';

/** How a set of questions went: the time it added, big, and the score under it. */
export function Result({ size, right, added }: { size: number; right: number; added: number }) {
  // No big number to say that nothing was right.
  if (right === 0) return <T style={styles.none}>이번엔 못 맞혔어요</T>;
  const all = right === size;
  // Less than a whole minute fits only when the 60 minutes are full.
  const full = added < 60;
  return (
    <>
      <T style={styles.big} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={1}>
        {!full ? `+${formatMinutes(added)}` : all ? `${size}개 정답` : `${size}개 중 ${right}개`}
      </T>
      <T style={styles.sub}>{full ? '시간이 가득 찼어요' : size === 1 ? '1개 맞혔어요' : all ? `${size}개 모두 맞혔어요` : `${size}개 중 ${right}개 맞혔어요`}</T>
    </>
  );
}

const styles = StyleSheet.create({
  big: { color: colors.white, fontSize: 64, fontWeight: '900', letterSpacing: -2 },
  none: { ...type.title, color: colors.white },
  sub: { color: colors.onCard, fontSize: 20, fontWeight: '700', marginTop: 4 },
});
