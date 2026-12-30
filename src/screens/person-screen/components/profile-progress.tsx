import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { PROFILE_ITEM_LABELS, type ProfileItem, type ProfileProgressCount } from '../../../utils/profile-progress';

interface ProfileProgressProps {
  progress: ProfileProgressCount;
  /** Jumps to the field of a missing detail. */
  onFill: (item: ProfileItem) => void;
}

/** How filled this profile is, with a button for each detail still missing. */
export function ProfileProgress({ progress, onFill }: ProfileProgressProps) {
  const { done, total, missing } = progress;
  const percent = Math.round((done / total) * 100);
  const full = missing.length === 0;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text
          style={styles.title}
          numberOfLines={1}
        >
          {`Profile ${done} of ${total}`}
        </Text>
        <Text style={[styles.percent, full && styles.full]}>{full ? 'All filled in 🎉' : `${percent}%`}</Text>
      </View>
      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: total, now: done }}
      >
        <View style={[styles.fill, { width: `${percent}%` }, full && styles.fillFull]} />
      </View>
      {!full && (
        <View style={styles.missing}>
          {missing.map(item => (
            <Pressable
              key={item}
              style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
              onPress={() => onFill(item)}
              accessibilityRole="button"
              accessibilityLabel={`Add ${PROFILE_ITEM_LABELS[item]}`}
            >
              <Text style={styles.chipText}>{`+ ${PROFILE_ITEM_LABELS[item]}`}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.bg.card, borderRadius: 12, padding: 12, gap: 8 },
  head: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, color: Colors.text.primary, fontSize: 13, fontWeight: '700' },
  percent: { color: Colors.text.muted, fontSize: 13, fontWeight: '700' },
  full: { color: Colors.type.desirable },
  track: { height: 8, borderRadius: 4, backgroundColor: Colors.bg.input, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: Colors.type.neutral },
  fillFull: { backgroundColor: Colors.type.desirable },
  missing: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { backgroundColor: Colors.bg.input, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  chipText: { color: Colors.text.secondary, fontSize: 12, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
