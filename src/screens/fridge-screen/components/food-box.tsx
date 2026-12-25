import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BehaviorIcon } from '../../../components/behavior-icon';
import type { BehaviorEntry } from '../../../types/behavior';

interface FoodBoxProps {
  behavior: BehaviorEntry;
  /** Share of the batch left, 0-1. */
  share: number;
}

/** A glass food box holding a cooked batch, filled to what is left. */
export function FoodBox({ behavior, share }: FoodBoxProps) {
  return (
    <View style={styles.box}>
      <View style={styles.lid} />
      <View style={styles.glass}>
        <View style={[styles.food, { height: `${Math.max(8, Math.min(1, share) * 100)}%` }]} />
        <BehaviorIcon
          behavior={behavior}
          size={20}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: 96, height: 46, alignItems: 'center' },
  lid: {
    width: 96,
    height: 8,
    borderRadius: 3,
    backgroundColor: '#5f94c9',
    borderTopWidth: 2,
    borderTopColor: '#8fb6dc',
  },
  glass: {
    flex: 1,
    width: 86,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#dff3fa33',
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: '#e8f7fc66',
    borderBottomLeftRadius: 9,
    borderBottomRightRadius: 9,
    overflow: 'hidden',
  },
  food: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#c98d42',
    borderTopWidth: 2,
    borderTopColor: '#e5b877',
  },
});
