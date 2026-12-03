import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from '../../components/app-icon';
import { BackButton } from '../../components/back-button';
import { Button } from '../../components/button';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text } from '../../components/text';
import { useProjectContext } from '../../hooks/use-project-context';
import { useProjectsStore } from '../../store/projects-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { getProjectSummary } from '../../utils/project-utils';
import { CanvasView } from './components/canvas-view';
import { LayoutSheet } from './components/layout-sheet';
import { NodeSheet } from './components/node-sheet';
import { TreeView } from './components/tree-view';

type ProjectTreeRoute = NativeStackScreenProps<RootStackParamList, 'ProjectTree'>['route'];

export function ProjectTreeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { projectId } = useRoute<ProjectTreeRoute>().params;
  const project = useProjectsStore(useCallback(s => s.projects.find(item => item.id === projectId), [projectId]));
  const context = useProjectContext();
  const [selectedId, setSelectedId] = useState<string>();
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [arranging, setArranging] = useState(false);
  const summary = useMemo(() => (project ? getProjectSummary(project, context) : undefined), [project, context]);

  if (!project || !summary) {
    return (
      <SafeAreaView
        style={styles.container}
        edges={['top', 'left', 'right']}
      >
        <View style={styles.header}>
          <BackButton />
        </View>
        <Text style={styles.empty}>This project was deleted.</Text>
      </SafeAreaView>
    );
  }

  const canvas = project.mode === 'canvas';
  const selectedNode = project.nodes.find(node => node.id === selectedId);
  const percent = summary.total > 0 ? Math.round((summary.unlocked / summary.total) * 100) : 0;
  const addNode = () => navigation.navigate('ProjectNodeForm', { projectId: project.id });

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <View style={styles.header}>
        <BackButton />
        <AppIcon
          value={project.emoji}
          size={18}
        />
        <Text
          style={styles.title}
          numberOfLines={1}
        >
          {project.name}
        </Text>
        {canvas && (
          <Button
            size="sm"
            active={arranging}
            onPress={() => setArranging(value => !value)}
            accessibilityLabel={arranging ? 'Done moving nodes' : 'Move nodes'}
          >
            {arranging ? 'Done' : 'Move nodes'}
          </Button>
        )}
        <Button
          variant="icon"
          onPress={() => setLayoutOpen(true)}
          accessibilityLabel="Layout"
        >
          <Ionicons
            name="git-network-outline"
            size={22}
            color={Colors.text.secondary}
          />
        </Button>
        <Button
          variant="icon"
          onPress={() => navigation.navigate('ProjectForm', { projectId: project.id })}
          accessibilityLabel="Edit project"
        >
          <Ionicons
            name="pencil"
            size={20}
            color={Colors.text.secondary}
          />
        </Button>
      </View>

      <View style={styles.summary}>
        <View style={styles.summaryRow}>
          <Text
            style={styles.summaryText}
            numberOfLines={1}
          >
            <Text style={{ color: project.color, fontWeight: '700' }}>{summary.unlocked}</Text> of {summary.total}{' '}
            unlocked
          </Text>
          <Text style={styles.summaryPercent}>{percent}%</Text>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${percent}%`, backgroundColor: project.color }]} />
        </View>
        <Text
          style={styles.summarySub}
          numberOfLines={1}
        >
          {summary.closest
            ? `Closest: ${summary.closest.node.title} · ${summary.closest.progress.short}`
            : summary.total === 0
              ? 'Add the first node to start the tree'
              : summary.unlocked === summary.total
                ? 'Every node unlocked 🎉'
                : 'Nothing open right now'}
        </Text>
      </View>

      {project.nodes.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyEmoji}>🌱</Text>
          <Text style={styles.empty}>
            A node unlocks when a behaviour hits a rank or log count, a macro total or goal streak is reached, or a task
            is done.
          </Text>
        </View>
      ) : canvas ? (
        <CanvasView
          project={project}
          context={context}
          selectedId={selectedId}
          arranging={arranging}
          onPressNode={setSelectedId}
        />
      ) : (
        <TreeView
          project={project}
          context={context}
          selectedId={selectedId}
          bottomPadding={110 + insets.bottom}
          onPressNode={setSelectedId}
        />
      )}

      {!arranging && (
        <Button
          variant="primary"
          style={[styles.fab, { bottom: 24 + insets.bottom }]}
          onPress={addNode}
          accessibilityLabel="Add node"
        >
          + Node
        </Button>
      )}

      {selectedNode && (
        <NodeSheet
          project={project}
          node={selectedNode}
          context={context}
          onClose={() => setSelectedId(undefined)}
        />
      )}
      {layoutOpen && (
        <LayoutSheet
          project={project}
          onClose={() => setLayoutOpen(false)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingTop: 8, paddingBottom: 6 },
  title: { flex: 1, color: Colors.text.primary, fontSize: 22, fontWeight: '700' },
  summary: {
    marginHorizontal: 16,
    marginBottom: 6,
    backgroundColor: Colors.bg.card,
    borderWidth: 1,
    borderColor: Colors.border.default,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  summaryText: { color: Colors.text.primary, fontSize: 13, flexShrink: 1 },
  summaryPercent: { color: Colors.text.muted, fontSize: 13, flexShrink: 0 },
  track: { height: 5, borderRadius: 3, backgroundColor: Colors.border.default, overflow: 'hidden', marginVertical: 7 },
  fill: { height: '100%', borderRadius: 3 },
  summarySub: { color: Colors.text.muted, fontSize: 12 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 10 },
  emptyEmoji: { fontSize: 40 },
  empty: { color: Colors.text.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  fab: { position: 'absolute', right: 18, borderRadius: 16, paddingHorizontal: 20 },
});
