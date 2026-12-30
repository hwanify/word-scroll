import { StyleSheet, View } from 'react-native';

import { dark, DMuted } from '@/components/dark';
import { Overflow } from '@/components/Overflow';
import { Tap } from '@/components/Tap';
import { T } from '@/components/ui';
import { WordLine } from '@/components/WordLine';
import { wordById } from '@/core/words';
import { colors } from '@/theme';

import { Result } from './Result';
import { Steps } from './Steps';

import type { FeedItem } from '@/core/feed';

/** Shown after each batch, laid out like a word card: which ones were right, the time they added, and the missed words. */
export function BatchSummary({ item, onNext }: { item: Extract<FeedItem, { kind: 'summary' }>; onNext: () => void }) {
  const missed = item.missed.map((id) => wordById(id)).filter((w) => w !== undefined);
  const score = `${item.size}개 중 ${item.right}개`;
  return (
    <View style={styles.card}>
      <Steps on={item.results} label={`${score} 정답`} color={colors.good} />
      <Overflow color={dark.card}>
        <View style={styles.body}>
          <Result size={item.size} right={item.right} added={item.added} />
          {missed.length > 0 && (
            <View style={styles.missed}>
              <DMuted style={styles.label}>다시 볼 단어</DMuted>
              {missed.map((w) => (
                <View key={w.id} accessible style={[styles.row, missed.length > 3 && { paddingVertical: 8 }]}>
                  <WordLine word={w} full />
                </View>
              ))}
            </View>
          )}
        </View>
      </Overflow>
      <Tap accessibilityLabel="다음 단어" onPress={onNext} style={styles.next} hitSlop={8}>
        <T style={styles.nextText}>위로 넘겨서 다음 {item.size}개</T>
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 28, padding: 24, backgroundColor: dark.card },
  body: { flexGrow: 1, justifyContent: 'center', paddingTop: 20 },
  missed: { marginTop: 32 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 10 },
  row: { flexDirection: 'row', paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.14)' },
  next: { paddingVertical: 8 },
  nextText: { color: colors.onCard, fontWeight: '700' },
});
