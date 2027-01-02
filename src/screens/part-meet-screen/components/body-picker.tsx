import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BodyFigure } from '../../../components/parts/body-figure';
import { BODY_HEIGHT, BODY_SPOTS, BODY_WIDTH, SELF_COLOR } from '../../../data/parts-guide';
import type { BodySpot } from '../../../types/part';

interface BodyPickerProps {
  height: number;
  value?: BodySpot;
  onChange: (spot: BodySpot | undefined) => void;
}

/** A body with a circle on each spot to tap. */
export function BodyPicker({ height, value, onChange }: BodyPickerProps) {
  const scale = height / BODY_HEIGHT;
  const spotSize = height < 300 ? 30 : 36;
  return (
    <View style={[styles.body, { width: BODY_WIDTH * scale, height }]}>
      <BodyFigure height={height} />
      {BODY_SPOTS.map(({ id, label, x, y }) => {
        const on = id === value;
        return (
          <Pressable
            key={id}
            style={[
              styles.spot,
              on && styles.on,
              {
                width: spotSize,
                height: spotSize,
                borderRadius: spotSize / 2,
                left: x * scale - spotSize / 2,
                top: y * scale - spotSize / 2,
              },
            ]}
            hitSlop={4}
            onPress={() => onChange(on ? undefined : id)}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: on }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { alignSelf: 'center' },
  spot: { position: 'absolute', borderWidth: 2, borderStyle: 'dashed', borderColor: '#888', backgroundColor: '#0003' },
  on: { borderStyle: 'solid', borderColor: '#fff', backgroundColor: SELF_COLOR },
});
