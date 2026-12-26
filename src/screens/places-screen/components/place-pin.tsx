import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import type { PlacesMapPin } from '../types';

export const PIN_WIDTH = 120;
/** Room under the circle for the name and value lines. */
export const PIN_LABEL_HEIGHT = 36;

/** A place on the map: its icon in a ring, with the name and time under it. */
export function PlacePin({ pin }: { pin: PlacesMapPin }) {
  const grouped = pin.count > 1;
  const ring = pin.selected ? 4 : 2;
  return (
    // Kept as one native view, so the marker can take a picture of the whole pin
    <View
      style={[styles.pin, { height: pin.size + PIN_LABEL_HEIGHT }]}
      collapsable={false}
    >
      <View
        style={[
          styles.bubble,
          {
            width: pin.size,
            height: pin.size,
            borderRadius: pin.size / 2,
            borderWidth: ring,
            borderColor: pin.color,
          },
          grouped && styles.group,
        ]}
      >
        {grouped ? (
          <Text style={styles.count}>{pin.count}</Text>
        ) : (
          <AppIcon
            value={pin.icon}
            size={Math.round(pin.size * 0.48)}
            boxSize={Math.round(pin.size * 0.62)}
          />
        )}
      </View>
      <Text
        style={styles.name}
        numberOfLines={1}
      >
        {grouped ? `${pin.count} places` : pin.name}
      </Text>
      {!grouped && pin.value ? (
        <Text
          style={styles.value}
          numberOfLines={1}
        >
          {pin.value}
        </Text>
      ) : null}
    </View>
  );
}

const shadow = { textShadowColor: '#0c131a', textShadowRadius: 4, textShadowOffset: { width: 0, height: 0 } };

const styles = StyleSheet.create({
  pin: { width: PIN_WIDTH, alignItems: 'center' },
  bubble: { alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bg.card },
  group: { backgroundColor: Colors.cue.location },
  count: { color: '#0c1a26', fontSize: 16, fontWeight: '800' },
  name: { marginTop: 2, color: Colors.text.primary, fontSize: 12, lineHeight: 15, fontWeight: '700', ...shadow },
  value: { color: '#9fd0fb', fontSize: 12, lineHeight: 15, fontWeight: '700', ...shadow },
});
