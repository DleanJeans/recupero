import { Ionicons } from '@expo/vector-icons';
import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/button';
import { ScreenFrame } from '../../components/screen-frame';
import { Text } from '../../components/text';
import { useGuidedRun } from '../../hooks/use-guided-run';
import { useGuidedRoutinesStore } from '../../store/guided-routines-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { startGuidedRun } from '../../utils/guided-run';
import { RunDone } from './components/run-done';
import { RunLive } from './components/run-live';
import { RunStart } from './components/run-start';

/** One guided routine: the big Start, the run in progress, then what got logged. */
export function GuidedRunScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { params } = useRoute<RouteProp<RootStackParamList, 'GuidedRoutine'>>();
  const insets = useSafeAreaInsets();
  const routine = useGuidedRoutinesStore(state => state.routines.find(r => r.id === params.routineId));
  const lastResult = useGuidedRoutinesStore(state => state.lastResult);
  const clearLastResult = useGuidedRoutinesStore(state => state.clearLastResult);
  const { run, now, refresh } = useGuidedRun();

  const live = run && run.routineId === params.routineId ? run : null;
  const done = !live && lastResult?.result.routineId === params.routineId ? lastResult : null;

  const start = () => {
    if (!routine) return;
    startGuidedRun(routine);
    // The native service takes a moment to start
    setTimeout(refresh, 300);
  };

  const close = () => {
    clearLastResult();
    navigation.goBack();
  };

  return (
    <ScreenFrame
      onClose={navigation.goBack}
      rightContent={
        routine && !live ? (
          <Button
            variant="icon"
            onPress={() => navigation.navigate('GuidedRoutineForm', { routineId: routine.id })}
            accessibilityLabel="Edit routine"
          >
            <Ionicons
              name="create-outline"
              size={22}
              color={Colors.text.primary}
            />
          </Button>
        ) : undefined
      }
    >
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]}>
        {!routine ? (
          <Text style={styles.gone}>This routine was deleted.</Text>
        ) : live ? (
          <RunLive
            routine={routine}
            run={live}
            now={now}
            onChanged={refresh}
          />
        ) : done ? (
          <RunDone
            routine={routine}
            result={done.result}
            logged={done.logged}
            onAgain={start}
            onClose={close}
          />
        ) : (
          <RunStart
            routine={routine}
            busy={!!run}
            onStart={start}
          />
        )}
      </ScrollView>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, width: '100%', maxWidth: 420, alignSelf: 'center' },
  gone: { color: Colors.text.muted, textAlign: 'center' },
});
