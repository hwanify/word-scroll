import { StyleSheet, View } from 'react-native';

import { DMuted, DText } from '@/components/dark';

/** The top of a part of 오늘: what is counted, the number under it, and one short note on the right. */
export function StatHead({ label, count, note }: { label: string; count: number; note?: string }) {
  return (
    <>
      <View style={styles.head}>
        <DMuted style={styles.label}>{label}</DMuted>
        {note && <DMuted style={styles.label}>{note}</DMuted>}
      </View>
      <DText style={styles.count} maxFontSizeMultiplier={1.3}>
        {count.toLocaleString('ko-KR')}개
      </DText>
    </>
  );
}

const styles = StyleSheet.create({
  // The note goes under the label when a large text size leaves no room for both.
  head: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 },
  label: { fontSize: 14, fontWeight: '600' },
  count: { fontSize: 28, fontWeight: '800', letterSpacing: -0.6, marginTop: 2 },
});
