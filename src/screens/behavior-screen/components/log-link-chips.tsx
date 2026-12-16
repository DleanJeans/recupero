import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Text } from '../../../components/text';
import { useLinkTargets } from '../../../hooks/use-link-targets';
import { useBehaviorStore } from '../../../store/behavior-store';
import type { LogEntry, MetadataField } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { buildLogLinkChips, LINK_TYPE_EMOJIS } from '../../../utils/metadata-link-utils';
import { withTaskField } from '../../../utils/task-note-migration-utils';

interface LogLinkChipsProps {
  fields: MetadataField[];
  metadata: LogEntry['metadata'];
  /** Finds the task this log's timer was run for, even when the category has no Task field. */
  logId?: string;
}

/** The task, behavior and person a log is linked to, as small chips on the log card. */
export function LogLinkChips({ fields, metadata, logId }: LogLinkChipsProps) {
  const targets = useLinkTargets();
  const timedTask = useBehaviorStore(state =>
    logId ? state.tasks?.find(task => task.timeLogIds?.includes(logId)) : undefined,
  );
  const chips = useMemo(() => {
    const list = buildLogLinkChips(withTaskField(fields), metadata, targets);
    const hasTaskChip = list.some(chip => chip.type === 'task');
    if (timedTask && !hasTaskChip) {
      list.push({
        key: `task:${timedTask.id}`,
        type: 'task',
        fieldLabel: 'Task',
        label: timedTask.title,
        icon: timedTask.icon,
        missing: false,
      });
    }
    return list;
  }, [fields, metadata, targets, timedTask]);
  if (chips.length === 0) return null;
  return (
    <View style={styles.row}>
      {chips.map(chip => (
        <View
          key={chip.key}
          style={styles.chip}
          accessibilityLabel={`${chip.fieldLabel}: ${chip.label}`}
        >
          <AppIcon
            value={chip.icon ?? ''}
            size={14}
            fallback={LINK_TYPE_EMOJIS[chip.type]}
          />
          <Text
            style={[styles.text, chip.missing && styles.missing]}
            numberOfLines={1}
          >
            {chip.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexShrink: 1,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.bg.input,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  text: { flexShrink: 1, color: Colors.text.secondary, fontSize: 12, fontWeight: '600' },
  missing: { color: Colors.text.faint, fontStyle: 'italic' },
});
