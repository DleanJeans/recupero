import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type { SidebarScreen } from '../../../data/sidebar-screens';
import { Colors } from '../../../utils/colors';
import { formatLastOpened, neglectLevel, type ScreenUseRow } from '../../../utils/screen-use-utils';
import { formatDuration } from '../../../utils/time-utils';

interface ScreenUseRowItemProps {
  screen: SidebarScreen;
  row: ScreenUseRow;
  now: number;
  onPress: () => void;
}

const LAST_COLORS = { high: Colors.type.undesirable, some: Colors.type.neutral, none: Colors.text.muted };

export function ScreenUseRowItem({ screen, row, now, onPress }: ScreenUseRowItemProps) {
  const opens = `${row.opens} open${row.opens === 1 ? '' : 's'}`;
  const time = formatDuration(row.ms, row.ms > 0 && row.ms < 60_000);
  const last = formatLastOpened(row.lastAt, now);
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${screen.label}, ${last}, ${opens}, ${time}. Preview`}
    >
      <Ionicons
        name={`${screen.icon}-outline` as keyof typeof Ionicons.glyphMap}
        size={22}
        color={Colors.text.secondary}
      />
      <View style={styles.middle}>
        <Text
          style={styles.name}
          numberOfLines={1}
        >
          {screen.label}
        </Text>
        <Text
          style={[styles.sub, { color: LAST_COLORS[neglectLevel(row.lastAt, now)] }]}
          numberOfLines={1}
        >
          {last}
        </Text>
      </View>
      <View style={styles.values}>
        <Text
          style={styles.name}
          numberOfLines={1}
        >
          {opens}
        </Text>
        <Text
          style={styles.sub}
          numberOfLines={1}
        >
          {time}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: Colors.bg.card,
  },
  pressed: { opacity: 0.7 },
  middle: { flex: 1, minWidth: 0 },
  values: { flexShrink: 0, minWidth: 64, alignItems: 'flex-end' },
  name: { color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
  sub: { color: Colors.text.muted, fontSize: 12 },
});
