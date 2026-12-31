import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { CueToggle } from '../../../components/cues/cue-toggle';
import { SheetDialog } from '../../../components/sheet-dialog';
import { Text } from '../../../components/text';
import { useSettingsStore } from '../../../store/settings-store';
import { Colors } from '../../../utils/colors';
import { DEFAULT_PROJECT_TIME, type ProjectBehaviorChoice } from '../../../utils/project-time-utils';

interface Props {
  choices: ProjectBehaviorChoice[];
  onClose: () => void;
}

/** Which behaviors count on the Project time screen, and whether overlapping logs count once. */
export function ProjectTimeSheet({ choices, onClose }: Props) {
  const settings = useSettingsStore(state => state.projectTime) ?? DEFAULT_PROJECT_TIME;
  const setProjectTime = useSettingsStore(state => state.setProjectTime);
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const setBehavior = (id: string, on: boolean) =>
    setProjectTime({ behaviors: { ...settings.behaviors, [id]: on } });

  return (
    <SheetDialog
      title="Count time from"
      hint="Behaviors that share a sub-behavior name join by themselves."
      onClose={onClose}
    >
      <View>
        {choices.map(({ behavior, shares, on }) => {
          const name = hidePrivate && behavior.private ? 'Private' : behavior.name;
          return (
            <View
              key={behavior.id}
              style={styles.row}
            >
              <BehaviorIcon
                behavior={behavior}
                size={26}
              />
              <View style={styles.text}>
                <Text
                  style={styles.label}
                  numberOfLines={1}
                >
                  {name}
                </Text>
                <Text
                  style={styles.hint}
                  numberOfLines={1}
                >
                  {`${shares ? 'Shares a project' : 'No shared project'}${behavior.archivedAt != null ? ', archived' : ''}`}
                </Text>
              </View>
              <CueToggle
                value={on}
                onValueChange={value => setBehavior(behavior.id, value)}
                accessibilityLabel={`Count ${name}`}
              />
            </View>
          );
        })}
      </View>
      <View style={[styles.row, styles.divider]}>
        <View style={styles.text}>
          <Text style={styles.label}>Count overlaps once</Text>
          <Text style={styles.hint}>Automatic time wins over a log by hand</Text>
        </View>
        <CueToggle
          value={!settings.countTwice}
          onValueChange={once => setProjectTime({ countTwice: !once })}
          accessibilityLabel="Count overlaps once"
        />
      </View>
    </SheetDialog>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border.default },
  text: { flex: 1, minWidth: 0, gap: 1 },
  label: { color: Colors.text.white, fontSize: 15, fontWeight: '600' },
  hint: { color: Colors.text.muted, fontSize: 12 },
});
