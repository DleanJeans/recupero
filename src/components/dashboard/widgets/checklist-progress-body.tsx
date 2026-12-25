import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useChecklistStatus } from '../../../hooks/use-checklist-status';
import type { Checklist } from '../../../types/checklist';
import type { WidgetSize } from '../../../types/dashboard';
import { CHECKLIST_DEFAULT_EMOJI } from '../../../utils/checklist-utils';
import { Colors } from '../../../utils/colors';
import { LevelBar } from '../../level-bar';
import { Text } from '../../text';
import { widgetStyles } from '../widget-styles';
import { WidgetTitle } from '../widget-title';
import { WidgetValue } from '../widget-value';

/** Past this many items the segments get too thin, so one bar is drawn instead. */
const MAX_SEGMENTS = 12;

interface ChecklistProgressBodyProps {
  checklist: Checklist;
  size: WidgetSize;
  onPress: () => void;
}

/** A checklist's name, how far today's run is and one segment per item. */
export function ChecklistProgressBody({ checklist, size, onPress }: ChecklistProgressBodyProps) {
  const { progress, status, done } = useChecklistStatus(checklist);
  const finished = done ? progress.total : progress.done + progress.skipped;
  const small = size === 'small';
  return (
    <Pressable
      style={widgetStyles.fill}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${checklist.name}, ${finished} of ${progress.total}`}
    >
      <WidgetTitle
        icon={checklist.emoji || CHECKLIST_DEFAULT_EMOJI}
        title={checklist.name}
        right={small ? undefined : `${finished} of ${progress.total}`}
      />
      {small ? (
        <WidgetValue
          value={String(finished)}
          unit={` / ${progress.total}`}
        />
      ) : (
        <Text
          style={styles.status}
          numberOfLines={2}
        >
          {status}
        </Text>
      )}
      {progress.total > MAX_SEGMENTS ? (
        <LevelBar
          ratio={finished / progress.total}
          color={Colors.type.desirable}
          style={small ? widgetStyles.bottomBar : styles.bottom}
        />
      ) : (
        <View style={[styles.segments, small ? widgetStyles.bottomBar : styles.bottom]}>
          {Array.from({ length: progress.total }, (_, index) => (
            <View
              key={`segment-${index}`}
              style={[styles.segment, index < finished && styles.segmentDone]}
            />
          ))}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  status: { color: Colors.text.secondary, fontSize: 14, marginTop: 8 },
  bottom: { marginTop: 'auto' },
  segments: { flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 10, borderRadius: 5, backgroundColor: Colors.bg.input },
  segmentDone: { backgroundColor: Colors.type.desirable },
});
