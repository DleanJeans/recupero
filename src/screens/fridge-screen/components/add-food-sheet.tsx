import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AmountStepper } from '../../../components/amount-stepper';
import { Button } from '../../../components/button';
import { MacroNumbers } from '../../../components/macro-numbers';
import { SegmentedControl } from '../../../components/segmented-control';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useFridgeUiStore } from '../../../store/fridge-ui-store';
import type { BehaviorEntry, FoodPlace } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import {
  FOOD_PLACES,
  formatFoodAmount,
  getDaysLeft,
  getPlaceDays,
  getUseBy,
  setStockAmount,
} from '../../../utils/fridge-utils';
import { getMacroFields, sumFoodTotals } from '../../../utils/meal-utils';
import {
  getBehaviorAmountField,
  getBehaviorMetadataFields,
  getMetadataRateBasis,
} from '../../../utils/metadata-calculation-utils';
import { getAmountStep } from './food-sheet';
import { FoodSheetFrame } from './food-sheet-frame';

interface AddFoodSheetProps {
  behavior: BehaviorEntry;
  /** What is already at home; the new amount is added to it. */
  left: number;
  onClose: () => void;
}

/** How much of a food to put away, where, and for how long it keeps. */
export function AddFoodSheet({ behavior, left, onClose }: AddFoodSheetProps) {
  const behaviors = useBehaviorStore(state => state.behaviors);
  const categories = useBehaviorStore(state => state.categories);
  const setFoodStock = useBehaviorStore(state => state.setFoodStock);
  const showToast = useFridgeUiStore(state => state.showToast);
  const { stock } = behavior;
  const amountField = getBehaviorAmountField(behavior, getBehaviorMetadataFields(behavior, categories));
  const unit = amountField?.unit ?? '';
  const [amount, setAmount] = useState(
    () =>
      (stock?.full || (amountField && behavior.defaultMetadata?.[amountField.key])) ?? getMetadataRateBasis(behavior),
  );
  const [place, setPlace] = useState<FoodPlace>(stock?.place ?? 'fridge');
  /** Undefined follows the place until a number is set. */
  const [ownDays, setOwnDays] = useState(stock?.shelfDays);
  const days = ownDays ?? getPlaceDays(place);

  const save = () => {
    const now = Date.now();
    const useBy = getUseBy(days, now);
    const total = left + amount;
    setFoodStock(
      behavior.id,
      setStockAmount(
        { ...behavior, stock: stock ? { ...stock, full: total } : undefined },
        total,
        {
          full: total,
          place,
          // Older food of the same kind keeps its earlier day
          useBy: left > 0 && stock?.useBy != null ? Math.min(stock.useBy, useBy) : useBy,
          shelfDays: days,
        },
        now,
        behaviors,
      ),
    );
    const label = FOOD_PLACES.find(item => item.id === place)?.label.toLowerCase();
    showToast({ text: `${behavior.name} put in the ${label}`, undo: () => setFoodStock(behavior.id, stock) });
    onClose();
  };

  return (
    <FoodSheetFrame
      title={behavior.name}
      subtitle={
        left > 0
          ? `${formatFoodAmount(left, unit)} already at home${
              stock?.useBy != null ? `, ${Math.max(0, getDaysLeft(stock.useBy, Date.now()))} days left` : ''
            }`
          : 'None at home'
      }
      behavior={behavior}
      onClose={onClose}
    >
      <View style={styles.card}>
        <MacroNumbers
          fields={getMacroFields([behavior], categories)}
          totals={sumFoodTotals([{ behavior, amount }], categories)}
        />
      </View>
      <AmountStepper
        label="Amount"
        value={amount}
        unit={unit}
        step={getAmountStep(amount)}
        onChange={setAmount}
      />
      <AmountStepper
        label="Use within"
        value={days}
        unit={days === 1 ? 'day' : 'days'}
        step={1}
        onChange={value => setOwnDays(Math.round(value))}
      />
      <SegmentedControl
        options={FOOD_PLACES}
        value={place}
        onChange={next => {
          setPlace(next);
          if (next !== place) setOwnDays(next === stock?.place ? stock.shelfDays : undefined);
        }}
      />
      <Button
        variant="primary"
        disabled={amount <= 0}
        onPress={save}
      >
        Put away
      </Button>
    </FoodSheetFrame>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.bg.darker, borderRadius: 14, padding: 12 },
});
