import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { IconTile } from '../../../components/icon-tile';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface PlaceListRowProps {
  icon: string;
  name: string;
  detail: string;
  /** Right-hand text, e.g. time there this week. */
  value: string;
  isHome: boolean;
  here: boolean;
  onPress: () => void;
}

export function PlaceListRow({ icon, name, detail, value, isHome, here, onPress }: PlaceListRowProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.row, here && styles.here, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${isHome ? 'Home, ' : ''}${name}, ${detail}`}
    >
      <IconTile
        value={icon}
        size={40}
        radius={12}
        emojiSize={21}
      />
      <View style={styles.copy}>
        <View style={styles.nameRow}>
          <Text
            style={styles.name}
            numberOfLines={1}
          >
            {name}
          </Text>
          {isHome && <Text style={styles.homeTag}>HOME</Text>}
        </View>
        <Text
          style={[styles.detail, here && styles.hereText]}
          numberOfLines={1}
        >
          {detail}
        </Text>
      </View>
      {value ? (
        <Text
          style={styles.value}
          numberOfLines={1}
        >
          {value}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    padding: 9,
    paddingRight: 12,
  },
  here: { borderColor: `${Colors.cue.location}88`, backgroundColor: `${Colors.cue.location}14` },
  pressed: { opacity: 0.72 },
  copy: { flex: 1, minWidth: 0, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  name: { flexShrink: 1, color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
  homeTag: {
    color: Colors.cue.location,
    backgroundColor: `${Colors.cue.location}1f`,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 2,
    fontSize: 9,
    fontWeight: '800',
  },
  detail: { color: Colors.text.muted, fontSize: 13 },
  hereText: { color: '#8fc6f7' },
  value: {
    flexShrink: 0,
    minWidth: 48,
    textAlign: 'right',
    color: Colors.text.secondary,
    fontSize: 14,
    fontWeight: '700',
  },
});
