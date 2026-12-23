import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAdenosine } from '../../hooks/use-adenosine';
import { useNeedLevels } from '../../hooks/use-need-levels';
import { useSunlight } from '../../hooks/use-sunlight';
import { useAdenosineStore } from '../../store/adenosine-store';
import { useHealthBarsStore } from '../../store/health-bars-store';
import { useHealthStore } from '../../store/health-store';
import { useNeedsStore } from '../../store/needs-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { toDateString } from '../../utils/date-utils';
import { formatNeedPause } from '../../utils/need-pause-utils';
import { formatNextCraving, formatTimerFull, getPanelOrder, type PanelRowKey } from '../../utils/need-utils';
import { formatCompactDate, formatTime } from '../../utils/time-utils';
import { CueSectionLabel } from '../cues/cue-section-label';
import { HealthBars } from '../health/health-bars';
import { Text } from '../text';
import { AdenosineBarRow } from './adenosine-bar-row';
import { AzmBarRow } from './azm-bar-row';
import { NeedBarRow } from './need-bar-row';
import { SunlightBarRow } from './sunlight-bar-row';

interface NeedsPanelProps {
  /** Section label. Defaults to "Needs". */
  title?: string;
  /** Rows to leave out, e.g. needs already shown with their coping urges. */
  excludeIds?: string[];
  /** Only these rows, without the header or card: for embedding one need inside another card. */
  onlyIds?: string[];
}

/** Need bars (plus Cardio and today's sunlight) on the Cravings tab, with sort, History and settings. */
export function NeedsPanel({ title = 'Needs', excludeIds, onlyIds }: NeedsPanelProps = {}) {
  const { needs, now } = useNeedLevels();
  const sunlight = useSunlight();
  const adenosine = useAdenosine();
  const adenosineEnabled = useAdenosineStore(state => state.enabled);
  const adenosineMax = useAdenosineStore(state => state.maxHours);
  const needOrder = useNeedsStore(state => state.needOrder);
  const azmConnected = useHealthStore(state => state.tokens != null);
  const azmByDay = useHealthStore(state => state.azmByDay);
  const azmGoal = useHealthStore(state => state.azmDailyGoal);
  const sortMode = useNeedsStore(state => state.needSortMode);
  const setSortMode = useNeedsStore(state => state.setNeedSortMode);
  const healthOn = useHealthBarsStore(state => state.enabled);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const rows = useMemo(() => {
    const manual = getPanelOrder(needOrder);
    const azmRatio = azmGoal > 0 ? (azmByDay[toDateString(new Date(now))] ?? 0) / azmGoal : 0;
    const sunRatio = sunlight.goalMinutes > 0 ? sunlight.today.minutes / sunlight.goalMinutes : 0;
    const ratioOf = (key: PanelRowKey) => {
      if (key === 'azm') return azmRatio;
      if (key === 'sunlight') return sunRatio;
      // Fuller buildup sorts like an emptier need.
      if (key === 'adenosine')
        return adenosine.hours == null ? Number.POSITIVE_INFINITY : 1 - adenosine.hours / adenosineMax;
      const need = needs.find(item => item.id === key);
      // A paused need waits at the end.
      return need?.pause ? Number.POSITIVE_INFINITY : (need?.level ?? Number.POSITIVE_INFINITY) / 100;
    };
    const shown = manual.filter(
      key =>
        !excludeIds?.includes(key) &&
        (!onlyIds || onlyIds.includes(key)) &&
        ((key === 'azm' && azmConnected) ||
          (key === 'sunlight' && sunlight.enabled) ||
          (key === 'adenosine' && adenosineEnabled) ||
          needs.some(need => need.id === key)),
    );
    // Manual keeps the settings order; otherwise the least filled bar (need level or goal progress) is first.
    return sortMode === 'level' ? shown.sort((a, b) => ratioOf(a) - ratioOf(b)) : shown;
  }, [
    needOrder,
    needs,
    now,
    azmConnected,
    azmByDay,
    azmGoal,
    sunlight,
    adenosine.hours,
    adenosineEnabled,
    adenosineMax,
    sortMode,
    excludeIds,
    onlyIds,
  ]);

  const rowViews = rows.map(key => {
    if (key === 'azm')
      return (
        <AzmBarRow
          key={key}
          now={now}
        />
      );
    if (key === 'adenosine') {
      return (
        <AdenosineBarRow
          key={key}
          adenosine={adenosine}
          onPress={() => navigation.navigate('Adenosine')}
        />
      );
    }
    if (key === 'sunlight') {
      return (
        <SunlightBarRow
          key={key}
          sunlight={sunlight}
          onPress={() => navigation.navigate('Sunlight')}
        />
      );
    }
    const need = needs.find(item => item.id === key);
    if (!need) return null;
    return (
      <NeedBarRow
        key={key}
        needId={need.id}
        config={need.config}
        level={need.level}
        detail={
          need.pause
            ? formatNeedPause(need.pause, now, ts => formatTime(ts), formatCompactDate)
            : need.timerFullInMs != null
              ? formatTimerFull(need.timerFullInMs)
              : formatNextCraving(need.level, need.config, now, ts => formatTime(ts))
        }
        timerNames={need.timerBehaviorNames}
        paused={need.pause != null}
        onPress={() =>
          need.id === 'tidiness' ? navigation.navigate('Tidiness') : navigation.navigate('Need', { needId: need.id })
        }
      />
    );
  });

  if (onlyIds) return <>{rowViews}</>;

  return (
    <View style={styles.group}>
      <View style={styles.header}>
        <CueSectionLabel>{title}</CueSectionLabel>
        <View style={styles.actions}>
          <Pressable
            onPress={() => setSortMode(sortMode === 'manual' ? 'level' : 'manual')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Change need sort order"
          >
            <Text
              numberOfLines={1}
              style={[styles.action, styles.sortAction]}
            >
              {sortMode === 'manual' ? '↕ Manual' : '↕ By %'}
            </Text>
          </Pressable>
          {needs.length > 0 && (
            <Pressable
              onPress={() => navigation.navigate('NeedsHistory')}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={styles.action}>History ›</Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => navigation.navigate('NeedsSettings')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Needs settings"
          >
            <Ionicons
              name="settings-outline"
              size={16}
              color={Colors.text.light}
            />
          </Pressable>
        </View>
      </View>
      <View style={styles.card}>
        {/* Grouped by need, the cards of linked needs come first, and the health bars sit above them instead. */}
        {healthOn && !excludeIds?.length && (
          <View style={styles.health}>
            <HealthBars />
          </View>
        )}
        {rows.length === 0 && !excludeIds?.length && (
          <Text style={styles.empty}>All needs are off. Turn them on in settings.</Text>
        )}
        {rowViews}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingRight: 4,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  empty: {
    color: Colors.text.faint,
    fontSize: 13,
    paddingVertical: 8,
  },
  sortAction: { flexShrink: 0 },
  action: {
    color: Colors.text.light,
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  health: {
    paddingBottom: 6,
    marginBottom: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border.light,
  },
});
