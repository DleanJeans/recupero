import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { AmountStepper } from '../../../components/amount-stepper';
import { Button } from '../../../components/button';
import { MacroNumbers } from '../../../components/macro-numbers';
import { SegmentedControl } from '../../../components/segmented-control';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useFridgeUiStore } from '../../../store/fridge-ui-store';
import type { FoodPlace, FoodStock } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { confirmFinishBatch } from '../../../utils/finish-batch';
import { addToShoppingList } from '../../../utils/food-shopping';
import {
  FOOD_PLACES,
  type FridgeItem,
  formatFoodAmount,
  formatUseBy,
  getDaysLeft,
  getPlaceDays,
  getUseBy,
  isUseSoon,
  setStockAmount,
} from '../../../utils/fridge-utils';
import { getSuggestedPortionAmount, stripBatchNameDate } from '../../../utils/meal-batch-utils';
import { buildFoodLogMetadata, getMacroFields, sumFoodTotals } from '../../../utils/meal-utils';
import { FoodSheetFrame } from './food-sheet-frame';

interface FoodSheetProps {
  item: FridgeItem;
  now: number;
  onClose: () => void;
  /** Opens "Weigh the leftover" for a cooked batch. */
  onWeigh: () => void;
}

/** Small countable amounts go one by one, weights by 25. */
export function getAmountStep(full: number): number {
  return full <= 30 ? 1 : 25;
}

/** One food at home: eat some, correct what is left, change its date or place, or throw it away. */
export function FoodSheet({ item, now, onClose, onWeigh }: FoodSheetProps) {
  const { behavior, left, full, unit, pot } = item;
  const behaviors = useBehaviorStore(state => state.behaviors);
  const categories = useBehaviorStore(state => state.categories);
  const { logBehavior, removeLog, setFoodStock, setLogBatchPortion } = useBehaviorStore.getState();
  const { showToast } = useFridgeUiStore.getState();
  const step = getAmountStep(full);
  const [eating, setEating] = useState(() =>
    Math.min(left, (pot && getSuggestedPortionAmount(full, behavior.batch?.plannedPortions)) || (step === 1 ? 1 : 100)),
  );
  const eat = Math.min(eating, left);
  const name = pot ? stripBatchNameDate(behavior.name) : behavior.name;
  const fields = getMacroFields([behavior], categories);
  const eatTotals = sumFoodTotals([{ behavior, amount: eat }], categories);
  const firstField = fields[0];

  const patchStock = (changes: Partial<FoodStock>) =>
    setFoodStock(behavior.id, {
      ...(behavior.stock ?? { amount: 0, full: 0, asOf: Date.now(), place: item.place }),
      ...changes,
    });

  const log = (amount: number, portionId?: string) => {
    const logId = logBehavior(behavior.id, Date.now(), buildFoodLogMetadata(behavior, categories, amount));
    if (portionId) setLogBatchPortion(behavior.id, logId, portionId);
    showToast({
      text: `Logged ${formatFoodAmount(amount, unit)} of ${name}`,
      undo: () => removeLog(behavior.id, logId),
    });
    onClose();
  };

  const changePlace = (place: FoodPlace) => {
    // Freezing gives it more time; nothing else changes the day that was set.
    const thaw = place === 'freezer' && item.place !== 'freezer';
    patchStock({ place, ...(thaw ? { useBy: getUseBy(getPlaceDays('freezer'), Date.now()) } : {}) });
  };

  const throwAway = () => {
    onClose();
    if (pot) {
      confirmFinishBatch(behavior);
      return;
    }
    const before = behavior.stock;
    setFoodStock(behavior.id, setStockAmount(behavior, 0, {}, Date.now(), behaviors));
    showToast({
      text: `${name} thrown away, nothing logged`,
      undo: () => setFoodStock(behavior.id, before),
    });
  };

  const openPortions = pot?.portions ?? [];
  const dayCount = item.useBy != null ? Math.max(0, getDaysLeft(item.useBy, now)) : getPlaceDays(item.place);
  const cooked = pot
    ? `Cooked ${new Date(pot.cookedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
    : '';

  return (
    <FoodSheetFrame
      title={name}
      subtitle={[cooked, item.useBy != null ? formatUseBy(item.useBy, now) : ''].filter(Boolean).join(', ')}
      warn={isUseSoon(item, now)}
      behavior={behavior}
      onClose={onClose}
    >
      <View style={styles.card}>
        <MacroNumbers
          fields={fields}
          totals={sumFoodTotals([{ behavior, amount: left }], categories)}
        />
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${full > 0 ? Math.min(100, (left / full) * 100) : 0}%` }]} />
        </View>
        <Text style={styles.left}>{`${formatFoodAmount(left, '')} of ${formatFoodAmount(full, unit)} left`}</Text>
      </View>

      {openPortions.length > 0 ? (
        <View style={styles.portions}>
          {openPortions.map(portion => (
            <Pressable
              key={portion.id}
              style={({ pressed }) => [styles.portion, portion.eaten && styles.eaten, pressed && styles.pressed]}
              disabled={portion.eaten}
              onPress={() => log(portion.amount, portion.id)}
              accessibilityRole="button"
              accessibilityLabel={`${portion.eaten ? 'Eaten' : 'Log'} ${formatFoodAmount(portion.amount, unit)}`}
            >
              <Text
                style={[styles.portionAmount, portion.eaten && styles.eatenText]}
                numberOfLines={1}
              >
                {formatFoodAmount(portion.amount, unit)}
              </Text>
              <Text style={[styles.portionHint, portion.eaten && styles.eatenText]}>
                {portion.eaten ? 'eaten' : 'log'}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <>
          <AmountStepper
            label="Eat now"
            value={eat}
            unit={unit}
            step={step}
            max={left}
            onChange={setEating}
          />
          <Button
            variant="primary"
            disabled={eat <= 0}
            onPress={() => log(eat)}
          >
            {`Log ${formatFoodAmount(eat, unit)}${firstField ? `, ${Math.round(eatTotals[firstField.key] ?? 0)} ${firstField.unit || firstField.label}` : ''}`}
          </Button>
        </>
      )}

      {pot ? null : (
        <AmountStepper
          label="Really left"
          value={left}
          unit={unit}
          step={step}
          onChange={amount => setFoodStock(behavior.id, setStockAmount(behavior, amount, {}, Date.now(), behaviors))}
        />
      )}
      <AmountStepper
        label="Use within"
        value={dayCount}
        unit={dayCount === 1 ? 'day' : 'days'}
        step={1}
        onChange={days =>
          patchStock({ useBy: getUseBy(Math.round(days), Date.now()), ...(pot ? {} : { shelfDays: Math.round(days) }) })
        }
      />
      <SegmentedControl
        options={FOOD_PLACES}
        value={item.place}
        onChange={changePlace}
      />
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Count in days of food</Text>
        <Switch
          value={item.counted}
          onValueChange={counted => patchStock({ uncounted: counted ? undefined : true })}
          trackColor={{ true: Colors.status.success, false: Colors.border.light }}
          thumbColor={Colors.text.white}
          accessibilityLabel="Count in days of food"
        />
      </View>
      <View style={styles.actions}>
        <Button
          style={styles.action}
          onPress={throwAway}
        >
          {pot ? 'Finish batch' : 'Throw away'}
        </Button>
        <Button
          style={styles.action}
          onPress={() => {
            if (pot) onWeigh();
            else {
              showToast({ text: addToShoppingList([behavior.name]) });
              onClose();
            }
          }}
        >
          {pot ? 'Weigh leftover' : 'Buy again'}
        </Button>
      </View>
    </FoodSheetFrame>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.bg.darker, borderRadius: 14, padding: 12 },
  track: { height: 8, borderRadius: 4, marginTop: 12, backgroundColor: Colors.bg.elevated, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4, backgroundColor: Colors.type.desirable },
  left: { color: Colors.text.muted, fontSize: 13, marginTop: 6 },
  portions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  portion: {
    flexGrow: 1,
    flexBasis: '22%',
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border.light,
  },
  eaten: { backgroundColor: '#1f3d2b', borderColor: '#2f6b45' },
  eatenText: { color: Colors.type.desirable, textDecorationLine: 'line-through' },
  pressed: { opacity: 0.7 },
  portionAmount: { color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
  portionHint: { color: Colors.text.muted, fontSize: 12 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  switchLabel: { flex: 1, color: Colors.text.secondary, fontSize: 15 },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1 },
});
