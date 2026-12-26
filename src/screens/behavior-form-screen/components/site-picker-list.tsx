import React from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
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
    <ScrollView
      style={styles.list}
      nestedScrollEnabled
      keyboardShouldPersistTaps="handled"
    >
      {sites.map(site => (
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: {
    backgroundColor: Colors.bg.elevated,
    borderRadius: 8,
    // About 8 rows and a half, so there is visibly more to scroll to
    maxHeight: 360,
    flexGrow: 0,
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
