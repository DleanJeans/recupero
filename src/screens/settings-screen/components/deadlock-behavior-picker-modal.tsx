import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CueBehaviorPicker } from '../../../components/cues/cue-behavior-picker';
import { FullScreenModal } from '../../../components/full-screen-modal';
import { Text } from '../../../components/text';
import { useDeadlockStore } from '../../../store/deadlock-store';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { syncDeadlock } from '../../../utils/deadlock-sync';

interface DeadlockBehaviorPickerModalProps {
  onClose: () => void;
}

/** Picks the behaviour that Deadlock matches are logged to, or turns match logging off. */
export function DeadlockBehaviorPickerModal({ onClose }: DeadlockBehaviorPickerModalProps) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const behaviorId = useDeadlockStore(state => state.behaviorId);
  const setBehaviorId = useDeadlockStore(state => state.setBehaviorId);

  // The modal sits over Settings, so close it before opening the behaviour's details.
  const openDetails = (id: string) => {
    onClose();
    navigation.navigate('BehaviorLog', { behaviorId: id, initialMode: 'details' });
  };

  const choose = (id: string | undefined) => {
    setBehaviorId(id);
    syncDeadlock({ force: true });
    onClose();
  };

  return (
    <FullScreenModal
      title="Log Deadlock matches to"
      onClose={onClose}
    >
      <View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]}>
        <Pressable
          style={({ pressed }) => [styles.off, pressed && styles.pressed]}
          onPress={() => choose(undefined)}
          accessibilityRole="button"
        >
          <Text style={styles.offText}>Don't log matches (reminders only)</Text>
        </Pressable>
        <CueBehaviorPicker
          selectedIds={behaviorId ? [behaviorId] : []}
          multiple={false}
          fill
          onBehaviorLongPress={openDetails}
          onChange={ids => choose(ids[0])}
        />
      </View>
    </FullScreenModal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, paddingHorizontal: 16, gap: 12 },
  off: { backgroundColor: Colors.bg.input, borderRadius: 10, padding: 14 },
  offText: { color: Colors.text.secondary, fontSize: 14 },
  pressed: { opacity: 0.7 },
});
