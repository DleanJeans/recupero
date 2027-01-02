import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStartTwoMinute } from '../hooks/use-start-two-minute';
import { useBehaviorMenuStore } from '../store/behavior-menu-store';
import { useBehaviorStore } from '../store/behavior-store';
import { useChecklistSelectionStore } from '../store/checklist-selection-store';
import type { BehaviorEntry } from '../types/behavior';
import type { RootStackParamList } from '../types/navigation';
import { isArchived } from '../utils/archive-utils';
import {
  type BehaviorMenuRow,
  getBehaviorMenuRows,
  getEditScreen,
  getQuickMenuPosition,
  QUICK_MENU_WIDTH,
} from '../utils/behavior-menu-utils';
import { Colors } from '../utils/colors';
import { confirmFinishBatch } from '../utils/finish-batch';
import { isTwoMinuteOn } from '../utils/sprint-utils';
import { Text } from './text';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const ROWS: Record<Exclude<BehaviorMenuRow, 'divider'>, { icon: IoniconName; label: string }> = {
  log: { icon: 'add-circle-outline', label: 'Log' },
  'two-minute': { icon: 'stopwatch-outline', label: '2-minute' },
  edit: { icon: 'create-outline', label: 'Edit' },
  details: { icon: 'time-outline', label: 'Details' },
  more: { icon: 'ellipsis-horizontal', label: 'More…' },
  back: { icon: 'chevron-back', label: 'Back' },
  'finish-batch': { icon: 'checkmark-done-outline', label: 'Finish batch' },
  select: { icon: 'checkbox-outline', label: 'Select' },
  archive: { icon: 'archive-outline', label: 'Archive' },
  unarchive: { icon: 'arrow-undo-outline', label: 'Unarchive' },
  'move-logs': { icon: 'git-merge-outline', label: 'Move logs to…' },
  delete: { icon: 'trash-outline', label: 'Delete…' },
};

interface Props {
  behavior: BehaviorEntry;
  showSelect: boolean;
  onMerge: () => void;
}

/** A behaviour's dropdown: the quick page on tap, the rest behind "More…" or a long press. It floats. */
export function BehaviorMenuDropdown({ behavior, showSelect, onMerge }: Props) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  const menu = useBehaviorMenuStore(state => state.menu);
  const setPage = useBehaviorMenuStore(state => state.setPage);
  const close = useBehaviorMenuStore(state => state.close);
  const twoMinute = useBehaviorStore(state => isTwoMinuteOn(behavior, state.categories));
  const archiveBehavior = useBehaviorStore(state => state.archiveBehavior);
  const unarchiveBehavior = useBehaviorStore(state => state.unarchiveBehavior);
  const removeBehavior = useBehaviorStore(state => state.removeBehavior);
  const startSelection = useChecklistSelectionStore(state => state.start);
  const sprint = useStartTwoMinute(behavior.id);

  if (!menu) return null;

  const run = (action: () => void) => () => {
    close();
    action();
  };
  const open = (initialMode: 'log' | 'details') =>
    run(() => navigation.navigate('BehaviorLog', { behaviorId: behavior.id, initialMode }));

  const actions: Record<Exclude<BehaviorMenuRow, 'divider'>, () => void> = {
    log: open('log'),
    'two-minute': run(sprint.start),
    edit: run(() => navigation.navigate(getEditScreen(behavior), { behaviorId: behavior.id })),
    details: open('details'),
    more: () => setPage('more'),
    back: () => setPage('quick'),
    'finish-batch': run(() => confirmFinishBatch(behavior)),
    select: run(() => startSelection(behavior.id)),
    archive: run(() => archiveBehavior(behavior.id)),
    unarchive: run(() => unarchiveBehavior(behavior.id)),
    'move-logs': onMerge,
    delete: run(() =>
      Alert.alert('Remove Behavior', `Remove "${behavior.name}"? Its logs are deleted too.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => removeBehavior(behavior.id) },
      ]),
    ),
  };

  // A card without the quick page names what Edit changes, as this is its only menu
  const labels: Partial<Record<BehaviorMenuRow, string>> = {
    edit: menu.hasQuick ? undefined : behavior.batch ? 'Edit batch' : behavior.meal ? 'Edit meal' : undefined,
    'two-minute': sprint.hasTimer ? 'Open timer' : undefined,
  };

  const rows = getBehaviorMenuRows({
    page: menu.page,
    hasQuick: menu.hasQuick,
    twoMinute,
    batch: Boolean(behavior.batch),
    archived: isArchived(behavior),
    canSelect: showSelect,
    hasLogs: behavior.logs.length > 0,
  });

  return (
    <Modal
      visible
      transparent
      // The press's window coordinates include the system bars
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={close}
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={close}
        accessibilityLabel="Close menu"
      />
      <View
        style={[
          styles.menu,
          getQuickMenuPosition(menu.card, menu.fingerX, height, window, insets),
          height === 0 && styles.measuring,
        ]}
        onLayout={e => setHeight(e.nativeEvent.layout.height)}
      >
        {rows.map((row, index) =>
          row === 'divider' ? (
            <View
              // The list never reorders while it is shown
              key={`divider-${index}`}
              style={styles.divider}
            />
          ) : (
            <MenuRow
              key={row}
              icon={ROWS[row].icon}
              label={labels[row] ?? ROWS[row].label}
              danger={row === 'delete'}
              opensPage={row === 'more'}
              onPress={actions[row]}
            />
          ),
        )}
      </View>
    </Modal>
  );
}

interface MenuRowProps {
  icon: IoniconName;
  label: string;
  danger: boolean;
  /** Draws an arrow: the row opens another page of the menu. */
  opensPage: boolean;
  onPress: () => void;
}

function MenuRow({ icon, label, danger, opensPage, onPress }: MenuRowProps) {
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
        color={danger ? Colors.type.undesirable : Colors.text.secondary}
      />
      <Text
        style={[styles.label, danger && styles.danger]}
        numberOfLines={1}
      >
        {label}
      </Text>
      {opensPage && (
        <Ionicons
          name="chevron-forward"
          size={16}
          color={Colors.text.muted}
        />
      )}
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
  danger: { color: Colors.type.undesirable },
  divider: { height: 1, marginVertical: 4, marginHorizontal: 8, backgroundColor: Colors.border.dark },
});
