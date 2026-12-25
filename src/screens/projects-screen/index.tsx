import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/button';
import { ColumnFlow } from '../../components/column-flow';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text } from '../../components/text';
import { UndoToast } from '../../components/undo-toast';
import { useProjectContext } from '../../hooks/use-project-context';
import { useProjectsStore } from '../../store/projects-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { splitProjects } from '../../utils/project-utils';
import { ProjectCard } from './components/project-card';

/** Every skill-tree project with its progress and closest open node. */
export function ProjectsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const projects = useProjectsStore(s => s.projects);
  const context = useProjectContext();
  const [showArchived, setShowArchived] = useState(false);
  const { active, archived } = splitProjects(projects);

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
          {active.map(project => (
            <ProjectCard
              key={project.id}
              project={project}
              context={context}
            />
          ))}
          <Button onPress={() => navigation.navigate('ProjectForm')}>+ New project</Button>
          {archived.length > 0 && (
            <Pressable
              style={styles.archivedRow}
              onPress={() => setShowArchived(value => !value)}
              accessibilityRole="button"
              accessibilityState={{ expanded: showArchived }}
            >
              <Text style={styles.archivedLabel}>Archived · {archived.length}</Text>
              <Ionicons
                name={showArchived ? 'chevron-down' : 'chevron-forward'}
                size={18}
                color={Colors.text.muted}
              />
            </Pressable>
          )}
          {showArchived &&
            archived.map(project => (
              <ProjectCard
                key={project.id}
                project={project}
                context={context}
              />
            ))}
        </ColumnFlow>
      </ScrollView>
      <UndoToast />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  content: { gap: 10, paddingHorizontal: 16 },
  emptyWrap: { alignItems: 'center', gap: 10, paddingVertical: 40, paddingHorizontal: 16 },
  emptyEmoji: { fontSize: 40 },
  empty: { color: Colors.text.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  archivedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: 2,
  },
  archivedLabel: { color: Colors.text.muted, fontSize: 13, fontWeight: '700' },
});
