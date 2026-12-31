import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DMuted, dark } from '@/components/dark';
import { StepBars } from '@/components/StepBars';
import { Tap } from '@/components/Tap';
import { WordLine } from '@/components/WordLine';
import type { Word } from '@/core/words';
import { Example } from '@/features/feed/Example';
import { colors } from '@/theme';

/** A word in a list (복습, 내 단어): tap it to see the whole meaning and its example. */
export function WordRow({
  word: w,
  step,
  dim = false,
  state,
}: {
  word: Word;
  /** Right answers so far, for a word being reviewed. */
  step?: number;
  dim?: boolean;
  /** Read out after the meaning: what the bars show. */
  state?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Tap
      accessibilityLabel={`${w.word}, ${w.meaning}${state ? `, ${state}` : ''}${open ? `. ${w.example} ${w.exampleKo ?? ''}` : ''}`}
      accessibilityState={{ expanded: open }}
      onPress={() => setOpen((o) => !o)}
      style={styles.row}
    >
      <View style={[styles.top, dim && !open && { opacity: 0.75 }]}>
        <WordLine word={w} full={open} />
        {step !== undefined && <StepBars step={step} />}
      </View>
      {open && (
        <View style={styles.example}>
          <Example sentence={w.example} word={w.word} size={16} color={dark.text} strong={colors.mark} />
          {w.exampleKo ? <DMuted style={{ marginTop: 4, fontSize: 14, lineHeight: 21 }}>{w.exampleKo}</DMuted> : null}
        </View>
      )}
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 14, paddingHorizontal: 4, borderTopWidth: StyleSheet.hairlineWidth, borderColor: dark.line },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  example: { marginTop: 12 },
});
