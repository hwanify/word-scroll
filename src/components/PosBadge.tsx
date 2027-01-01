import Svg, { Circle, Path } from 'react-native-svg';
import { useWindowDimensions, View } from 'react-native';

import { isPhrase } from '@/core/quiz';
import { POS_LABEL, type Word } from '@/core/words';

import { POS_GLYPH } from './posGlyphs';

/**
 * Part of speech as one letter in a circle (명 동 형 부 전 접).
 * The letter is drawn as a shape (not text), so it is exactly centered on every phone.
 * Not for phrases: "you're welcome" is no noun, and "back up 뒷받침하다" says it by itself.
 * `on="card"` for the colored word cards, `on="dark"` for the dark lists.
 */
export function PosBadge({
  word,
  on = 'dark',
  size = 20,
  line = size,
}: {
  word: Pick<Word, 'word' | 'pos'>;
  on?: 'card' | 'dark';
  size?: number;
  /** Line height of the text next to it: the badge sits in the middle of that text's first line. */
  line?: number;
}) {
  // Grows with the phone's text size, like the text next to it.
  const { fontScale } = useWindowDimensions();
  const { pos } = word;
  // Nor for a word of the user's own book that no built-in book knows.
  if (!pos || isPhrase(word)) return null;
  const px = size * fontScale;
  const card = on === 'card';
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={POS_LABEL[pos]} style={{ width: px, height: line * fontScale, justifyContent: 'center' }}>
      <Svg width={px} height={px} viewBox="0 0 100 100">
        {card ? (
          <Circle cx={50} cy={50} r={50} fill="#FFFFFF" fillOpacity={0.22} />
        ) : (
          <Circle cx={50} cy={50} r={47.5} fill="#262A33" stroke="#363B46" strokeWidth={5} />
        )}
        <Path d={POS_GLYPH[pos]} fill={card ? '#FFFFFF' : '#C9CDD6'} />
      </Svg>
    </View>
  );
}
