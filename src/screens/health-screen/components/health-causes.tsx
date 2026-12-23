import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type { HealthCause } from '../../../types/health-bar';
import { Colors } from '../../../utils/colors';
import { formatHp, getHealthCauseLabel } from '../../../utils/health-text-utils';

/** Today's gains and losses by cause, each with a bar next to the biggest one. */
export function HealthCauses({ causes }: { causes: HealthCause[] }) {
  const max = Math.max(1, ...causes.map(cause => Math.abs(cause.amount)));
  return (
    <View style={styles.card}>
      {causes.length === 0 ? <Text style={styles.empty}>Nothing has moved it yet today.</Text> : null}
      {causes.map(cause => {
        const color = cause.amount > 0 ? Colors.type.desirable : Colors.type.undesirable;
        return (
          <View
            key={cause.key}
            style={styles.row}
          >
            <Text
              style={styles.label}
              numberOfLines={1}
            >
              {getHealthCauseLabel(cause)}
            </Text>
            <View style={styles.track}>
              <View
                style={[styles.fill, { width: `${(Math.abs(cause.amount) / max) * 100}%`, backgroundColor: color }]}
              />
            </View>
            <Text
              style={[styles.value, { color }]}
              numberOfLines={1}
            >
              {formatHp(cause.amount)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  empty: { color: Colors.text.faint, fontSize: 13, paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  label: { width: 142, color: Colors.text.secondary, fontSize: 13 },
  track: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: Colors.bg.darker },
  fill: { height: '100%', borderRadius: 4 },
  value: { minWidth: 44, flexShrink: 0, textAlign: 'right', fontSize: 13, fontWeight: '700' },
});
