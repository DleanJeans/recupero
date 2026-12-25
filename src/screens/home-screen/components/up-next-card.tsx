import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useNow } from '../../../hooks/use-now';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useSettingsStore } from '../../../store/settings-store';
import { useTimerStore } from '../../../store/timer-store';
import { type UpNextItem, useUpNextStore } from '../../../store/up-next-store';
import type { BehaviorEntry } from '../../../types/behavior';
import type { RootStackParamList } from '../../../types/navigation';
import { buildQuickLogMetadata } from '../../../utils/checklist-utils';
import { Colors } from '../../../utils/colors';
import { getBehaviorMetadataFields } from '../../../utils/metadata-calculation-utils';
import { isTimedBehavior } from '../../../utils/reminder-utils';
import { formatTime } from '../../../utils/time-utils';
import { getVisibleUpNext } from '../../../utils/up-next-utils';
import { UpNextRow } from './up-next-row';

const MAX_ROWS = 3;
const UNDO_MS = 5000;

/** What was just done from the card, offered for undo in its place. `logId` is set when it was logged. */
interface LastAction {
  item: UpNextItem;
  name: string;
  logId?: string;
}

/** Behaviours lined up by logging another one, on top of Routines until they are done, skipped or the day ends. */
export function UpNextCard() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const items = useUpNextStore(s => s.items);
  const behaviors = useBehaviorStore(s => s.behaviors);
  const hidePrivate = useSettingsStore(s => s.hidePrivate);
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const now = useNow(30_000, items.length > 0);
  const [expanded, setExpanded] = useState(false);
  const [last, setLast] = useState<LastAction>();

  useEffect(() => {
    if (!last) return;
    const id = setTimeout(() => setLast(undefined), UNDO_MS);
    return () => clearTimeout(id);
  }, [last]);

  const rows = useMemo(
    () => getVisibleUpNext(items, behaviors, now, { dayCutoffHour, hidePrivate }),
    [behaviors, dayCutoffHour, hidePrivate, items, now],
  );
  if (rows.length === 0 && !last) return null;

  const { add, remove } = useUpNextStore.getState();
  const openLogForm = (behavior: BehaviorEntry) =>
    navigation.navigate('BehaviorLog', { behaviorId: behavior.id, initialMode: 'log' });
  const handleDo = (item: UpNextItem, behavior: BehaviorEntry) => {
    if (isTimedBehavior(behavior)) {
      remove([item.id]);
      useTimerStore.getState().start(behavior.id);
      return;
    }
    const { categories, logBehavior } = useBehaviorStore.getState();
    // Something to fill in: the form, which also takes it off the queue once logged.
    if (getBehaviorMetadataFields(behavior, categories).length > 0) {
      openLogForm(behavior);
      return;
    }
    const logId = logBehavior(behavior.id, Date.now(), buildQuickLogMetadata(behavior, categories));
    remove([item.id]);
    setLast({ item, name: behavior.name, logId });
  };
  const handleSkip = (item: UpNextItem, behavior: BehaviorEntry) => {
    remove([item.id]);
    setLast({ item, name: behavior.name });
  };
  const handleUndo = () => {
    if (!last) return;
    if (last.logId) useBehaviorStore.getState().removeLog(last.item.behaviorId, last.logId);
    add([last.item]);
    setLast(undefined);
  };

  const shown = expanded ? rows : rows.slice(0, MAX_ROWS);
  const hiddenCount = rows.length - MAX_ROWS;
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>Up next</Text>
        {rows.length > 0 && <Text style={styles.title}>{rows.length}</Text>}
      </View>
      {shown.map(({ item, behavior, after }) => {
        const waiting = item.readyAt > now;
        return (
          <UpNextRow
            key={item.id}
            behavior={behavior}
            detail={waiting ? `At ${formatTime(item.readyAt)}` : `After ${after.name}`}
            waiting={waiting}
            timed={isTimedBehavior(behavior)}
            onDo={() => handleDo(item, behavior)}
            onOpen={() => openLogForm(behavior)}
            onSkip={() => handleSkip(item, behavior)}
          />
        );
      })}
      {hiddenCount > 0 && (
        <Pressable
          style={({ pressed }) => [styles.more, pressed && styles.pressed]}
          onPress={() => setExpanded(value => !value)}
          accessibilityRole="button"
        >
          <Text style={styles.moreText}>{expanded ? 'Show less' : `${hiddenCount} more`}</Text>
        </Pressable>
      )}
      {last && (
        <View style={styles.undoRow}>
          <Text
            style={styles.undoText}
            numberOfLines={1}
          >
            {last.logId ? 'Logged' : 'Skipped'} {last.name}
          </Text>
          <Pressable
            style={({ pressed }) => [styles.undo, pressed && styles.pressed]}
            onPress={handleUndo}
            accessibilityRole="button"
            accessibilityLabel={`Undo for ${last.name}`}
          >
            <Text style={styles.undoLabel}>Undo</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginBottom: 10,
    paddingTop: 10,
    paddingBottom: 6,
    paddingLeft: 12,
    paddingRight: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2c5a3a',
    backgroundColor: '#17251b',
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', paddingRight: 10 },
  title: { color: Colors.typeText.desirable, fontSize: 13, fontWeight: '700' },
  more: { minHeight: 40, justifyContent: 'center' },
  moreText: { color: Colors.typeText.desirable, fontSize: 13, fontWeight: '600' },
  undoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  undoText: { flex: 1, color: Colors.text.secondary, fontSize: 14 },
  undo: { minHeight: 44, minWidth: 56, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  undoLabel: { color: Colors.typeText.desirable, fontSize: 14, fontWeight: '700' },
  pressed: { opacity: 0.6 },
});
