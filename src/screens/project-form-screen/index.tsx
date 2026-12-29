import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/button';
import { ColumnFlow } from '../../components/column-flow';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { EmojiPicker } from '../../components/emoji-picker';
import { FormActions } from '../../components/form-actions';
import { SafeAreaView } from '../../components/safe-area-view';
import { TextInput } from '../../components/text';
import { useDiscardGuard, useFormChanged } from '../../hooks/use-discard-guard';
import { useProjectsStore } from '../../store/projects-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { PROJECT_COLORS } from '../../utils/project-utils';

type ProjectFormRoute = NativeStackScreenProps<RootStackParamList, 'ProjectForm'>['route'];

export function ProjectFormScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const projectId = useRoute<ProjectFormRoute>().params?.projectId;
  const existing = useProjectsStore(useCallback(s => s.projects.find(item => item.id === projectId), [projectId]));
  const addProject = useProjectsStore(s => s.addProject);
  const updateProject = useProjectsStore(s => s.updateProject);
  const removeProject = useProjectsStore(s => s.removeProject);
  const [name, setName] = useState(existing?.name ?? '');
  const [emoji, setEmoji] = useState(existing?.emoji ?? '');
  const [color, setColor] = useState(existing?.color ?? PROJECT_COLORS[0]);
  const leave = useDiscardGuard(useFormChanged([name.trim(), emoji, color]));

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert('Name it', 'Give the project a name, like Get fit.');
      return;
    }
    const input = { name: trimmed, emoji: emoji || '🌳', color };
    if (existing) {
      updateProject(existing.id, input);
      leave();
      navigation.goBack();
    } else {
      const id = addProject(input);
      leave();
      navigation.replace('ProjectTree', { projectId: id });
    }
  };

  const handleDelete = () => {
    if (!existing) return;
    Alert.alert('Delete project?', `"${existing.name}" and its ${existing.nodes.length} nodes are removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          removeProject(existing.id);
          leave();
          navigation.navigate('Projects');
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
        title={existing ? 'Edit project' : 'New project'}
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
              nameHint={name}
              style={styles.emojiInput}
            />
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Get fit"
              placeholderTextColor={Colors.text.faint}
              maxLength={32}
            />
          </View>
          <View style={styles.section}>
            <CueSectionLabel>Colour</CueSectionLabel>
            <View style={styles.colors}>
              {PROJECT_COLORS.map(item => (
                <Pressable
                  key={item}
                  style={[styles.swatch, { backgroundColor: item }, item === color && styles.swatchOn]}
                  onPress={() => setColor(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Colour ${item}`}
                  accessibilityState={{ selected: item === color }}
                />
              ))}
            </View>
          </View>
        </ColumnFlow>
        <FormActions
          saveLabel={existing ? 'Save project' : 'Create project'}
          onSave={handleSave}
          deleteLabel="Delete project"
          onDelete={existing ? handleDelete : undefined}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  content: { gap: 18, paddingHorizontal: 16 },
  section: { gap: 9 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  emojiInput: { width: 46 },
  input: {
    flex: 1,
    height: 46,
    color: Colors.text.primary,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 0,
    fontSize: 15,
  },
  colors: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  swatch: { width: 38, height: 38, borderRadius: 19 },
  swatchOn: { borderWidth: 3, borderColor: Colors.text.primary },
});
