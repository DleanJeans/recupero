import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { InventoryStock } from '../../types/inventory';
import { Colors } from '../../utils/colors';
import { formatStock, formatStockAmount, getLowAmount, getStockColor } from '../../utils/inventory-utils';
import { Button } from '../button';
import { IconTile } from '../icon-tile';
import { LevelBar } from '../level-bar';
import { Text } from '../text';

interface InventoryRowProps {
  stock: InventoryStock;
  /** Open in the pane beside the list. */
  selected?: boolean;
  onPress: () => void;
  onRestock: () => void;
}

/** One item: how long it lasts, where it is and how much is left. Low ones get a Restock button. */
export function InventoryRow({ stock, selected, onPress, onRestock }: InventoryRowProps) {
  const { item, left, low } = stock;
  const color = getStockColor(stock);
  const lowAmount = getLowAmount(stock);
  // A thing that is only counted already says "6 left"
  const counted = !item.behaviorId;
  return (
    <View style={[styles.row, selected && styles.selected]}>
      <Pressable
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${item.name}, ${formatStock(stock)}`}
      >
        <IconTile
          value={item.emoji}
          fallback="📦"
          size={44}
          radius={12}
          emojiSize={24}
        />
        <View style={styles.texts}>
          <View style={styles.line}>
            <Text
              style={styles.name}
              numberOfLines={1}
            >
              {item.name}
            </Text>
            <Text
              style={[styles.left, { color: low ? color : Colors.text.secondary }]}
              numberOfLines={1}
            >
              {formatStock(stock)}
            </Text>
          </View>
          <View style={styles.line}>
            <Text
              style={styles.place}
              numberOfLines={1}
            >
              {item.place}
            </Text>
            {!counted && (
              <Text
                style={styles.amount}
                numberOfLines={1}
              >
                {formatStockAmount(stock)}
              </Text>
            )}
          </View>
          {!counted && (
            <LevelBar
              ratio={left / item.full}
              tick={lowAmount != null ? lowAmount / item.full : undefined}
              color={color}
              style={styles.bar}
            />
          )}
        </View>
      </Pressable>
      {low && (
        <Button
          style={styles.restock}
          onPress={onRestock}
          accessibilityLabel={`Restock ${item.name}`}
        >
          <Text style={styles.restockText}>Restock</Text>
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.bg.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 2,
    borderColor: Colors.bg.card,
  },
  selected: { borderColor: Colors.text.muted },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  pressed: { opacity: 0.7 },
  texts: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  name: { flex: 1, color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
  left: { flexShrink: 0, fontSize: 15, fontWeight: '700' },
  place: { flex: 1, color: Colors.text.muted, fontSize: 12, marginTop: 2 },
  amount: { flexShrink: 0, color: Colors.text.muted, fontSize: 12 },
  bar: { height: 8, marginTop: 8 },
  restock: { height: 44, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 0, borderRadius: 12 },
  restockText: { color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
});
