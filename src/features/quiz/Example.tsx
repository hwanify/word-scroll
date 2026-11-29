import { T } from '@/components/ui';
import { colors } from '@/theme';

/** The example sentence with the quizzed word (and its endings: delivered, stipulates) in bold. */
export function Example({ sentence, word, size = 15 }: { sentence: string; word: string; size?: number }) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = sentence.split(new RegExp(`(\\b${escaped}\\w*)`, 'i'));
  return (
    <T style={{ fontSize: size, lineHeight: size * 1.5, color: colors.ink }}>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <T key={i} style={{ fontSize: size, fontWeight: '800', color: colors.accent }}>
            {p}
          </T>
        ) : (
          p
        ),
      )}
    </T>
  );
}
