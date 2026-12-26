import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { XPBar } from '../../../components/xp-bar';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useSettingsStore } from '../../../store/settings-store';
import { useWakeBonusStore } from '../../../store/wake-bonus-store';
import { Colors } from '../../../utils/colors';
import { getEffectiveXp } from '../../../utils/xp-utils';

interface Props {
  selectedCategoryId: string | null;
  motionEnabled?: boolean;
}
export function CategoryXPBar({ selectedCategoryId, motionEnabled = true }: Props) {
  const behaviors = useBehaviorStore(s => s.behaviors);
  const categories = useBehaviorStore(s => s.categories);
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  // The wake-up bonus changes XP without changing any behaviour.
  const wakeRule = useWakeBonusStore(s => `${s.enabled}:${s.plateauHours}:${s.targetSleepHours}`);

  const xp = useMemo(() => {
    if (selectedCategoryId === null) return 0;
    let total = 0;
    for (const behavior of behaviors) {
      if (behavior.categoryId !== selectedCategoryId || !behavior.xpEnabled) continue;
      const effectiveXp = getEffectiveXp(behavior, Date.now(), dayCutoffHour);
      if (effectiveXp > 0) total += effectiveXp;
    }
    return total;
  }, [behaviors, dayCutoffHour, selectedCategoryId, wakeRule]);

  if (selectedCategoryId === null) return null;

  const category = categories.find(c => c.id === selectedCategoryId);
  if (!category) return null;

  if (xp === 0) return null;

  return (
    <View style={styles.section}>
      <View style={styles.row}>
        <AppIcon
          value={category.emoji}
          style={styles.emoji}
        />
        <View style={styles.barContainer}>
          <XPBar
            xp={xp}
            motionEnabled={motionEnabled}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginHorizontal: 16,
    marginBottom: 8,
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emoji: {
    fontSize: 16,
    width: 22,
    textAlign: 'center',
    color: Colors.text.primary,
  },
  barContainer: {
    flex: 1,
  },
});
