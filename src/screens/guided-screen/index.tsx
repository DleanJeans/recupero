import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenFrame } from '../../components/screen-frame';
import { Text } from '../../components/text';
import { useGuidedRun } from '../../hooks/use-guided-run';
import { useGuidedRoutinesStore } from '../../store/guided-routines-store';
import type { GuidedRoutine } from '../../types/guided-routine';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { canRunRoutines, missingRunPermissions, startGuidedRun } from '../../utils/guided-run';
import { RoutineRow } from './components/routine-row';

/** Guided routines: one big Start that keeps you on the thing. */
export function GuidedScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const routines = useGuidedRoutinesStore(state => state.routines);
  const { run, refresh } = useGuidedRun();

  const open = (routine: GuidedRoutine) => navigation.navigate('GuidedRoutine', { routineId: routine.id });

  const play = (routine: GuidedRoutine) => {
    // Missing permissions are explained on the routine's own screen
    if (!run && missingRunPermissions(routine).length === 0) {
      startGuidedRun(routine);
      setTimeout(refresh, 300);
    }
    open(routine);
  };

  return (
    <ScreenFrame
      title="Guided"
      onClose={navigation.goBack}
    >
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]}>
        {routines.map(routine => (
          <RoutineRow
            key={routine.id}
            routine={routine}
            running={run?.routineId === routine.id}
            onOpen={() => open(routine)}
            onPlay={() => play(routine)}
          />
        ))}
        {canRunRoutines ? (
          <>
            {routines.length === 0 ? (
              <Pressable
                style={styles.add}
                onPress={() => navigation.navigate('GuidedRoutineForm', { template: 'quick-nap' })}
                accessibilityRole="button"
              >
                <Text style={styles.addEmoji}>😴</Text>
                <Text style={styles.addText}>Set up Quick nap</Text>
              </Pressable>
            ) : null}
            <Pressable
              style={styles.add}
              onPress={() => navigation.navigate('GuidedRoutineForm')}
              accessibilityRole="button"
            >
              <Ionicons
                name="add"
                size={20}
                color={Colors.text.secondary}
              />
              <Text style={styles.addText}>New routine</Text>
            </Pressable>
          </>
        ) : (
          <Text style={styles.note}>Guided routines start on the Android app for now.</Text>
        )}
      </ScrollView>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 10, width: '100%', maxWidth: 560, alignSelf: 'center' },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border.light,
  },
  addEmoji: { fontSize: 18 },
  addText: { color: Colors.text.secondary, fontSize: 15, fontWeight: '600' },
  note: { color: Colors.text.muted, fontSize: 13, textAlign: 'center', marginTop: 8 },
});
