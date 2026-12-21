import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { formatAwayShortDuration } from '../../../utils/away-report-utils';
import type { ExtensionSite } from '../../../utils/browser-extension-utils';
import { Colors } from '../../../utils/colors';

interface SitePickerListProps {
  sites: ExtensionSite[];
  onPick: (domain: string) => void;
}

/** Sites the browser extension saw this week, tap one to fill the Auto-track website box. */
export function SitePickerList({ sites, onPick }: SitePickerListProps) {
  return (
    <View style={styles.list}>
      {sites.slice(0, 8).map(site => (
        <Pressable
          key={site.domain}
          style={styles.row}
          onPress={() => onPick(site.domain)}
          accessibilityLabel={`Use ${site.domain}`}
        >
          <Text
            style={styles.domain}
            numberOfLines={1}
          >
            {site.domain}
          </Text>
          <Text
            style={styles.time}
            numberOfLines={1}
          >
            {formatAwayShortDuration(site.ms)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    backgroundColor: Colors.bg.elevated,
    borderRadius: 8,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  domain: {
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
