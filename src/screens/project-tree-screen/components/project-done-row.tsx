import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { SheetDialog } from '../../../components/sheet-dialog';
import { Text } from '../../../components/text';
import { useProjectsStore } from '../../../store/projects-store';
import { useUndoToastStore } from '../../../store/undo-toast-store';
import type { RootStackParamList } from '../../../types/navigation';
import type { Project } from '../../../types/project';
import { Colors } from '../../../utils/colors';
import { formatShortDate, getMarkDoneHint, type ProjectSummary } from '../../../utils/project-utils';

interface ProjectDoneRowProps {
  project: Project;
  summary: ProjectSummary;
}

/** Foot of the summary card: the closest node with "Mark done", or the done date with "Reopen". */
export function ProjectDoneRow({ project, summary }: ProjectDoneRowProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const markProjectDone = useProjectsStore(s => s.markProjectDone);
  const reopenProject = useProjectsStore(s => s.reopenProject);
  const showUndo = useUndoToastStore(s => s.show);
  const [confirming, setConfirming] = useState(false);
  const complete = summary.total > 0 && summary.unlocked === summary.total;

  const markDone = () => {
    setConfirming(false);
    markProjectDone(project.id, Date.now());
    showUndo({ title: `${project.name} archived`, onUndo: () => reopenProject(project.id) });
    navigation.popTo('Projects');
  };

  if (project.doneAt != null) {
    return (
      <View style={styles.row}>
        <Text
          style={styles.done}
          numberOfLines={1}
        >
          ✓ Done {formatShortDate(project.doneAt)}
        </Text>
        <Button
          size="sm"
          onPress={() => reopenProject(project.id)}
        >
          Reopen
        </Button>
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <Text
        style={styles.next}
        numberOfLines={1}
      >
        {summary.closest
          ? `Closest: ${summary.closest.node.title} · ${summary.closest.progress.short}`
          : summary.total === 0
            ? 'Add the first node to start the tree'
            : complete
              ? 'Every node unlocked 🎉'
              : 'Nothing open right now'}
      </Text>
      <Button
        size="sm"
        variant={complete ? 'primary' : 'secondary'}
        onPress={() => setConfirming(true)}
      >
        ✓ Mark done
      </Button>
      {confirming && (
        <SheetDialog
          title="Mark as done?"
          hint={getMarkDoneHint(summary)}
          onClose={() => setConfirming(false)}
        >
          <Button
            variant="primary"
            onPress={markDone}
          >
            Mark done
          </Button>
          <Button onPress={() => setConfirming(false)}>Cancel</Button>
        </SheetDialog>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  next: { flex: 1, color: Colors.text.muted, fontSize: 12 },
  done: { flex: 1, color: Colors.type.desirable, fontSize: 13, fontWeight: '700' },
});
