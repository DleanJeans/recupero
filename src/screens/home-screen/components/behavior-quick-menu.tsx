import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../../components/text';
import { useStartTwoMinute } from '../../../hooks/use-start-two-minute';
import { useBehaviorStore } from '../../../store/behavior-store';
import type { BehaviorEntry } from '../../../types/behavior';
import type { RootStackParamList } from '../../../types/navigation';
import { getEditScreen, getQuickMenuPosition, QUICK_MENU_WIDTH, type Rect } from '../../../utils/behavior-menu-utils';
import { Colors } from '../../../utils/colors';
import { isTwoMinuteOn } from '../../../utils/sprint-utils';

interface Props {
  behavior: BehaviorEntry;
  /** The tapped card, which the menu keeps clear of. */
  card: Rect;
  /** Where along the card it was tapped. */
  fingerX: number;
  onClose: () => void;
}

/** Dropdown opened by tapping a Routines card: Log, 2-minute, Edit and Details. It floats, so no card moves. */
export function BehaviorQuickMenu({ behavior, card, fingerX, onClose }: Props) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  const twoMinute = useBehaviorStore(state => isTwoMinuteOn(behavior, state.categories));
  const sprint = useStartTwoMinute(behavior.id);

  const run = (action: () => void) => () => {
    onClose();
    action();
  };
  const open = (initialMode: 'log' | 'details') =>
    run(() => navigation.navigate('BehaviorLog', { behaviorId: behavior.id, initialMode }));

  return (
    <Modal
      visible
      transparent
      // The tap's window coordinates include the system bars
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        accessibilityLabel="Close menu"
      />
      <View
        style={[
          styles.menu,
          getQuickMenuPosition(card, fingerX, height, window, insets),
          height === 0 && styles.measuring,
        ]}
        onLayout={e => setHeight(e.nativeEvent.layout.height)}
      >
        <MenuRow
          icon="add-circle-outline"
          label="Log"
          onPress={open('log')}
        />
        {twoMinute && (
          <MenuRow
            icon="stopwatch-outline"
            label={sprint.hasTimer ? 'Open timer' : '2-minute'}
            onPress={run(sprint.start)}
          />
        )}
        <MenuRow
          icon="create-outline"
          label="Edit"
          onPress={run(() => navigation.navigate(getEditScreen(behavior), { behaviorId: behavior.id }))}
        />
        <View style={styles.divider} />
        <MenuRow
          icon="time-outline"
          label="Details"
          onPress={open('details')}
        />
      </View>
    </Modal>
  );
}

interface MenuRowProps {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
}

function MenuRow({ icon, label, onPress }: MenuRowProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      onPress={onPress}
      accessibilityRole="menuitem"
      accessibilityLabel={label}
    >
      <Ionicons
        name={icon}
        size={20}
        color={Colors.text.secondary}
      />
      <Text
        style={styles.label}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  menu: {
    position: 'absolute',
    width: QUICK_MENU_WIDTH,
    padding: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border.dark,
    backgroundColor: Colors.bg.elevated,
    shadowColor: Colors.bg.black,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.6,
    shadowRadius: 14,
    elevation: 12,
  },
  // Hidden for the one frame before its height is known, so it never jumps
  measuring: { opacity: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 12, borderRadius: 10 },
  rowPressed: { backgroundColor: 'rgba(255,255,255,0.1)' },
  label: { flex: 1, color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  divider: { height: 1, marginVertical: 4, marginHorizontal: 8, backgroundColor: Colors.border.dark },
});
