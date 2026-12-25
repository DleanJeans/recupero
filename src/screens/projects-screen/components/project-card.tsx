import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Text } from '../../../components/text';
import type { RootStackParamList } from '../../../types/navigation';
import type { Project } from '../../../types/project';
import { Colors } from '../../../utils/colors';
import { formatShortDate, getProjectSummary, type ProjectContext } from '../../../utils/project-utils';

interface ProjectCardProps {
  project: Project;
  context: ProjectContext;
}

/** One project on the Projects screen. A done one is dimmed and shows when it was finished. */
export function ProjectCard({ project, context }: ProjectCardProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const summary = getProjectSummary(project, context);
  const percent = summary.total > 0 ? Math.round((summary.unlocked / summary.total) * 100) : 0;
  const done = project.doneAt != null;
  return (
    <Pressable
      style={[styles.card, done && styles.dimmed]}
      onPress={() => navigation.navigate('ProjectTree', { projectId: project.id })}
      accessibilityRole="button"
      accessibilityLabel={`${project.name}, ${summary.unlocked} of ${summary.total} unlocked${done ? ', done' : ''}`}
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
        {done ? (
          <Text
            style={styles.done}
            numberOfLines={1}
          >
            ✓ Done {formatShortDate(project.doneAt!)}
          </Text>
        ) : (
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
        )}
        {!done && summary.closest && (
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
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg.card,
    borderWidth: 1,
    borderColor: Colors.border.default,
    borderRadius: 16,
    padding: 12,
  },
  dimmed: { opacity: 0.62 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  emojiTile: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 23 },
  name: { flex: 1, color: Colors.text.primary, fontSize: 16, fontWeight: '700' },
  count: { color: Colors.text.light, fontSize: 13, flexShrink: 0, minWidth: 32, textAlign: 'right' },
  track: { height: 5, borderRadius: 3, backgroundColor: Colors.border.default, overflow: 'hidden', marginTop: 10 },
  fill: { height: '100%', borderRadius: 3 },
  nextRow: { flexDirection: 'row', gap: 8, marginTop: 7 },
  next: { flex: 1, color: Colors.text.muted, fontSize: 12 },
  done: { flex: 1, color: Colors.type.desirable, fontSize: 12, fontWeight: '600' },
  nextValue: { color: Colors.text.light, fontSize: 12, flexShrink: 0 },
});
