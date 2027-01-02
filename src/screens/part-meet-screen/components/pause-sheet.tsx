import React from 'react';
import { StyleSheet } from 'react-native';
import { OptionCard } from '../../../components/parts/option-card';
import { SheetDialog } from '../../../components/sheet-dialog';
import { Text } from '../../../components/text';
import { PART_TEXT } from '../../../utils/part-styles';

interface PauseSheetProps {
  onKeepGoing: () => void;
  onStop: () => void;
  onTooMuch: () => void;
}

/** On every question: a break, a stop, or a way out when it gets heavy. */
export function PauseSheet({ onKeepGoing, onStop, onTooMuch }: PauseSheetProps) {
  return (
    <SheetDialog
      title="Paused"
      onClose={onKeepGoing}
    >
      <Text style={styles.text}>Your answers so far are kept.</Text>
      <OptionCard
        icon="play-circle"
        label="Keep going"
        raised
        onPress={onKeepGoing}
      />
      <OptionCard
        icon="bookmark"
        label="Stop here, carry on later"
        hint="You’ll find it at the bottom of your map"
        raised
        onPress={onStop}
      />
      <OptionCard
        icon="hand-left"
        label="This is too much right now"
        hint="Leave the exercise and settle first"
        raised
        onPress={onTooMuch}
      />
    </SheetDialog>
  );
}

const styles = StyleSheet.create({ text: { color: PART_TEXT, fontSize: 15, lineHeight: 21 } });
