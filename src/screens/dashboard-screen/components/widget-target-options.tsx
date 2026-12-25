import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../../components/button';
import { CueBehaviorPicker } from '../../../components/cues/cue-behavior-picker';
import { FullScreenModal } from '../../../components/full-screen-modal';
import { useCopingUrges } from '../../../hooks/use-coping-urges';
import { useDailyGoals } from '../../../hooks/use-daily-goals';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useChecklistsStore } from '../../../store/checklists-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { DashboardWidgetType } from '../../../types/dashboard';
import { CHECKLIST_DEFAULT_EMOJI } from '../../../utils/checklist-utils';
import { Colors } from '../../../utils/colors';
import { pickWidgetBehavior } from '../../../utils/dashboard-behavior-utils';
import { getGoalKey } from '../../../utils/dashboard-goal-utils';
import { OptionRow } from './option-row';

interface WidgetTargetOptionsProps {
  type: DashboardWidgetType;
  target?: string;
  onChange: (target: string) => void;
}

/** Which behavior, goal, checklist or craving a widget shows. Nothing for widgets without that choice. */
export function WidgetTargetOptions({ type, target, onChange }: WidgetTargetOptionsProps) {
  const insets = useSafeAreaInsets();
  const behaviors = useBehaviorStore(state => state.behaviors);
  const checklists = useChecklistsStore(state => state.checklists);
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const goals = useDailyGoals();
  const urges = useCopingUrges().items.filter(({ behavior }) => !(hidePrivate && behavior.private));
  const [picking, setPicking] = useState(false);

  if (type === 'behavior') {
    const behavior = pickWidgetBehavior(behaviors, target, hidePrivate);
    return (
      <>
        <View style={styles.box}>
          <OptionRow
            icon={behavior?.icon || '⏱️'}
            label={behavior?.name ?? 'No behavior picked'}
            selected={behavior != null}
            onPress={() => setPicking(true)}
          />
        </View>
        <Button onPress={() => setPicking(true)}>Pick another behavior</Button>
        {picking && (
          <FullScreenModal
            title="Log a behavior"
            onClose={() => setPicking(false)}
          >
            <View style={[styles.picker, { paddingBottom: 16 + insets.bottom }]}>
              <CueBehaviorPicker
                fill
                multiple={false}
                selectedIds={behavior ? [behavior.id] : []}
                onChange={([id]) => {
                  if (id) onChange(id);
                  setPicking(false);
                }}
              />
            </View>
          </FullScreenModal>
        )}
      </>
    );
  }

  const options =
    type === 'goal'
      ? goals.map(goal => ({ id: getGoalKey(goal), icon: '🎯', label: goal.label }))
      : type === 'checklist'
        ? checklists.map(({ id, emoji, name }) => ({ id, icon: emoji || CHECKLIST_DEFAULT_EMOJI, label: name }))
        : type === 'urge'
          ? urges.map(({ behavior }) => ({ id: behavior.id, icon: behavior.icon || '🔥', label: behavior.name }))
          : [];
  if (options.length === 0) return null;
  const current = target ?? options[0].id;
  return (
    <View style={styles.box}>
      {options.map(option => (
        <OptionRow
          key={option.id}
          icon={option.icon}
          label={option.label}
          selected={option.id === current}
          onPress={() => onChange(option.id)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: Colors.bg.input, borderRadius: 14, paddingHorizontal: 14 },
  picker: { flex: 1, padding: 16 },
});
