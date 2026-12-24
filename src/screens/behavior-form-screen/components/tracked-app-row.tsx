import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface TrackedAppRowProps {
  /** Where the app runs, e.g. "Phone" */
  place: string;
  /** The picked app's name; undefined when none is picked */
  label: string | undefined;
  /** Leave out where an app can't be picked (the phone's app, on the web) */
  onChange?: () => void;
  /** Leave out to hide the remove button */
  onRemove?: () => void;
}

/** One line of "Auto-track app usage": the phone's or the Mac's app, with buttons to pick another or none. */
export function TrackedAppRow({ place, label, onChange, onRemove }: TrackedAppRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text
          style={[styles.label, !label && styles.placeholder]}
          numberOfLines={1}
        >
          {label ?? 'No app selected'}
        </Text>
        <Text
          style={styles.place}
          numberOfLines={1}
        >
          {place}
        </Text>
      </View>
      {label && onRemove && (
        <Button
          variant="icon"
          onPress={onRemove}
          accessibilityLabel={`Stop tracking ${label} on the ${place}`}
        >
          <Ionicons
            name="close"
            size={20}
            color={Colors.text.muted}
          />
        </Button>
      )}
      {onChange && (
        <Button
          size="sm"
          onPress={onChange}
        >
          {label ? 'Change' : 'Choose app'}
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  text: {
    flex: 1,
  },
  label: {
    color: Colors.text.primary,
    fontSize: 15,
  },
  placeholder: {
    color: Colors.text.faint,
  },
  place: {
    color: Colors.text.muted,
    fontSize: 12,
  },
});
