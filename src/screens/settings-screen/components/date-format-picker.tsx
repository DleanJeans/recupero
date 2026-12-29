import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import type { DateFormat } from '../../../store/settings-store';
import { useSettingsStore } from '../../../store/settings-store';
import { Colors } from '../../../utils/colors';
import { formatBirthdayInput, getDateLocale, toBirthday } from '../../../utils/people-utils';

const FORMAT_OPTIONS: { value: DateFormat; label: string }[] = [
  { value: 'auto', label: "Phone's own" },
  { value: 'dmy', label: 'Day first' },
  { value: 'mdy', label: 'Month first' },
  { value: 'ymd', label: 'Year first' },
];

export function DateFormatPicker() {
  const dateFormat = useSettingsStore(state => state.dateFormat);
  const setDateFormat = useSettingsStore(state => state.setDateFormat);
  const today = toBirthday(new Date());

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>DATE FORMAT</Text>
      <View style={styles.optionsGrid}>
        {FORMAT_OPTIONS.map(option => {
          const isSelected = dateFormat === option.value;
          return (
            <Button
              key={option.value}
              variant="ghost"
              active={isSelected}
              onPress={() => setDateFormat(option.value)}
              style={[styles.optionCard, isSelected && styles.optionCardSelected]}
            >
              <Text
                style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}
                numberOfLines={1}
              >
                {option.label}
              </Text>
              <Text
                style={[styles.optionDescription, isSelected && styles.optionDescriptionSelected]}
                numberOfLines={1}
              >
                {formatBirthdayInput(today, getDateLocale(option.value))}
              </Text>
            </Button>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24, marginHorizontal: 16 },
  sectionTitle: {
    color: Colors.text.faint,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginLeft: 4,
  },
  optionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  // Two to a row
  optionCard: { flexGrow: 1, flexBasis: '45%', paddingVertical: 16, borderWidth: 1.5, borderColor: Colors.bg.card },
  optionCardSelected: { borderColor: Colors.text.primary, backgroundColor: Colors.bg.input },
  optionLabel: { color: Colors.text.muted, fontSize: 16, fontWeight: '600', marginBottom: 4 },
  optionLabelSelected: { color: Colors.text.primary },
  optionDescription: { color: Colors.text.dim, fontSize: 20, fontWeight: '300' },
  optionDescriptionSelected: { color: Colors.text.secondary },
});
