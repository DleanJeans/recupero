import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { PartButtonLabel } from '../../../components/parts/part-button-label';
import { MEET_STEPS, SELF_COLOR } from '../../../data/parts-guide';
import { Colors } from '../../../utils/colors';

interface MeetHeaderProps {
  step: number;
  /** The first question closes the exercise instead of going back a question. */
  closes: boolean;
  onBack: () => void;
  onPause: () => void;
}

/** Back, how far along it is, and Pause. */
export function MeetHeader({ step, closes, onBack, onPause }: MeetHeaderProps) {
  return (
    <View style={styles.header}>
      <Button
        variant="icon"
        onPress={onBack}
        accessibilityLabel={closes ? 'Close' : 'Back'}
      >
        <Ionicons
          name={closes ? 'close' : 'chevron-back'}
          size={26}
          color={Colors.text.primary}
        />
      </Button>
      <View
        style={styles.bars}
        accessible
        accessibilityLabel={`Question ${step + 1} of ${MEET_STEPS.length}`}
      >
        {MEET_STEPS.map((name, index) => (
          <View
            key={name}
            style={[styles.bar, index <= step && styles.on]}
          />
        ))}
      </View>
      <Button
        variant="icon"
        style={styles.pause}
        onPress={onPause}
        accessibilityLabel="Pause"
      >
        <PartButtonLabel label="Pause">
          <Ionicons
            name="pause"
            size={17}
            color={Colors.text.primary}
          />
        </PartButtonLabel>
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 56, paddingHorizontal: 8 },
  bars: { flex: 1, flexDirection: 'row', gap: 5 },
  bar: { flex: 1, height: 5, borderRadius: 3, backgroundColor: '#3a3a3a' },
  on: { backgroundColor: SELF_COLOR },
  pause: { paddingHorizontal: 10 },
});
