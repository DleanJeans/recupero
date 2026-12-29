import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button } from '../../components/button';
import { ColumnFlow } from '../../components/column-flow';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text, TextInput } from '../../components/text';
import { useDiscardGuard } from '../../hooks/use-discard-guard';
import { useCuesStore } from '../../store/cues-store';
import type { BodySensationId } from '../../types/cue';
import type { RootStackParamList } from '../../types/navigation';
import { applyBodySensationsToNeeds } from '../../utils/body-need-utils';
import { Colors } from '../../utils/colors';
import { findBodyLogTs } from '../../utils/cue-utils';
import { BodySensationGrid } from './components/body-sensation-grid';
import { BodyStartTime } from './components/body-start-time';
import { BodySuggestions } from './components/body-suggestions';

export function BodyLogScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const logBodySensation = useCuesStore(state => state.logBodySensation);
  const updateBodyNote = useCuesStore(state => state.updateBodyNote);
  const updateBodyLogTime = useCuesStore(state => state.updateBodyLogTime);
  const [selected, setSelected] = useState<BodySensationId | undefined>();
  const [bodyLogId, setBodyLogId] = useState<string | undefined>();
  // Read after bodyLogId is declared: reading it earlier crashed the screen as soon as a sensation was tapped
  const bodyLogTs = useCuesStore(state => findBodyLogTs(state.bodyLogs, bodyLogId));
  const [note, setNote] = useState('');
  // Only the note waits for Done; the sensation and its time are saved as you tap
  const leave = useDiscardGuard(note.trim() !== '');

  const handleSelect = (sensation: BodySensationId) => {
    if (bodyLogId) updateBodyNote(bodyLogId, note);
    setBodyLogId(logBodySensation(sensation));
    // Feeling hungry, thirsty or tired means that need just reached its craving line.
    applyBodySensationsToNeeds([sensation]);
    setSelected(sensation);
    setNote('');
  };

  const handleDone = () => {
    if (bodyLogId) updateBodyNote(bodyLogId, note);
    leave();
    navigation.goBack();
  };

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader title="Body" />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <ColumnFlow gap={18}>
          <View style={styles.section}>
            <CueSectionLabel>What is your body telling you?</CueSectionLabel>
            <BodySensationGrid
              selected={selected}
              onSelect={handleSelect}
            />
            <Text style={styles.immediateHint}>Tapping a sensation logs it immediately.</Text>
          </View>

          {selected && (
            <View style={styles.section}>
              <CueSectionLabel>Suggested for this sensation</CueSectionLabel>
              <BodySuggestions sensation={selected} />
            </View>
          )}

          {selected && bodyLogId && bodyLogTs != null && (
            <View style={styles.section}>
              <CueSectionLabel>When did it start?</CueSectionLabel>
              <BodyStartTime
                ts={bodyLogTs}
                onChange={ts => updateBodyLogTime(bodyLogId, ts)}
              />
            </View>
          )}

          {selected && (
            <View style={styles.section}>
              <CueSectionLabel>Note · optional</CueSectionLabel>
              <TextInput
                style={styles.noteInput}
                value={note}
                onChangeText={setNote}
                placeholder="Where, how strong, since when?"
                placeholderTextColor={Colors.text.faint}
                multiline
                textAlignVertical="top"
              />
            </View>
          )}
        </ColumnFlow>
        <Button
          variant="primary"
          onPress={handleDone}
        >
          Done
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  content: { gap: 18, paddingHorizontal: 16, paddingBottom: 32 },
  section: { gap: 9 },
  immediateHint: { color: Colors.text.faint, fontSize: 11, textAlign: 'center' },
  noteInput: {
    minHeight: 96,
    color: Colors.text.primary,
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    padding: 13,
    fontSize: 14,
  },
});
