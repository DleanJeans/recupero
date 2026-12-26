import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Colors } from '../../../utils/colors';

export interface MapButton {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
}

/** Round buttons stacked on the map's right edge. */
export function MapButtons({ buttons, bottom }: { buttons: MapButton[]; bottom: number }) {
  return (
    <View
      style={[styles.column, { bottom }]}
      pointerEvents="box-none"
    >
      {buttons.map(button => (
        <Button
          key={button.label}
          variant="icon"
          onPress={button.onPress}
          accessibilityLabel={button.label}
          style={styles.button}
        >
          <Ionicons
            name={button.icon}
            size={22}
            color={Colors.cue.location}
          />
        </Button>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { position: 'absolute', right: 12, gap: 10 },
  button: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    backgroundColor: Colors.bg.card,
    elevation: 4,
  },
});
