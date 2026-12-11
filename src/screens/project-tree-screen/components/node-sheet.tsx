import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from '../../../components/app-icon';
import { AppModal } from '../../../components/app-modal';
import { Button } from '../../../components/button';
import { ProgressRing } from '../../../components/progress-ring';
import { Text } from '../../../components/text';
import { useProjectUnlockStore } from '../../../store/project-unlock-store';
import { useProjectsStore } from '../../../store/projects-store';
import type { RootStackParamList } from '../../../types/navigation';
import type { Project, ProjectNode } from '../../../types/project';
import { Colors } from '../../../utils/colors';
import {
  describeCondition,
  evaluateNode,
  formatShortDate,
  getChildren,
  getConditionBehaviorId,
  getNodeOpenedAt,
  getNodeState,
  type ProjectContext,
} from '../../../utils/project-utils';

interface NodeSheetProps {
  project: Project;
  node: ProjectNode;
  context: ProjectContext;
  onClose: () => void;
}

/** Bottom sheet for a tapped node: what unlocks it, live progress, what it needs and leads to, and actions. */
export function NodeSheet({ project, node, context, onClose }: NodeSheetProps) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const unlockNodes = useProjectsStore(s => s.unlockNodes);
  const relockNode = useProjectsStore(s => s.relockNode);
  const byId = new Map(project.nodes.map(item => [item.id, item]));
  const state = getNodeState(node, byId);
  const progress = evaluateNode(node, byId, context);
  const parents = node.parentIds.map(id => byId.get(id)).filter((item): item is ProjectNode => item != null);
  const children = getChildren(project, node.id);
  const condition = node.condition;
  const windowed = condition.kind !== 'rank' && condition.kind !== 'task' && condition.kind !== 'manual';
  const behaviorId = getConditionBehaviorId(condition);
  const behavior = behaviorId ? context.behaviors.find(item => item.id === behaviorId) : undefined;

  const go = (action: () => void) => {
    onClose();
    action();
  };

  const tickOff = () => {
    const now = Date.now();
    unlockNodes(project.id, [node.id], now);
    const complete = project.nodes.every(item => item.unlockedAt != null || item.id === node.id);
    useProjectUnlockStore.getState().push([
      {
        id: `${project.id}:${node.id}:${now}`,
        projectId: project.id,
        nodeTitle: node.title,
        nodeEmoji: node.emoji,
        projectName: project.name,
        projectComplete: complete,
      },
    ]);
    onClose();
  };

  const statusLine =
    state === 'unlocked'
      ? `Unlocked ${formatShortDate(node.unlockedAt!)}`
      : state === 'open'
        ? `Open since ${formatShortDate(getNodeOpenedAt(node, byId))}`
        : 'Locked · finish the nodes before it first';

  let primary: { label: string; onPress: () => void } | undefined;
  const byHand = condition.kind === 'manual' || (condition.kind === 'task' && !condition.taskId);
  if (byHand) {
    const taskNode = condition.kind === 'task';
    if (state === 'open') primary = { label: taskNode ? 'Mark complete' : 'Tick it off', onPress: tickOff };
    else if (state === 'unlocked')
      primary = {
        label: taskNode ? 'Undo' : 'Lock again',
        onPress: () => go(() => relockNode(project.id, node.id)),
      };
  } else if (behavior && state !== 'unlocked') {
    primary = {
      label: `Log ${behavior.name}`,
      onPress: () => go(() => navigation.navigate('BehaviorLog', { behaviorId: behavior.id, initialMode: 'log' })),
    };
  } else if (condition.kind === 'checklist' && state !== 'unlocked') {
    primary = {
      label: 'Run checklist',
      onPress: () => go(() => navigation.navigate('ChecklistRun', { checklistId: condition.checklistId })),
    };
  } else if (condition.kind === 'task' && state !== 'unlocked') {
    primary = { label: 'Open Tasks', onPress: () => go(() => navigation.navigate('Tasks')) };
  }

  return (
    <AppModal
      visible
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="Close"
      />
      <View style={[styles.sheet, { paddingBottom: 20 + insets.bottom }]}>
        <View style={styles.grab} />
        <View style={styles.head}>
          {state === 'open' ? (
            <ProgressRing
              share={progress.progress}
              size={56}
              thickness={4}
              color={project.color}
            >
              <AppIcon
                value={node.emoji}
                fallback="⭐"
                style={styles.headEmoji}
              />
            </ProgressRing>
          ) : (
            <View
              style={[
                styles.headCircle,
                state === 'unlocked'
                  ? { backgroundColor: `${project.color}33`, borderColor: project.color }
                  : styles.headLocked,
              ]}
            >
              <AppIcon
                value={node.emoji}
                fallback="⭐"
                style={[styles.headEmoji, state === 'locked' && styles.dim]}
              />
            </View>
          )}
          <View style={styles.headText}>
            <Text
              style={styles.title}
              numberOfLines={1}
            >
              {node.title}
            </Text>
            <Text
              style={[styles.status, state !== 'locked' && { color: project.color }]}
              numberOfLines={1}
            >
              {statusLine}
            </Text>
          </View>
        </View>

        {state === 'open' && !byHand && (
          <>
            <View style={styles.bigRow}>
              <Text
                style={styles.big}
                numberOfLines={1}
              >
                {progress.short}
              </Text>
              <Text style={styles.percent}>{Math.round(progress.progress * 100)}%</Text>
            </View>
            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  { width: `${Math.round(progress.progress * 100)}%`, backgroundColor: project.color },
                ]}
              />
            </View>
          </>
        )}

        <Row
          label="Unlocks when"
          value={describeCondition(condition, context)}
        />
        {windowed && (
          <Row
            label="Counts from"
            value={node.window === 'allTime' ? 'All time' : 'When it opens'}
          />
        )}
        {parents.length > 0 && (
          <Row
            label="Needed first"
            value={parents.map(item => `${item.unlockedAt != null ? '✓ ' : ''}${item.title}`).join(', ')}
          />
        )}
        {children.length > 0 && (
          <Row
            label="Leads to"
            value={children.map(item => item.title).join(', ')}
          />
        )}
        {node.note ? (
          <Text
            style={styles.note}
            numberOfLines={3}
          >
            {node.note}
          </Text>
        ) : null}

        {primary && (
          <Button
            variant="primary"
            style={styles.primary}
            onPress={primary.onPress}
          >
            {primary.label}
          </Button>
        )}
        <View style={styles.buttons}>
          <Button
            style={styles.flex}
            onPress={() => go(() => navigation.navigate('ProjectNodeForm', { projectId: project.id, nodeId: node.id }))}
          >
            Edit
          </Button>
          <Button
            style={styles.flex}
            onPress={() =>
              go(() => navigation.navigate('ProjectNodeForm', { projectId: project.id, parentId: node.id }))
            }
          >
            + Next
          </Button>
        </View>
      </View>
    </AppModal>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text
        style={styles.rowLabel}
        numberOfLines={1}
      >
        {label}
      </Text>
      <Text
        style={styles.rowValue}
        numberOfLines={2}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    backgroundColor: Colors.bg.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: Colors.border.dim,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  grab: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border.light,
    alignSelf: 'center',
    marginBottom: 14,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headLocked: {
    backgroundColor: Colors.bg.darker,
    borderColor: Colors.border.dim,
    borderStyle: 'dashed',
    borderWidth: 2,
  },
  headEmoji: { fontSize: 24 },
  dim: { opacity: 0.35 },
  headText: { flex: 1, minWidth: 0 },
  title: { color: Colors.text.primary, fontSize: 20, fontWeight: '700' },
  status: { color: Colors.text.muted, fontSize: 12, marginTop: 2 },
  bigRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 16, marginBottom: 6, gap: 8 },
  big: { color: Colors.text.primary, fontSize: 26, fontWeight: '800', flexShrink: 1 },
  percent: { color: Colors.text.light, fontSize: 13, marginLeft: 'auto', flexShrink: 0 },
  track: { height: 8, borderRadius: 4, backgroundColor: Colors.border.default, overflow: 'hidden', marginBottom: 10 },
  fill: { height: '100%', borderRadius: 4 },
  row: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border.default,
  },
  rowLabel: { color: Colors.text.muted, fontSize: 13, flexShrink: 0, minWidth: 96 },
  rowValue: { color: Colors.text.primary, fontSize: 13, flex: 1, textAlign: 'right' },
  note: { color: Colors.text.light, fontSize: 13, marginTop: 6 },
  primary: { marginTop: 14 },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 8 },
  flex: { flex: 1 },
});
