import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from '../../components/app-icon';
import { Button } from '../../components/button';
import { ColumnFlow } from '../../components/column-flow';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text } from '../../components/text';
import { useProjectContext } from '../../hooks/use-project-context';
import { useProjectsStore } from '../../store/projects-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { getProjectSummary } from '../../utils/project-utils';

/** Every skill-tree project with its progress and closest open node. */
export function ProjectsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const projects = useProjectsStore(s => s.projects);
  const context = useProjectContext();

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title="Projects"
        showBalance={false}
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]}>
        <ColumnFlow gap={10}>
          {projects.length === 0 && (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyEmoji}>🌳</Text>
              <Text style={styles.empty}>
                A project is a skill tree. Its nodes unlock by themselves as you log: a rank, a number of logs, a macro
                total, goal days, or a finished task.
              </Text>
            </View>
          )}
          {projects.map(project => {
            const summary = getProjectSummary(project, context);
            const percent = summary.total > 0 ? Math.round((summary.unlocked / summary.total) * 100) : 0;
            return (
              <Pressable
                key={project.id}
                style={styles.card}
                onPress={() => navigation.navigate('ProjectTree', { projectId: project.id })}
                accessibilityRole="button"
                accessibilityLabel={`${project.name}, ${summary.unlocked} of ${summary.total} unlocked`}
              >
                <View style={styles.top}>
                  <View style={[styles.emojiTile, { backgroundColor: `${project.color}33` }]}>
                    <AppIcon
                      value={project.emoji}
                      style={styles.emoji}
                    />
                  </View>
                  <Text
                    style={styles.name}
                    numberOfLines={1}
                  >
                    {project.name}
                  </Text>
                  <Text
                    style={styles.count}
                    numberOfLines={1}
                  >
                    {summary.unlocked}/{summary.total}
                  </Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${percent}%`, backgroundColor: project.color }]} />
                </View>
                <View style={styles.nextRow}>
                  <Text
                    style={styles.next}
                    numberOfLines={1}
                  >
                    {summary.closest
                      ? `Next: ${summary.closest.node.title}`
                      : summary.total === 0
                        ? 'No nodes yet'
                        : summary.unlocked === summary.total
                          ? 'Complete 🎉'
                          : 'Nothing open'}
                  </Text>
                  {summary.closest && (
                    <Text
                      style={styles.nextValue}
                      numberOfLines={1}
                    >
                      {summary.closest.progress.short}
                    </Text>
                  )}
                </View>
              </Pressable>
            );
          })}
          <Button onPress={() => navigation.navigate('ProjectForm')}>+ New project</Button>
        </ColumnFlow>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  content: { gap: 10, paddingHorizontal: 16 },
  emptyWrap: { alignItems: 'center', gap: 10, paddingVertical: 40, paddingHorizontal: 16 },
  emptyEmoji: { fontSize: 40 },
  empty: { color: Colors.text.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  card: {
    backgroundColor: Colors.bg.card,
    borderWidth: 1,
    borderColor: Colors.border.default,
    borderRadius: 16,
    padding: 12,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  emojiTile: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 23 },
  name: { flex: 1, color: Colors.text.primary, fontSize: 16, fontWeight: '700' },
  count: { color: Colors.text.light, fontSize: 13, flexShrink: 0, minWidth: 32, textAlign: 'right' },
  track: { height: 5, borderRadius: 3, backgroundColor: Colors.border.default, overflow: 'hidden', marginTop: 10 },
  fill: { height: '100%', borderRadius: 3 },
  nextRow: { flexDirection: 'row', gap: 8, marginTop: 7 },
  next: { flex: 1, color: Colors.text.muted, fontSize: 12 },
  nextValue: { color: Colors.text.light, fontSize: 12, flexShrink: 0 },
});
