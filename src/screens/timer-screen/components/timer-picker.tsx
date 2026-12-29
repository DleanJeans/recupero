import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import type { BehaviorEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { BehaviorSelector } from '../../task-screen/components/behavior-selector';

interface TimerPickerProps {
  behaviors: BehaviorEntry[];
  behaviorQuery: string;
  selectedBehaviorId: string | undefined;
  /** Tiles per row (wide windows); 1 is the phone's list. */
  columns?: number;
  onBehaviorQueryChange: (query: string) => void;
  onBehaviorSelect: (behaviorId: string | undefined) => void;
  onContinue: () => void;
  onAddNewTimedBehavior: () => void;
}

export function TimerPicker({
  behaviors,
  behaviorQuery,
  selectedBehaviorId,
  columns = 1,
  onBehaviorQueryChange,
  onBehaviorSelect,
  onContinue,
  onAddNewTimedBehavior,
}: TimerPickerProps) {
  return (
    <View style={[styles.container, columns > 1 ? styles.containerGrid : styles.containerList]}>
      <BehaviorSelector
        behaviors={behaviors}
        selectedBehaviorId={selectedBehaviorId}
        query={behaviorQuery}
        showAllWhenEmpty
        emptyMessage={"No Timed behaviors available.\nTurn on Track duration\nin a behavior's settings to use it here."}
        onQueryChange={onBehaviorQueryChange}
        onSelect={onBehaviorSelect}
        appearance="timer"
        columns={columns}
      />

      <View style={[styles.actions, columns > 1 && styles.actionsRow]}>
        {behaviors.length > 0 && (
          <Button
            variant="primary"
            onPress={onContinue}
            disabled={selectedBehaviorId == null}
            style={[styles.continueButton, columns > 1 && styles.rowButton]}
          >
            Continue
          </Button>
        )}
        <Button
          variant="secondary"
          onPress={onAddNewTimedBehavior}
          style={[styles.addButton, columns > 1 && styles.rowButton]}
        >
          + Add new timed behavior
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Wide windows: the buttons sit side by side under the grid instead of stretching across the window.
  actionsRow: { flexDirection: 'row-reverse', justifyContent: 'flex-start', marginTop: 0 },
  rowButton: { width: 260 },
  container: {
    gap: 16,
  },
  containerGrid: { flex: 1 },
  // Sized by its content, then stretched: the list fills the screen and other timers follow below.
  containerList: { flexGrow: 1 },
  actions: {
    gap: 10,
    marginTop: 'auto',
  },
  continueButton: {
    minHeight: 56,
    borderRadius: 15,
    justifyContent: 'center',
    paddingVertical: 0,
    width: '100%',
  },
  addButton: {
    minHeight: 52,
    borderRadius: 14,
    width: '100%',
    backgroundColor: Colors.bg.input,
    justifyContent: 'center',
    paddingVertical: 0,
  },
});
