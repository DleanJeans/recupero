import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import React, { useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Switch, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { AppModal } from '../../../components/app-modal';
import { Button } from '../../../components/button';
import { LinkPickerModal } from '../../../components/link-picker-modal';
import { SafeAreaView } from '../../../components/safe-area-view';
import { Text } from '../../../components/text';
import { useIsWide } from '../../../hooks/use-wide-layout';
import { useBehaviorStore } from '../../../store/behavior-store';
import type { BehaviorEntry, MetadataField } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import {
  groupLogsByTaskMatch,
  type NotesTaskRow,
  notesEqualTaskTitle,
  orderTasksForLog,
} from '../../../utils/task-match-utils';
import { MIGRATION_TASK_FIELD_KEY } from '../../../utils/task-note-migration-utils';
import { WIDE_DIALOG_MAX } from '../../../utils/wide-layout-utils';

interface Props {
  behavior: BehaviorEntry;
  onClose: () => void;
}

const SECTION_TITLES = { exact: 'Exact', close: 'Close match, check these', none: 'No match' } as const;

/** One-time cleanup from the ⋯ menu: link old logs whose notes name a task to that task (Task field). */
export function MatchNotesToTasks({ behavior, onClose }: Props) {
  const wide = useIsWide();
  const tasks = useBehaviorStore(state => state.tasks);
  const category = useBehaviorStore(state =>
    behavior.categoryId ? state.categories.find(c => c.id === behavior.categoryId) : undefined,
  );
  const taskField = category?.metadataFields?.find(field => field.type === 'task');
  const groups = useMemo(
    () => groupLogsByTaskMatch(behavior.logs, taskField?.key, tasks),
    // Worked out once when opened, so ticking rows doesn't reshuffle them.
    // biome-ignore lint/correctness/useExhaustiveDependencies: snapshot on open
    [],
  );
  const [picks, setPicks] = useState<Record<string, string | undefined>>(() => {
    const initial: Record<string, string | undefined> = {};
    for (const row of [...groups.exact, ...groups.close]) initial[row.log.id] = row.match?.task.id;
    return initial;
  });
  const [ticked, setTicked] = useState<Set<string>>(
    () => new Set([...groups.exact, ...groups.close].map(row => row.log.id)),
  );
  const [clearNotes, setClearNotes] = useState(true);
  const [picking, setPicking] = useState<NotesTaskRow>();

  const sections = (['exact', 'close', 'none'] as const)
    .filter(key => groups[key].length > 0)
    .map(key => ({ key, title: SECTION_TITLES[key], data: groups[key] }));
  const linkCount = [...ticked].filter(id => picks[id]).length;
  const total = groups.exact.length + groups.close.length + groups.none.length;

  const toggle = (logId: string) =>
    setTicked(current => {
      const next = new Set(current);
      if (next.has(logId)) next.delete(logId);
      else next.add(logId);
      return next;
    });

  const apply = () => {
    const store = useBehaviorStore.getState();
    let field: MetadataField | undefined = taskField;
    if (!field) {
      field = { key: MIGRATION_TASK_FIELD_KEY, type: 'task', label: 'Task' };
      if (category) store.updateCategoryMetadataFields(category.id, [...(category.metadataFields ?? []), field]);
    }
    const rows = [...groups.exact, ...groups.close, ...groups.none];
    const links = rows.flatMap(row => {
      const taskId = picks[row.log.id];
      if (!taskId || !ticked.has(row.log.id)) return [];
      const title = tasks.find(task => task.id === taskId)?.title ?? '';
      return [{ logId: row.log.id, taskId, clearNotes: clearNotes && notesEqualTaskTitle(row.notes, title) }];
    });
    store.linkLogTasks(behavior.id, field.key, links);
    onClose();
  };

  const pickerItems = useMemo(() => {
    if (!picking) return [];
    const ordered = orderTasksForLog(tasks, behavior.id, picking.notes);
    return ordered.tasks.map(task => ({
      id: task.id,
      label: task.title,
      icon: task.icon,
      hint: task.id === ordered.suggestedId ? 'Matches notes' : task.completedDates.length > 0 ? 'Done' : undefined,
    }));
  }, [behavior.id, picking, tasks]);

  return (
    <AppModal
      visible
      transparent
      animationType="slide"
      onRequestClose={onClose}
      wideMaxWidth={WIDE_DIALOG_MAX}
    >
      <View style={wide ? styles.wideBackdrop : styles.fill}>
        <SafeAreaView style={[styles.container, wide && styles.containerWide]}>
          <View style={styles.header}>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Ionicons
                name="chevron-back"
                size={26}
                color={Colors.text.primary}
              />
            </Pressable>
            <Text
              style={styles.title}
              numberOfLines={1}
            >
              Match notes to tasks
            </Text>
          </View>
          {total === 0 ? (
            <Text style={styles.info}>No {behavior.name} logs have notes without a task. Nothing to match.</Text>
          ) : (
            <>
              <Text style={styles.info}>
                {behavior.name} logs with notes and no task. Ticked ones get the task set when you apply.
                {taskField || !category ? '' : ` This also adds a Task field to ${category.name}.`}
              </Text>
              <SectionList
                sections={sections}
                keyExtractor={row => row.log.id}
                contentContainerStyle={styles.list}
                stickySectionHeadersEnabled={false}
                renderSectionHeader={({ section }) => (
                  <Text style={styles.sectionTitle}>
                    {section.title.toUpperCase()} <Text style={styles.sectionCount}>{section.data.length}</Text>
                  </Text>
                )}
                renderItem={({ item }) => {
                  const taskId = picks[item.log.id];
                  const task = taskId ? tasks.find(t => t.id === taskId) : undefined;
                  const on = ticked.has(item.log.id) && task != null;
                  return (
                    <View style={styles.row}>
                      <Pressable
                        onPress={() => task && toggle(item.log.id)}
                        hitSlop={6}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: on, disabled: !task }}
                      >
                        <Ionicons
                          name={on ? 'checkbox' : 'square-outline'}
                          size={22}
                          color={on ? Colors.type.desirable : Colors.text.faint}
                        />
                      </Pressable>
                      <View style={styles.rowText}>
                        <Text
                          style={styles.notes}
                          numberOfLines={1}
                        >
                          “{item.notes}”{' '}
                          <Text style={styles.date}>· {format(new Date(item.log.timestamp), 'MMM d')}</Text>
                        </Text>
                        <View style={styles.taskLine}>
                          <Text style={styles.arrow}>→</Text>
                          {task?.icon ? (
                            <AppIcon
                              value={task.icon}
                              size={14}
                            />
                          ) : null}
                          <Text
                            style={[styles.taskName, !task && styles.noTask]}
                            numberOfLines={1}
                          >
                            {task ? task.title : 'no match'}
                          </Text>
                        </View>
                      </View>
                      <Pressable
                        style={({ pressed }) => [styles.change, pressed && styles.pressed]}
                        onPress={() => setPicking(item)}
                        accessibilityRole="button"
                      >
                        <Text style={styles.changeText}>{task ? 'Change' : 'Pick'}</Text>
                      </Pressable>
                    </View>
                  );
                }}
                ListFooterComponent={
                  <View style={styles.clearRow}>
                    <Text style={styles.clearLabel}>Clear notes that only repeat the task name</Text>
                    <Switch
                      value={clearNotes}
                      onValueChange={setClearNotes}
                      thumbColor={Colors.text.primary}
                    />
                  </View>
                }
              />
              <View style={styles.footer}>
                <Button
                  variant="primary"
                  size="lg"
                  disabled={linkCount === 0}
                  onPress={apply}
                >
                  {`Link ${linkCount} log${linkCount === 1 ? '' : 's'}`}
                </Button>
              </View>
            </>
          )}
          {picking ? (
            <LinkPickerModal
              placeholder="Search tasks"
              emptyText="No tasks found"
              items={pickerItems}
              fallbackIcon="✅"
              selectedId={picks[picking.log.id]}
              onClose={() => setPicking(undefined)}
              onPick={id => {
                setPicks(current => ({ ...current, [picking.log.id]: id }));
                setTicked(current => new Set(current).add(picking.log.id));
                setPicking(undefined);
              }}
            />
          ) : null}
        </SafeAreaView>
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  fill: { flex: 1 },
  wideBackdrop: { flex: 1, paddingVertical: 32, backgroundColor: 'rgba(0,0,0,0.6)' },
  containerWide: { borderRadius: 16, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  title: { flex: 1, color: Colors.text.primary, fontSize: 20, fontWeight: '700' },
  info: { color: Colors.text.muted, fontSize: 13, lineHeight: 19, paddingHorizontal: 16, marginBottom: 8 },
  list: { paddingHorizontal: 16, paddingBottom: 24 },
  sectionTitle: {
    color: Colors.text.light,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.8,
    marginTop: 14,
    marginBottom: 6,
  },
  sectionCount: { color: Colors.text.faint },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 6,
  },
  rowText: { flex: 1, minWidth: 0, gap: 3 },
  notes: { color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  date: { color: Colors.text.faint, fontWeight: '400' },
  taskLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  arrow: { color: Colors.text.faint, fontSize: 13 },
  taskName: { flexShrink: 1, color: Colors.text.light, fontSize: 13, fontWeight: '600' },
  noTask: { color: Colors.text.faint, fontStyle: 'italic' },
  change: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: Colors.bg.input },
  changeText: { color: Colors.text.light, fontSize: 12, fontWeight: '700' },
  pressed: { opacity: 0.7 },
  clearRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 },
  clearLabel: { flex: 1, color: Colors.text.light, fontSize: 14 },
  footer: { paddingHorizontal: 16, paddingBottom: 12 },
});
