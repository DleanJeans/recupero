import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { Identity } from '../../types/identity';
import { AppIcon } from '../app-icon';

interface Props {
  identities: readonly Identity[];
  size?: number;
  /** Most icons to draw; the rest is left out. */
  max?: number;
}

/** The icons of the identities something votes for, side by side. */
export function IdentityIcons({ identities, size = 13, max = 3 }: Props) {
  if (identities.length === 0) return null;
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`Votes for: ${identities.map(({ text }) => text).join(', ')}`}
    >
      {identities.slice(0, max).map(identity => (
        <AppIcon
          key={identity.id}
          value={identity.icon}
          size={size}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 2, flexShrink: 0 },
});
