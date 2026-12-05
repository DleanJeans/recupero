import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type { MetadataField } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { roundTo2 } from '../../../utils/number-utils';
import { BatchTotalsCard } from './batch-totals-card';

interface MacroSummaryProps {
  fields: MetadataField[];
  totals: Record<string, number>;
  rates: Record<string, number>;
  portion: Record<string, number>;
  rateBasisLabel: string;
  portionLabel?: string;
}

/** The first four macros per rate basis as big numbers; "All macros" opens the full table. */
export function MacroSummary({ fields, totals, rates, portion, rateBasisLabel, portionLabel }: MacroSummaryProps) {
  const [all, setAll] = useState(false);
  const shown = fields.filter(field => totals[field.key] != null);
  if (shown.length === 0)
    return <Text style={styles.empty}>Weigh the ingredients and the cooked food to see macros.</Text>;
  return (
    <View>
      <View style={styles.numbers}>
        {shown.slice(0, 4).map(field => (
          <View
            key={field.key}
            style={styles.number}
          >
            <Text
              style={styles.value}
              numberOfLines={1}
            >
              {String(roundTo2(rates[field.key] ?? 0))}
            </Text>
            <Text
              style={styles.label}
              numberOfLines={1}
            >
              {field.unit === 'kcal' ? 'kcal' : `${field.label}${field.unit ? ` ${field.unit}` : ''}`}
            </Text>
          </View>
        ))}
      </View>
      <View style={styles.footer}>
        <Text
          style={styles.basis}
          numberOfLines={1}
        >
          {rateBasisLabel}
        </Text>
        <Pressable
          onPress={() => setAll(current => !current)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityState={{ expanded: all }}
        >
          <Text style={styles.link}>{all ? 'Fewer ▴' : 'All macros ▾'}</Text>
        </Pressable>
      </View>
      {all && (
        <BatchTotalsCard
          fields={fields}
          totals={totals}
          rates={rates}
          portion={portion}
          rateBasisLabel={rateBasisLabel}
          portionLabel={portionLabel}
          bare
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  numbers: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 12 },
  number: { alignItems: 'center', flex: 1 },
  value: { color: Colors.text.primary, fontSize: 17, fontWeight: '700' },
  label: { color: Colors.text.muted, fontSize: 11 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10 },
  basis: { color: Colors.text.muted, fontSize: 11 },
  link: { color: '#4ade80', fontSize: 12, fontWeight: '600' },
  empty: { color: Colors.text.faint, fontSize: 13, padding: 12 },
});
