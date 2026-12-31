import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SheetDialog } from '../../../components/sheet-dialog';
import { Text } from '../../../components/text';
import { useSettingsStore } from '../../../store/settings-store';
import { Colors } from '../../../utils/colors';
import { DEFAULT_PROJECT_TIME, type ProjectInfo } from '../../../utils/project-time-utils';

interface Props {
  project: ProjectInfo;
  projects: ProjectInfo[];
  /** The project this one now counts for. */
  onJoined: (key: string) => void;
  onClose: () => void;
}

/** Says that two names are the same project, or takes that back. No log or sub-behavior changes. */
export function SameProjectSheet({ project, projects, onJoined, onClose }: Props) {
  const { sameAs } = useSettingsStore(state => state.projectTime) ?? DEFAULT_PROJECT_TIME;
  const setProjectTime = useSettingsStore(state => state.setProjectTime);
  const split = (key: string) => {
    const { [key]: _joined, ...rest } = sameAs;
    setProjectTime({ sameAs: rest });
  };
  const row = (id: string, label: string, color: string, action: string, onPress: () => void) => (
    <Pressable
      key={id}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text
        style={styles.label}
        numberOfLines={1}
      >
        {label}
      </Text>
      <Text
        style={styles.action}
        numberOfLines={1}
      >
        {action}
      </Text>
    </Pressable>
  );

  return (
    <SheetDialog
      title={`Same as ${project.label}`}
      hint="Two names for one project add up here. Your logs and sub-behaviors stay as they are."
      onClose={onClose}
    >
      <View>
        {project.alsoNamed.map(({ key, label }) => row(key, label, project.color, 'Split off', () => split(key)))}
        {projects
          .filter(other => other.key !== project.key)
          .map(other =>
            row(other.key, other.label, other.color, 'Same project', () => {
              setProjectTime({ sameAs: { ...sameAs, [project.key]: other.key } });
              onJoined(other.key);
            }),
          )}
      </View>
    </SheetDialog>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  pressed: { opacity: 0.7 },
  dot: { width: 11, height: 11, borderRadius: 4 },
  label: { flex: 1, minWidth: 0, color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  action: { flexShrink: 0, color: Colors.text.light, fontSize: 13, fontWeight: '600' },
});
