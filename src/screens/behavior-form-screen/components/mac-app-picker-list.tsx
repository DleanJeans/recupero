import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { formatAwayShortDuration } from '../../../utils/away-report-utils';
import { Colors } from '../../../utils/colors';
import type { MacApp } from '../../../utils/mac-usage-utils';

interface MacAppPickerListProps {
  apps: MacApp[];
  onPick: (app: MacApp) => void;
}

/** Apps seen on the Mac this week, with the time spent in each. Tap one to track it. */
export function MacAppPickerList({ apps, onPick }: MacAppPickerListProps) {
  return (
    <ScrollView
      style={styles.list}
      nestedScrollEnabled
    >
      {apps.map(app => (
        <Pressable
          key={app.bundleId}
          style={styles.row}
          onPress={() => onPick(app)}
          accessibilityLabel={`Track ${app.label} on the Mac`}
        >
          {app.icon ? (
            <Image
              source={{ uri: app.icon }}
              style={styles.icon}
            />
          ) : (
            <View style={styles.icon} />
          )}
          <Text
            style={styles.label}
            numberOfLines={1}
          >
            {app.label}
          </Text>
          <Text
            style={styles.time}
            numberOfLines={1}
          >
            {formatAwayShortDuration(app.ms)}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: {
    backgroundColor: Colors.bg.elevated,
    borderRadius: 8,
    maxHeight: 352,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  icon: {
    width: 24,
    height: 24,
  },
  label: {
    flex: 1,
    color: Colors.text.primary,
    fontSize: 15,
  },
  time: {
    flexShrink: 0,
    minWidth: 32,
    textAlign: 'right',
    color: Colors.text.muted,
    fontSize: 13,
  },
});
