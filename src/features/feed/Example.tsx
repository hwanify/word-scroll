import { T } from '@/components/ui';
import { colors } from '@/theme';

/** The example sentence with the quizzed word (and its endings: delivered, stipulates) in bold. */
export function Example({
  sentence,
  word,
  size = 15,
  color = colors.ink,
  strong = colors.accent,
}: {
  sentence: string;
  word: string;
  size?: number;
  color?: string;
  strong?: string;
}) {
  const stem = word.length > 4 && word.endsWith('e') ? word.slice(0, -1) : word;
  const escaped = stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = sentence.split(new RegExp(`(\\b${escaped}\\w*)`, 'i'));
  return (
    <T accessibilityLanguage="en-US" style={{ fontSize: size, lineHeight: size * 1.5, color }}>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <T key={i} style={{ fontSize: size, fontWeight: '800', color: strong, textDecorationLine: 'underline' }}>
            {p}
          </T>
        ) : (
          p
        ),
      )}
    </T>
  );
}
