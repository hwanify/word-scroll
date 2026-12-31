import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Tap } from '@/components/Tap';
import { Row, T } from '@/components/ui';
import { radius } from '@/theme';

import { PickedItemLabel, type PickedItem } from '../../../modules/locked-apps';
import { removePicked, usePickedItems } from './LockPicker';

/** Second text colour on the grey inset the list sits on. */
const INK_SOFT = '#3E434D';

const KIND_LABEL: Record<PickedItem['kind'], string> = { app: '앱', category: '카테고리', web: '웹사이트' };

/**
 * The apps picked in Apple's picker, each with its real icon and name (drawn by iOS),
 * and an ✕ to stop locking it. iOS draws the names in black (set in modules/locked-apps), so
 * the list sits on a lighter inset. The first setup and 설정 show the same list.
 */
export function LockedAppList({ max = Infinity }: { /** Show this many, and the rest after a tap. */ max?: number }) {
  const all = usePickedItems();
  const [open, setOpen] = useState(false);
  // No line to show just one more: the app itself takes the same room.
  const items = open || all.length <= max + 1 ? all : all.slice(0, max);
  const [confirm, setConfirm] = useState<string | null>(null);

  if (all.length === 0) return null;

  return (
    <View style={styles.box}>
      {items.map((item, i) => {
        const asking = confirm === item.token;
        return (
          <View key={item.token}>
            {i > 0 && <View style={styles.line} />}
            <Row style={styles.row}>
              <View style={{ flex: 1, opacity: asking ? 0.45 : 1 }}>
                {PickedItemLabel ? (
                  <PickedItemLabel item={item.token} style={styles.label} />
                ) : (
                  <T style={{ fontWeight: '600' }}>{KIND_LABEL[item.kind]}</T>
                )}
              </View>
              {asking ? (
                <Row style={{ gap: 16 }}>
                  <Tap onPress={() => setConfirm(null)} hitSlop={10}>
                    <T style={{ color: INK_SOFT, fontWeight: '600' }}>취소</T>
                  </Tap>
                  <Tap
                    onPress={() => {
                      setConfirm(null);
                      removePicked(item);
                    }}
                    hitSlop={10}
                  >
                    <T style={{ color: '#A3121F', fontWeight: '700' }}>빼기</T>
                  </Tap>
                </Row>
              ) : (
                <Tap
                  accessibilityLabel="잠글 앱에서 빼기"
                  onPress={() => setConfirm(item.token)}
                  hitSlop={12}
                  style={styles.remove}
                >
                  <Ionicons name="close" size={18} color={INK_SOFT} />
                </Tap>
              )}
            </Row>
          </View>
        );
      })}
      {items.length < all.length && (
        <>
          <View style={styles.line} />
          <Tap onPress={() => setOpen(true)} style={styles.more}>
            <T style={{ color: INK_SOFT, fontWeight: '600' }}>{all.length - items.length}개 더 보기</T>
          </Tap>
        </>
      )}
      {confirm && <T style={styles.note}>빼면 이 앱은 단어를 풀지 않아도 열려요</T>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#C3C8D2', borderRadius: radius.md, paddingHorizontal: 14, marginBottom: 8 },
  row: { gap: 12, paddingVertical: 6, minHeight: 54 },
  label: { height: 44, width: '100%' },
  remove: { width: 32, height: 32, alignItems: 'flex-end', justifyContent: 'center' },
  more: { minHeight: 48, justifyContent: 'center' },
  line: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(20,22,27,0.25)' },
  note: { color: INK_SOFT, fontSize: 13, paddingBottom: 12 },
});
