import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet } from 'react-native';
import { Button } from '../../../components/button';
import { useSettingsStore } from '../../../store/settings-store';
import { Colors } from '../../../utils/colors';

const ACTIVE_COLOR = '#93c5fd';
const ACTIVE_BG = 'rgba(59,130,246,0.16)';

/** Routines Timeline header: flips the timeline so Now sits on top and older logs go down. Remembered. */
export function TimelineFlipButton() {
  const newestFirst = useSettingsStore(s => s.timelineNewestFirst);
  const setNewestFirst = useSettingsStore(s => s.setTimelineNewestFirst);
  return (
    <Button
      variant="icon"
      onPress={() => setNewestFirst(!newestFirst)}
      accessibilityLabel={newestFirst ? 'Show oldest logs first' : 'Show Now on top'}
      accessibilityState={{ selected: newestFirst }}
      style={newestFirst && styles.active}
    >
      <Ionicons
        name={newestFirst ? 'arrow-up' : 'arrow-down'}
        size={22}
        color={newestFirst ? ACTIVE_COLOR : Colors.text.secondary}
      />
    </Button>
  );
}

const styles = StyleSheet.create({
  active: { backgroundColor: ACTIVE_BG, borderRadius: 20 },
});
