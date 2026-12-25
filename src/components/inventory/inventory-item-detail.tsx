import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useBehaviorStore } from '../../store/behavior-store';
import { useInventoryStore } from '../../store/inventory-store';
import { useSettingsStore } from '../../store/settings-store';
import type { InventoryStock } from '../../types/inventory';
import { Colors } from '../../utils/colors';
import {
  formatAmount,
  formatStock,
  formatStockAmount,
  getLowAmount,
  getStockColor,
  stepAmount,
} from '../../utils/inventory-utils';
import { AppIcon } from '../app-icon';
import { Button } from '../button';
import { CueToggle } from '../cues/cue-toggle';
import { IconTile } from '../icon-tile';
import { LevelBar } from '../level-bar';
import { Stepper } from '../stepper';
import { Text } from '../text';
import { StockChart } from './stock-chart';
import { StockHistory } from './stock-history';

interface InventoryItemDetailProps {
  stock: InventoryStock;
  /** Adds the item's name to the text beside its icon, where no header shows it. */
  showName?: boolean;
  /** Shown at the right of the icon and name, e.g. an edit button. */
  right?: React.ReactNode;
  onRestock: () => void;
  onCount: () => void;
}

/** Everything about one item: what is left, when it runs out, what uses it and its history. */
export function InventoryItemDetail({ stock, showName, right, onRestock, onCount }: InventoryItemDetailProps) {
  const { item, left, days, low } = stock;
  const updateItem = useInventoryStore(state => state.updateItem);
  const behavior = useBehaviorStore(state => state.behaviors.find(candidate => candidate.id === item.behaviorId));
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const behaviorName = !behavior || (hidePrivate && behavior.private) ? 'A log' : behavior.name;
  const color = getStockColor(stock);
  const lowAmount = getLowAmount(stock);
  const byDays = item.behaviorId != null;
  const about = [showName && item.name, item.place, formatStockAmount(stock)].filter(Boolean).join(' · ');

  return (
    <View style={styles.content}>
      <View style={styles.hero}>
        <IconTile
          value={item.emoji}
          fallback="📦"
          size={72}
          radius={20}
          emojiSize={40}
          style={styles.tile}
        />
        <View style={styles.heroTexts}>
          <Text
            style={[styles.left, low && { color }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {days != null && left > 0 ? `${formatStock(stock)} left` : formatStock(stock)}
          </Text>
          <Text
            style={styles.about}
            numberOfLines={2}
          >
            {about}
          </Text>
        </View>
        {right}
      </View>
      {byDays && (
        <LevelBar
          ratio={left / item.full}
          tick={lowAmount != null ? lowAmount / item.full : undefined}
          color={color}
        />
      )}
      <View style={styles.buttons}>
        <Button
          variant="primary"
          style={styles.button}
          onPress={onRestock}
        >
          <Text
            style={styles.primaryText}
            numberOfLines={1}
          >
            Restock
          </Text>
        </Button>
        <Button
          style={styles.button}
          onPress={onCount}
        >
          <Text
            style={styles.secondaryText}
            numberOfLines={1}
          >
            Correct amount
          </Text>
        </Button>
      </View>
      <StockChart stock={stock} />
      <View style={styles.box}>
        <View style={styles.row}>
          {byDays && (
            <AppIcon
              value={behaviorName === 'A log' ? '⏱️' : behavior?.icon || '⏱️'}
              size={16}
            />
          )}
          <Text
            style={styles.label}
            numberOfLines={1}
          >
            {byDays ? `${behaviorName} uses` : 'Not used by a behavior'}
          </Text>
          {byDays && (
            <Stepper
              label="each log uses"
              value={`${formatAmount(item.perLog)} ${item.unit}`}
              onStep={direction => updateItem(item.id, { perLog: stepAmount(item.perLog, direction) })}
              atMin={item.perLog <= 0.25}
            />
          )}
        </View>
        <View style={[styles.row, styles.divider]}>
          <Text style={styles.label}>Low at</Text>
          <Stepper
            label="low at"
            value={`${formatAmount(item.lowAt)} ${byDays ? (item.lowAt === 1 ? 'day' : 'days') : 'left'}`}
            onStep={direction => updateItem(item.id, { lowAt: Math.max(0, item.lowAt + direction) })}
            atMin={item.lowAt <= 0}
          />
        </View>
        <View style={[styles.row, styles.divider]}>
          <Text
            style={styles.label}
            numberOfLines={1}
          >
            Add a Buy task when low
          </Text>
          <CueToggle
            value={item.buyTask}
            onValueChange={buyTask => updateItem(item.id, { buyTask })}
            accessibilityLabel="Add a Buy task when low"
          />
        </View>
      </View>
      <StockHistory
        key={item.id}
        stock={stock}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  tile: { backgroundColor: Colors.bg.card },
  heroTexts: { flex: 1 },
  left: { color: Colors.text.primary, fontSize: 30, fontWeight: '700', letterSpacing: -0.5 },
  about: { color: Colors.text.light, fontSize: 14 },
  buttons: { flexDirection: 'row', gap: 8 },
  button: { flex: 1, height: 44, borderRadius: 12, justifyContent: 'center', paddingVertical: 0, paddingHorizontal: 8 },
  primaryText: { color: Colors.bg.black, fontSize: 14, fontWeight: '700' },
  secondaryText: { color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
  box: { backgroundColor: Colors.bg.card, borderRadius: 14, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56 },
  divider: { borderTopWidth: 1, borderTopColor: Colors.bg.input },
  label: { flex: 1, color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
});
