import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppModal } from '../../../components/app-modal';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import type { RootStackParamList } from '../../../types/navigation';
import type { TaskEntry } from '../../../types/task';
import { Colors } from '../../../utils/colors';
import { formatTaskLogged, getTaskLogs } from '../../../utils/task-time-utils';
import { formatTimeRange } from '../../../utils/time-utils';

interface TaskLogsSheetProps {
  task: TaskEntry;
  onClose: () => void;
}

function formatDay(at: number): string {
  return new Date(at).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

/** Every behavior log made for a task (timer sessions and the log made when it was ticked), newest first. Tap one to edit or delete it. */
export function TaskLogsSheet({ task, onClose }: TaskLogsSheetProps) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const behaviors = useBehaviorStore(state => state.behaviors);
  const categories = useBehaviorStore(state => state.categories);
  const tasks = useBehaviorStore(state => state.tasks);
  const rows = useMemo(
    () => getTaskLogs(behaviors, categories, tasks, task.id),
    [behaviors, categories, tasks, task.id],
  );

  return (
    <AppModal
      visible
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close"
        />
        <View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]}>
          <View style={styles.grabber} />
          <Text
            style={styles.title}
            numberOfLines={1}
          >
            {task.title}
          </Text>
          <Text style={styles.hint}>{`Logs for this task (${rows.length}) · tap to edit`}</Text>
          <ScrollView style={styles.list}>
            {rows.length === 0 && <Text style={styles.empty}>No logs yet. Time it with ▶ to add one.</Text>}
            {rows.map(({ behavior, log }) => {
              const length = log.endTimestamp != null ? formatTaskLogged(log.endTimestamp - log.timestamp) : undefined;
              return (
                <Pressable
                  key={log.id}
                  style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                  onPress={() => {
                    onClose();
                    navigation.navigate('BehaviorLog', { behaviorId: behavior.id, initialMode: 'log', logId: log.id });
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${behavior.name} log`}
                  accessibilityHint="Opens the log to edit or delete it"
                >
                  <BehaviorIcon
                    behavior={behavior}
                    size={20}
                  />
                  <View style={styles.rowText}>
                    <Text
                      style={styles.name}
                      numberOfLines={1}
                    >
                      {behavior.name}
                    </Text>
                    <Text
                      style={styles.when}
                      numberOfLines={1}
                    >
                      {`${formatDay(log.timestamp)} · ${formatTimeRange(log.timestamp, log.endTimestamp)}`}
                    </Text>
                  </View>
                  {length && (
                    <Text
                      style={styles.length}
                      numberOfLines={1}
                    >
                      {length.replace(' logged', '')}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    maxHeight: '75%',
    backgroundColor: Colors.bg.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border.dim,
    marginBottom: 14,
  },
  title: { color: Colors.text.primary, fontSize: 18, fontWeight: '600' },
  hint: { color: Colors.text.muted, fontSize: 12, marginTop: 4 },
  list: { marginTop: 8, flexGrow: 0 },
  empty: { color: Colors.text.muted, fontSize: 14, paddingVertical: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border.default,
  },
  rowPressed: { opacity: 0.6 },
  rowText: { flex: 1 },
  name: { color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  when: { color: Colors.text.muted, fontSize: 12, marginTop: 1 },
  length: {
    flexShrink: 0,
    minWidth: 48,
    textAlign: 'right',
    color: Colors.text.secondary,
    fontSize: 13,
    fontWeight: '700',
  },
});
