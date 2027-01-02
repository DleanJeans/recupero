import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { PART_ROLES } from '../../data/parts-guide';
import { useTodayStr } from '../../hooks/use-today-str';
import { usePartsStore } from '../../store/parts-store';
import type { Part } from '../../types/part';
import { Colors } from '../../utils/colors';
import { getPartDays } from '../../utils/part-utils';

interface PartDaysProps {
  part: Part;
}

/** The last 14 days, today at the right, with the ones it showed up on filled in. */
export function PartDays({ part }: PartDaysProps) {
  const days = usePartsStore(state => state.days);
  const today = useTodayStr();
  const seen = useMemo(() => getPartDays(days, part.id, today), [days, part.id, today]);
  return (
    <View
      style={styles.days}
      accessible
      accessibilityLabel={`${seen.filter(Boolean).length} of the last 14 days`}
    >
      {seen.map((on, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: days are positional
        <View
          key={index}
          style={[styles.day, on && { backgroundColor: PART_ROLES[part.role].color }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: 'row', gap: 4, marginTop: 6, marginBottom: 2 },
  day: { flex: 1, height: 22, borderRadius: 5, backgroundColor: Colors.bg.elevated },
});
