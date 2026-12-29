import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from '../../components/app-icon';
import { BehaviorIcon } from '../../components/behavior-icon';
import { Button } from '../../components/button';
import { CheckboxRow } from '../../components/checkbox-row';
import { ColumnFlow } from '../../components/column-flow';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { EmojiPicker } from '../../components/emoji-picker';
import { FormActions } from '../../components/form-actions';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text, TextInput } from '../../components/text';
import { useDiscardGuard, useFormChanged } from '../../hooks/use-discard-guard';
import { useBehaviorStore } from '../../store/behavior-store';
import { useChecklistsStore } from '../../store/checklists-store';
import { useProjectsStore } from '../../store/projects-store';
import { useSettingsStore } from '../../store/settings-store';
import type { RootStackParamList } from '../../types/navigation';
import type { NodeWindow } from '../../types/project';
import { Colors } from '../../utils/colors';
import { toDateString } from '../../utils/date-utils';
import {
  buildCondition,
  DEFAULT_CONDITION_DRAFT,
  draftFromCondition,
  type NodeConditionDraft,
} from '../../utils/project-node-form-utils';
import { getDescendantIds } from '../../utils/project-utils';
import { RANKS } from '../../utils/rank-utils';
import { StackBehaviorPickerModal } from '../behavior-screen/components/stack-behavior-picker-modal';
import { KindChips } from './components/kind-chips';
import { OptionPickerModal, type PickerOption } from './components/option-picker-modal';
import { PickRow } from './components/pick-row';

type NodeFormRoute = NativeStackScreenProps<RootStackParamList, 'ProjectNodeForm'>['route'];
type Picker = 'behavior' | 'task' | 'checklist' | 'field' | 'parent';

const AMOUNT_LABELS: Partial<Record<NodeConditionDraft['kind'], string>> = {
  logs: 'Logs needed',
  duration: 'Hours needed',
  metadataTotal: 'Total to reach',
  goalDays: 'Days needed',
  checklist: 'Times to finish',
};

export function ProjectNodeFormScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { projectId, nodeId, parentId } = useRoute<NodeFormRoute>().params;
  const project = useProjectsStore(useCallback(s => s.projects.find(item => item.id === projectId), [projectId]));
  const existing = project?.nodes.find(node => node.id === nodeId);
  const addNode = useProjectsStore(s => s.addNode);
  const updateNode = useProjectsStore(s => s.updateNode);
  const removeNode = useProjectsStore(s => s.removeNode);
  const addTask = useBehaviorStore(s => s.addTask);
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const behaviors = useBehaviorStore(s => s.behaviors);
  const categories = useBehaviorStore(s => s.categories);
  const tasks = useBehaviorStore(s => s.tasks);
  const checklists = useChecklistsStore(s => s.checklists);

  const [title, setTitle] = useState(existing?.title ?? '');
  const [emoji, setEmoji] = useState(existing?.emoji ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [draft, setDraft] = useState<NodeConditionDraft>(() =>
    existing ? draftFromCondition(existing.condition) : DEFAULT_CONDITION_DRAFT,
  );
  const [windowMode, setWindowMode] = useState<NodeWindow>(existing?.window ?? 'sinceOpen');
  const [parentIds, setParentIds] = useState<string[]>(existing?.parentIds ?? (parentId ? [parentId] : []));
  const [picker, setPicker] = useState<Picker | null>(null);
  const leave = useDiscardGuard(useFormChanged([title.trim(), emoji, note.trim(), draft, windowMode, parentIds]));

  const patch = (update: Partial<NodeConditionDraft>) => setDraft(current => ({ ...current, ...update }));
  const color = project?.color ?? Colors.type.desirable;
  const behavior = behaviors.find(item => item.id === draft.behaviorId);
  const behaviorById = useMemo(() => new Map(behaviors.map(item => [item.id, item])), [behaviors]);
  const fieldInfo = useMemo(() => {
    for (const category of categories) {
      if (draft.categoryId && category.id !== draft.categoryId) continue;
      const field = category.metadataFields?.find(item => item.key === draft.fieldKey);
      if (field) return { field, category };
    }
    return undefined;
  }, [categories, draft.categoryId, draft.fieldKey]);
  const task = tasks.find(item => item.id === draft.taskId);
  const checklist = checklists.find(item => item.id === draft.checklistId);
  const usesBehavior = draft.kind === 'rank' || draft.kind === 'logs' || draft.kind === 'duration';
  const usesField = draft.kind === 'metadataTotal' || draft.kind === 'goalDays';
  const windowed = draft.kind !== 'rank' && draft.kind !== 'task' && draft.kind !== 'manual';
  const amountLabel = AMOUNT_LABELS[draft.kind];

  const pickerOptions = useMemo((): PickerOption[] => {
    if (!project) return [];
    switch (picker) {
      case 'task':
        return tasks
          .filter(item => !item.archived)
          .sort((a, b) => b.createdAt - a.createdAt)
          .map(item => ({
            id: item.id,
            label: item.title,
            leading: item.icon ? (
              <AppIcon
                value={item.icon}
                size={22}
              />
            ) : behaviorById.get(item.behaviorId ?? '') ? (
              <BehaviorIcon
                behavior={behaviorById.get(item.behaviorId ?? '')!}
                size={22}
              />
            ) : (
              <AppIcon
                value=""
                fallback="📝"
                size={22}
              />
            ),
            subtitle: item.completedDates.length > 0 ? 'Done' : item.scheduledDate,
          }));
      case 'checklist':
        return checklists.map(item => ({ id: item.id, label: item.name, emoji: item.emoji ?? '📋' }));
      case 'field':
        return categories.flatMap(category =>
          (category.metadataFields ?? [])
            .filter(field => (field.type ?? 'number') === 'number')
            .filter(field => draft.kind !== 'goalDays' || field.dailyGoal != null)
            .map(field => ({
              id: `${category.id}\u0000${field.key}`,
              label: `${field.label}${field.unit ? ` (${field.unit})` : ''}`,
              emoji: category.emoji,
              subtitle: field.dailyGoal != null ? `${category.name} · goal ${field.dailyGoal}` : category.name,
            })),
        );
      case 'parent': {
        const blocked = existing ? getDescendantIds(project, existing.id) : new Set<string>();
        return project.nodes
          .filter(node => !blocked.has(node.id) && !parentIds.includes(node.id))
          .map(node => ({ id: node.id, label: node.title, emoji: node.emoji || '⭐' }));
      }
      default:
        return [];
    }
  }, [picker, project, tasks, behaviorById, checklists, categories, draft.kind, existing, parentIds]);

  if (!project) {
    return (
      <SafeAreaView
        style={styles.container}
        edges={['top', 'left', 'right']}
      >
        <CueScreenHeader
          title="Node"
          showBalance={false}
        />
        <Text style={styles.hint}>This project was deleted.</Text>
      </SafeAreaView>
    );
  }

  const handlePick = (id: string) => {
    if (picker === 'task') {
      patch({ taskId: id });
      const picked = tasks.find(item => item.id === id);
      if (picked && !title.trim()) setTitle(picked.title.slice(0, 24));
    } else if (picker === 'checklist') patch({ checklistId: id });
    else if (picker === 'field') {
      const [categoryId, fieldKey] = id.split('\u0000');
      patch({ categoryId, fieldKey });
    } else if (picker === 'parent') setParentIds(current => [...current, id]);
    setPicker(null);
  };

  /** Makes a one-off task for today from the Pick a task screen and returns its id. */
  const createTask = (name: string) => {
    const id = addTask({
      title: name,
      scheduledDate: toDateString(new Date(), dayCutoffHour),
      stars: 1,
      source: 'oneOff',
    });
    if (!title.trim()) setTitle(name.slice(0, 24));
    return id;
  };

  const handleSave = () => {
    const trimmed = title.trim();
    if (!trimmed) {
      Alert.alert('Name it', 'Give the node a short name, like Gym regular.');
      return;
    }
    const condition = buildCondition(draft);
    if ('error' in condition) {
      Alert.alert('Almost there', condition.error);
      return;
    }
    const input = {
      title: trimmed,
      emoji: emoji || undefined,
      note: note.trim() || undefined,
      parentIds,
      condition,
      window: windowed && windowMode === 'allTime' ? ('allTime' as const) : undefined,
    };
    if (existing) updateNode(project.id, existing.id, input);
    else addNode(project.id, input);
    leave();
    navigation.goBack();
  };

  const handleDelete = () => {
    if (!existing) return;
    Alert.alert('Delete node?', `"${existing.title}" is removed. Nodes after it move up to its place.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          removeNode(project.id, existing.id);
          leave();
          navigation.goBack();
        },
      },
    ]);
  };

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title={existing ? 'Edit node' : 'New node'}
        showBalance={false}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        <ColumnFlow gap={18}>
          <View style={styles.nameRow}>
            <EmojiPicker
              value={emoji}
              onChangeText={setEmoji}
              nameHint={title}
              style={styles.emojiInput}
            />
            <TextInput
              style={[styles.input, styles.flex]}
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Gym regular"
              placeholderTextColor={Colors.text.faint}
              maxLength={24}
            />
          </View>

          <View style={styles.section}>
            <CueSectionLabel>Unlocks when</CueSectionLabel>
            <KindChips
              value={draft.kind}
              color={color}
              onChange={kind => patch({ kind })}
            />
          </View>

          {draft.kind !== 'manual' && (
            <View style={styles.section}>
              <CueSectionLabel>Target</CueSectionLabel>
              {usesBehavior && (
                <PickRow
                  label="Behaviour"
                  value={behavior?.name}
                  placeholder="Pick"
                  icon={
                    behavior ? (
                      <BehaviorIcon
                        behavior={behavior}
                        size={20}
                      />
                    ) : undefined
                  }
                  onPress={() => setPicker('behavior')}
                />
              )}
              {usesBehavior && behavior?.group && (
                <CheckboxRow
                  label={`Count any ${behavior.group}`}
                  hint="Adds up every behaviour in the group"
                  checked={draft.wholeGroup}
                  onToggle={() => patch({ wholeGroup: !draft.wholeGroup })}
                />
              )}
              {draft.kind === 'rank' && (
                <View style={styles.ranks}>
                  {RANKS.map((rank, level) =>
                    level === 0 ? null : (
                      <Pressable
                        key={rank}
                        style={[
                          styles.rank,
                          draft.level === level && { borderColor: color, backgroundColor: `${color}22` },
                        ]}
                        onPress={() => patch({ level })}
                        accessibilityRole="button"
                        accessibilityLabel={`Rank ${rank}`}
                        accessibilityState={{ selected: draft.level === level }}
                      >
                        <Text
                          style={[styles.rankText, draft.level === level && { color }]}
                          numberOfLines={1}
                        >
                          {rank}
                        </Text>
                      </Pressable>
                    ),
                  )}
                </View>
              )}
              {usesField && (
                <PickRow
                  label="Field"
                  value={
                    fieldInfo
                      ? `${fieldInfo.category.emoji} ${fieldInfo.field.label}${fieldInfo.field.unit ? ` (${fieldInfo.field.unit})` : ''}`
                      : undefined
                  }
                  placeholder="Pick"
                  onPress={() => setPicker('field')}
                />
              )}
              {draft.kind === 'task' && (
                <PickRow
                  label="Task"
                  value={task?.title}
                  placeholder="None (mark complete by hand)"
                  onPress={() => setPicker('task')}
                />
              )}
              {draft.kind === 'checklist' && (
                <PickRow
                  label="Checklist"
                  value={checklist ? `${checklist.emoji ?? '📋'} ${checklist.name}` : undefined}
                  placeholder="Pick"
                  onPress={() => setPicker('checklist')}
                />
              )}
              {amountLabel && (
                <View style={styles.amountRow}>
                  <Text
                    style={styles.amountLabel}
                    numberOfLines={1}
                  >
                    {amountLabel}
                  </Text>
                  <TextInput
                    style={[styles.input, styles.amountInput]}
                    value={draft.amount}
                    onChangeText={amount => patch({ amount })}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={Colors.text.faint}
                  />
                  {draft.kind === 'metadataTotal' && fieldInfo?.field.unit ? (
                    <Text style={styles.unit}>{fieldInfo.field.unit}</Text>
                  ) : null}
                </View>
              )}
              {draft.kind === 'goalDays' && (
                <>
                  <View style={styles.amountRow}>
                    <Text
                      style={styles.amountLabel}
                      numberOfLines={1}
                    >
                      Daily goal
                    </Text>
                    <TextInput
                      style={[styles.input, styles.amountInput]}
                      value={draft.goal}
                      onChangeText={goal => patch({ goal })}
                      keyboardType="decimal-pad"
                      placeholder={fieldInfo?.field.dailyGoal != null ? String(fieldInfo.field.dailyGoal) : '0'}
                      placeholderTextColor={Colors.text.faint}
                    />
                  </View>
                  <CheckboxRow
                    label="In a row"
                    hint="Skipped goal days don't break the streak"
                    checked={draft.inARow}
                    onToggle={() => patch({ inARow: !draft.inARow })}
                  />
                </>
              )}
              {draft.kind === 'task' && (
                <Text style={styles.hint}>
                  Optional. Link a task to unlock when it's done, or leave it empty and mark the node complete yourself.
                </Text>
              )}
            </View>
          )}

          {windowed && (
            <View style={styles.section}>
              <CueSectionLabel>Counts from</CueSectionLabel>
              <View style={styles.segment}>
                {(['sinceOpen', 'allTime'] as const).map(mode => (
                  <Pressable
                    key={mode}
                    style={[styles.segmentItem, windowMode === mode && styles.segmentOn]}
                    onPress={() => setWindowMode(mode)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: windowMode === mode }}
                  >
                    <Text
                      style={[styles.segmentText, windowMode === mode && styles.segmentTextOn]}
                      numberOfLines={1}
                    >
                      {mode === 'sinceOpen' ? 'When it opens' : 'All time'}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          <View style={styles.section}>
            <CueSectionLabel>Needed first</CueSectionLabel>
            <View style={styles.chips}>
              {parentIds.map(id => {
                const parent = project.nodes.find(node => node.id === id);
                if (!parent) return null;
                return (
                  <Pressable
                    key={id}
                    style={[styles.chip, { backgroundColor: `${color}22` }]}
                    onPress={() => setParentIds(current => current.filter(item => item !== id))}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${parent.title}`}
                  >
                    <Text
                      style={[styles.chipText, { color }]}
                      numberOfLines={1}
                    >
                      {parent.emoji || '⭐'} {parent.title}
                    </Text>
                    <Ionicons
                      name="close"
                      size={14}
                      color={color}
                    />
                  </Pressable>
                );
              })}
              <Pressable
                style={styles.chip}
                onPress={() => setPicker('parent')}
                accessibilityRole="button"
              >
                <Text
                  style={styles.chipText}
                  numberOfLines={1}
                >
                  + Add
                </Text>
              </Pressable>
            </View>
            {parentIds.length === 0 && <Text style={styles.hint}>None: this node is open from the start.</Text>}
          </View>

          <View style={styles.section}>
            <CueSectionLabel>Note</CueSectionLabel>
            <TextInput
              style={[styles.input, styles.note]}
              value={note}
              onChangeText={setNote}
              placeholder="Optional"
              placeholderTextColor={Colors.text.faint}
              multiline
            />
          </View>
        </ColumnFlow>
        <FormActions
          saveLabel={existing ? 'Save node' : 'Add node'}
          onSave={handleSave}
          deleteLabel="Delete node"
          onDelete={existing ? handleDelete : undefined}
        />
      </ScrollView>

      <StackBehaviorPickerModal
        visible={picker === 'behavior'}
        behaviorId={draft.behaviorId}
        excludeIds={[]}
        onClose={() => setPicker(null)}
        onPick={id => {
          patch({ behaviorId: id, wholeGroup: false });
          setPicker(null);
          if (!title.trim()) setTitle(behaviors.find(item => item.id === id)?.name.slice(0, 24) ?? '');
        }}
      />
      {picker != null && picker !== 'behavior' && (
        <OptionPickerModal
          title={
            picker === 'task'
              ? 'Pick a task'
              : picker === 'checklist'
                ? 'Pick a checklist'
                : picker === 'field'
                  ? 'Pick a field'
                  : 'Needed first'
          }
          options={pickerOptions}
          initialQuery={picker === 'task' ? title.trim() : undefined}
          emptyText={
            picker === 'field' && draft.kind === 'goalDays'
              ? 'No fields with a daily goal yet. Set one on a category.'
              : picker === 'parent'
                ? 'No other nodes to pick.'
                : 'Nothing to pick yet.'
          }
          onPick={handlePick}
          onCreate={picker === 'task' ? createTask : undefined}
          createNoun="task"
          onClose={() => setPicker(null)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  content: { gap: 18, paddingHorizontal: 16 },
  section: { gap: 9 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  emojiInput: { width: 46 },
  flex: { flex: 1 },
  input: {
    height: 46,
    color: Colors.text.primary,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 0,
    fontSize: 15,
  },
  note: { height: 72, paddingVertical: 10, textAlignVertical: 'top' },
  hint: { color: Colors.text.faint, fontSize: 12 },
  ranks: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  rank: {
    minWidth: 52,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.bg.input,
    backgroundColor: Colors.bg.input,
  },
  rankText: { color: Colors.text.secondary, fontSize: 14, fontWeight: '700' },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  amountLabel: { color: Colors.text.muted, fontSize: 14, flex: 1 },
  amountInput: { minWidth: 96, textAlign: 'right' },
  unit: { color: Colors.text.muted, fontSize: 14, flexShrink: 0, minWidth: 20 },
  segment: { flexDirection: 'row', backgroundColor: Colors.bg.input, borderRadius: 12, padding: 3 },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 10 },
  segmentOn: { backgroundColor: Colors.bg.elevated },
  segmentText: { color: Colors.text.light, fontSize: 14, fontWeight: '600' },
  segmentTextOn: { color: Colors.text.primary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.bg.input,
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 7,
    maxWidth: '100%',
  },
  chipText: { color: Colors.text.secondary, fontSize: 13, flexShrink: 1 },
});
