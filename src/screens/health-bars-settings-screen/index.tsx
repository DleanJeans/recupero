import { useNavigation } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ColumnFlow } from '../../components/column-flow';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { NeedAmountDialog } from '../../components/needs/need-amount-dialog';
import { ScreenFrame } from '../../components/screen-frame';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { useBehaviorStore } from '../../store/behavior-store';
import { useHealthBarsStore } from '../../store/health-bars-store';
import { useSettingsStore } from '../../store/settings-store';
import { useWakeBonusStore } from '../../store/wake-bonus-store';
import type { HealthBarRates } from '../../types/health-bar';
import { getActiveBehaviors } from '../../utils/archive-utils';
import { Colors } from '../../utils/colors';
import { DEFAULT_HEALTH_RATES, isWorkoutBehavior, MAX_HEALTH } from '../../utils/health-bar-utils';
import { HEALTH_RATE_SECTIONS, type HealthRateRow } from '../../utils/health-rate-rows';
import { NeedTargetGrid } from './components/need-target-grid';
import { SettingsLine } from './components/settings-line';

/** Mind and Body health bars: on or off, which bar each need hits, and every number behind them. */
export function HealthBarsSettingsScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const enabled = useHealthBarsStore(state => state.enabled);
  const setEnabled = useHealthBarsStore(state => state.setEnabled);
  const rates = useHealthBarsStore(state => state.rates);
  const setRates = useHealthBarsStore(state => state.setRates);
  const resetRates = useHealthBarsStore(state => state.resetRates);
  const targetSleepHours = useWakeBonusStore(state => state.targetSleepHours);
  const behaviors = useBehaviorStore(state => state.behaviors);
  const categories = useBehaviorStore(state => state.categories);
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const [editing, setEditing] = useState<HealthRateRow>();

  const workoutNames = useMemo(
    () =>
      getActiveBehaviors(behaviors)
        .filter(behavior => isWorkoutBehavior(behavior, categories) && !(hidePrivate && behavior.private))
        .map(behavior => behavior.name),
    [behaviors, categories, hidePrivate],
  );
  const changed = (Object.keys(DEFAULT_HEALTH_RATES) as Array<keyof HealthBarRates>).some(
    key => rates[key] !== DEFAULT_HEALTH_RATES[key],
  );

  return (
    <ScreenFrame
      title="Health bars"
      onClose={() => navigation.goBack()}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          wideContentStyle(wide, undefined, landscape),
          { paddingBottom: styles.content.paddingBottom + insets.bottom },
        ]}
      >
        <ColumnFlow gap={10}>
          <View style={styles.card}>
            <Pressable
              style={({ pressed }) => [styles.switchRow, pressed && styles.pressed]}
              onPress={() => setEnabled(!enabled)}
              accessibilityRole="switch"
              accessibilityState={{ checked: enabled }}
            >
              <View style={styles.switchText}>
                <Text style={styles.switchLabel}>Health bars (experimental)</Text>
                <Text style={styles.hint}>Shows Mind and Body on top of your needs</Text>
              </View>
              <View style={[styles.toggle, enabled && styles.toggleOn]}>
                <View style={[styles.thumb, enabled && styles.thumbOn]} />
              </View>
            </Pressable>
            <SettingsLine
              label="Max health"
              value={String(MAX_HEALTH)}
            />
            <SettingsLine
              label="Starting health"
              hint="Worked out from everything you've logged"
              value="Full history"
            />
            <SettingsLine
              label="Sleep target"
              hint="Same as the wake-up bonus"
              value={`${targetSleepHours}h`}
            />
          </View>

          <View style={styles.section}>
            <CueSectionLabel>Which bar each need hits</CueSectionLabel>
            <NeedTargetGrid />
          </View>

          {HEALTH_RATE_SECTIONS.map(section => (
            <View
              key={section.title}
              style={styles.section}
            >
              <CueSectionLabel>{section.title}</CueSectionLabel>
              <View style={styles.card}>
                {section.title === 'Workouts' ? (
                  <SettingsLine
                    first
                    label="Counts as a workout"
                    hint={
                      workoutNames.length > 0
                        ? `Muscles worked is on: ${workoutNames.join(', ')}. Cardio counts too.`
                        : 'Behaviours with Muscles worked on (none yet), and Cardio'
                    }
                    value={String(workoutNames.length)}
                  />
                ) : null}
                {section.rows.map((row, index) => (
                  <SettingsLine
                    key={row.key}
                    first={index === 0 && section.title !== 'Workouts'}
                    label={row.label}
                    hint={row.hint}
                    value={row.format(rates[row.key])}
                    tone={row.tone}
                    onPress={() => setEditing(row)}
                  />
                ))}
              </View>
            </View>
          ))}
        </ColumnFlow>
        {changed ? (
          <Pressable
            style={({ pressed }) => [styles.reset, pressed && styles.pressed]}
            onPress={resetRates}
            accessibilityRole="button"
          >
            <Text style={styles.resetText}>Reset numbers to default</Text>
          </Pressable>
        ) : null}
      </ScrollView>
      {editing ? (
        <NeedAmountDialog
          title={editing.label}
          hint={editing.question}
          min={0}
          max={editing.max}
          suffix={editing.suffix}
          initial={rates[editing.key]}
          resetLabel={`Default (${DEFAULT_HEALTH_RATES[editing.key]})`}
          onReset={() => {
            setRates({ [editing.key]: DEFAULT_HEALTH_RATES[editing.key] });
            setEditing(undefined);
          }}
          onSubmit={value => {
            setRates({ [editing.key]: value });
            setEditing(undefined);
          }}
          onClose={() => setEditing(undefined)}
        />
      ) : null}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32, gap: 10 },
  section: { gap: 10 },
  card: {
    backgroundColor: Colors.bg.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 12,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  switchText: { flex: 1, gap: 2 },
  switchLabel: { color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  hint: { color: Colors.text.muted, fontSize: 12 },
  toggle: {
    width: 44,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.border.light,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  toggleOn: { backgroundColor: Colors.status.success },
  thumb: { width: 22, height: 22, borderRadius: 11, backgroundColor: Colors.text.light },
  thumbOn: { backgroundColor: Colors.text.primary, alignSelf: 'flex-end' },
  reset: { alignSelf: 'flex-start', paddingVertical: 10, paddingHorizontal: 4 },
  resetText: { color: Colors.text.light, fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.7 },
});
