import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useMemo } from 'react';
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { LogRewardPreview } from '../../../components/log-reward-preview';
import { PlatformIcon } from '../../../components/platform-icon';
import { Text } from '../../../components/text';
import { WakeBonusChip } from '../../../components/wake-bonus-chip';
import { useSettingsStore } from '../../../store/settings-store';
import type { BehaviorEntry, LogEntry, MetadataField } from '../../../types/behavior';
import type { NeedRefill } from '../../../types/need';
import { Colors } from '../../../utils/colors';
import { getLogPlatforms, PLATFORM_LABELS } from '../../../utils/log-platform-utils';
import { getLogDurationMs, hasTimedLogRange } from '../../../utils/log-utils';
import {
  formatMetadataValueUnit,
  getBehaviorAmountField,
  NO_AMOUNT_FIELD_KEY,
} from '../../../utils/metadata-calculation-utils';
import { getPendingFormulaLabels, resolveMetadataFieldUnits } from '../../../utils/metadata-formula-utils';
import { getFieldLinkType } from '../../../utils/metadata-link-utils';
import { buildLogMetadataDisplay } from '../../../utils/metadata-list-display-utils';
import { getMoneyRewardForLog, getStarMoneyMultiplierForLog } from '../../../utils/money-utils';
import { getSleepEnergyScore } from '../../../utils/need-utils';
import { formatRestClock } from '../../../utils/rest-timer-utils';
import { findSub, getSubColor, hasSubBehaviors } from '../../../utils/sub-behavior-utils';
import { formatCompactTimeRange, formatDuration } from '../../../utils/time-utils';
import { getLogWakeMultiplier } from '../../../utils/wake-bonus-utils';
import { getLogXp } from '../../../utils/xp-utils';
import { DeadlockHeroAvatar } from './deadlock-hero-avatar';
import { DeadlockMatchLine } from './deadlock-match-line';
import { LogLinkChips } from './log-link-chips';
import { SleepEnergyAmount, SleepEnergyBreakdown } from './sleep-energy-score';

const REST_TEXT_COLOR = '#8cc8ff';

interface Props {
  behavior: BehaviorEntry;
  log: LogEntry;
  onEdit: () => void;
  metadataFields?: MetadataField[];
  elapsedTick: number;
  isDecayed?: boolean;
  /** Set when this behaviour refills Energy by duration: shows how each log scores. */
  energyRefill?: NeedRefill;
  style?: StyleProp<ViewStyle>;
  /** Tap on the sub tag (behaviours with sub-behaviors): change the sub or split the log. */
  onTag?: () => void;
  /** Wide windows: the sub tag sits on the time's line and the duration and XP sit side by side, so each log is one line. */
  compact?: boolean;
  /** The list has a date line over each day, so the card doesn't repeat the date. */
  hideDate?: boolean;
}

export const BehaviorLogItem = React.memo(function BehaviorLogItem({
  behavior,
  log,
  onEdit,
  metadataFields: categoryFields,
  elapsedTick: _elapsedTick,
  isDecayed = false,
  energyRefill,
  style,
  onTag,
  compact = false,
  hideDate = false,
}: Props) {
  const amountField = useMemo(
    () => (categoryFields ? getBehaviorAmountField(behavior, categoryFields) : undefined),
    [behavior, categoryFields],
  );
  /** "Unit from Base" fields show this behaviour's Base unit (g or ml). */
  const metadataFields = useMemo(
    () => (categoryFields ? resolveMetadataFieldUnits(categoryFields, amountField) : undefined),
    [amountField, categoryFields],
  );
  /** Formula inputs still missing, e.g. After when only Before was weighed. */
  const pendingLabels = useMemo(
    () =>
      metadataFields && behavior.metadataAmountFieldKey !== NO_AMOUNT_FIELD_KEY
        ? getPendingFormulaLabels(metadataFields, amountField, log.metadata)
        : [],
    [amountField, behavior.metadataAmountFieldKey, log.metadata, metadataFields],
  );
  const timeFormat = useSettingsStore(state => state.timeFormat);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const moneyRewardsEnabled = useSettingsStore(state => state.moneyRewardsEnabled);
  const timeText = useMemo(
    () => formatCompactTimeRange(log.timestamp, log.endTimestamp, timeFormat === '12h'),
    [log.endTimestamp, log.timestamp, timeFormat],
  );
  /** Deadlock matches show their date under the time, since matches of many days sit in one list. */
  const dateText = useMemo(() => {
    if (!log.deadlock || hideDate) return undefined;
    const date = new Date(log.timestamp);
    const sameYear = date.getFullYear() === new Date().getFullYear();
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      ...(sameYear ? {} : { year: 'numeric' }),
    });
  }, [hideDate, log.deadlock, log.timestamp]);
  const isRange = hasTimedLogRange(log);
  const platforms = getLogPlatforms(log);
  /** Auto-tracked behaviours: the odd hand-made log gets a small pencil. */
  const isManual =
    (behavior.autoTrackApp != null ||
      behavior.autoTrackMacApp != null ||
      behavior.autoTrackSite != null ||
      behavior.autoLogPlaces != null) &&
    log.source == null;
  const sub = findSub(behavior, log.subId);
  const hasSubs = hasSubBehaviors(behavior);
  const durationText = useMemo(() => (isRange ? formatDuration(getLogDurationMs(log)) : undefined), [log, isRange]);
  const xp = behavior.xpEnabled ? getLogXp(log, behavior) : undefined;
  const wakeMultiplier = behavior.xpEnabled ? getLogWakeMultiplier(log, behavior) : undefined;
  const showWakeChip = wakeMultiplier != null && wakeMultiplier !== 1;
  const moneyOriginal =
    moneyRewardsEnabled && behavior.moneyReward != null && behavior.type !== 'neutral'
      ? getMoneyRewardForLog(log, behavior.moneyReward, behavior.durationXpEnabled === true) *
        (behavior.type === 'undesirable' ? -1 : 1)
      : undefined;
  const moneyMultiplier =
    moneyOriginal == null ? undefined : getStarMoneyMultiplierForLog(behavior, log, dayCutoffHour);
  const money = moneyOriginal == null || moneyMultiplier == null ? undefined : moneyOriginal * moneyMultiplier;
  const metadataDisplay = useMemo(
    () => buildLogMetadataDisplay(metadataFields, log.metadata),
    [log.metadata, metadataFields],
  );
  const { big, bars, texts } = metadataDisplay;
  const notes = log.metadata?.notes ? String(log.metadata.notes) : undefined;
  const hasReward = xp != null || money != null;
  const energyScore = useMemo(() => getSleepEnergyScore(log, energyRefill), [energyRefill, log]);
  const hasSide = hasReward || big != null || energyScore != null;

  const handlePress = useCallback(() => onEdit(), [onEdit]);

  return (
    <Pressable
      style={[styles.logItem, log.deadlock && styles.logItemWithHero, isDecayed && styles.decayedLogItem, style]}
      onPress={handlePress}
    >
      {log.deadlock ? (
        <DeadlockHeroAvatar
          heroId={log.deadlock.heroId}
          won={log.deadlock.won}
        />
      ) : null}
      <View style={log.deadlock ? styles.bodyBesideHero : styles.body}>
        <View style={styles.topRow}>
          <View style={styles.timeContent}>
            <Text
              style={[styles.dateText, compact && styles.compactTime, isDecayed && styles.decayedText]}
              numberOfLines={1}
            >
              {timeText}
            </Text>
            {durationText ? (
              <Text
                style={[styles.durationText, isDecayed && styles.decayedText]}
                numberOfLines={1}
              >
                {durationText}
              </Text>
            ) : null}
            {isManual ? (
              <Ionicons
                name="pencil"
                size={12}
                color={Colors.text.faint}
                accessibilityLabel="Logged by hand"
              />
            ) : null}
            {log.source === 'place' ? (
              <Ionicons
                name="location-outline"
                size={12}
                color={Colors.text.faint}
                accessibilityLabel="Logged from being at a saved place"
              />
            ) : null}
            {platforms.map(platform => (
              <PlatformIcon
                key={platform}
                platform={platform}
                size={13}
                color={Colors.text.light}
                accessibilityLabel={PLATFORM_LABELS[platform]}
              />
            ))}
            {dateText ? <View style={styles.lineBreak} /> : null}
            {dateText ? <Text style={styles.dateLine}>{dateText}</Text> : null}
            {hasSubs && !compact ? <View style={styles.lineBreak} /> : null}
            {hasSubs ? (
              <Pressable
                style={[
                  styles.subTag,
                  sub ? { backgroundColor: `${getSubColor(behavior, sub.id)}24` } : styles.subTagEmpty,
                ]}
                onPress={onTag}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={sub ? `Sub: ${sub.name}. Change or split` : 'Tag with a sub'}
              >
                {sub?.icon ? (
                  <AppIcon
                    value={sub.icon}
                    size={12}
                  />
                ) : null}
                <Text
                  style={[styles.subTagText, { color: sub ? getSubColor(behavior, sub.id) : Colors.star.filled }]}
                  numberOfLines={1}
                >
                  {sub ? sub.name : '+ Tag'}
                </Text>
              </Pressable>
            ) : null}
            {texts.map(item => (
              <View
                key={item.field.key}
                style={styles.valuePill}
              >
                <Text
                  style={[styles.valuePillText, isDecayed && styles.decayedText]}
                  numberOfLines={1}
                >
                  {`${item.field.label}: `}
                  <Text style={styles.valuePillValue}>{`${item.text}${formatMetadataValueUnit(item.field)}`}</Text>
                </Text>
              </View>
            ))}
            {log.restSec != null ? (
              <View style={styles.restPill}>
                <Ionicons
                  name="timer-outline"
                  size={12}
                  color={REST_TEXT_COLOR}
                />
                <Text
                  style={styles.restText}
                  numberOfLines={1}
                >
                  rested {formatRestClock(log.restSec)}
                </Text>
              </View>
            ) : null}
          </View>
          {hasSide ? (
            <View style={[styles.sideContent, compact && styles.compactSide]}>
              {showWakeChip ? (
                <View style={styles.wakeChip}>
                  <WakeBonusChip
                    multiplier={wakeMultiplier}
                    size="sm"
                    at={log.timestamp}
                  />
                </View>
              ) : null}
              {hasReward ? (
                <LogRewardPreview
                  xp={xp}
                  money={money}
                  moneyOriginal={moneyOriginal}
                  moneyMultiplier={moneyMultiplier}
                  undesirable={behavior.type === 'undesirable'}
                  decayed={isDecayed}
                />
              ) : null}
              {energyScore ? <SleepEnergyAmount score={energyScore} /> : null}
              {big ? (
                <Text style={[styles.bigValue, isDecayed && styles.decayedText]}>
                  {big.text}
                  <Text style={styles.bigUnit}>{formatMetadataValueUnit(big.field)}</Text>
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
        <LogLinkChips
          fields={metadataFields ?? []}
          metadata={log.metadata}
          logId={log.id}
        />
        {log.deadlock ? <DeadlockMatchLine details={log.deadlock} /> : null}
        {pendingLabels.length > 0 ? (
          <Text style={styles.pendingText}>⏳ {pendingLabels.join(', ')} pending · tap to add</Text>
        ) : null}
        {bars.length > 0 ? (
          <View style={styles.barSection}>
            <View style={styles.bar}>
              {bars.map(item => (
                <View
                  key={item.field.key}
                  style={[
                    styles.barSegment,
                    {
                      flex: item.amount,
                      backgroundColor: Colors.metadataBar[item.colorIndex % Colors.metadataBar.length],
                    },
                  ]}
                />
              ))}
            </View>
            <View style={styles.legend}>
              {bars.map(item => (
                <View
                  key={item.field.key}
                  style={styles.legendItem}
                >
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: Colors.metadataBar[item.colorIndex % Colors.metadataBar.length] },
                    ]}
                  />
                  <Text style={styles.legendText}>
                    {item.field.label} <Text style={styles.legendValue}>{item.text}</Text>
                    {formatMetadataValueUnit(item.field)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
        {energyScore ? (
          <SleepEnergyBreakdown
            log={log}
            score={energyScore}
          />
        ) : null}
        {notes ? (
          <Text
            style={styles.notesText}
            numberOfLines={2}
          >
            {notes}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  pendingText: {
    color: Colors.star.filled,
    fontSize: 13,
    fontWeight: '600',
  },
  logItem: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    marginVertical: 3,
    marginHorizontal: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
    overflow: 'hidden',
  },
  logItemWithHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  body: {
    gap: 8,
  },
  bodyBesideHero: {
    flex: 1,
    gap: 8,
  },
  decayedLogItem: {
    backgroundColor: Colors.status.error,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  timeContent: {
    // Takes all the room beside the XP. Sized to its own content, pixel rounding can wrap the duration.
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    rowGap: 2,
    minHeight: 24,
  },
  lineBreak: {
    width: '100%',
    height: 0,
    marginTop: -2,
  },
  dateLine: {
    color: Colors.text.muted,
    fontSize: 13,
  },
  durationText: {
    color: Colors.text.muted,
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 0,
    fontVariant: ['tabular-nums'],
  },
  subTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  restPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: '#13314f',
  },
  restText: { color: REST_TEXT_COLOR, fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  valuePill: {
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: Colors.bg.input,
  },
  valuePillText: {
    color: Colors.text.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  valuePillValue: {
    color: Colors.text.primary,
    fontVariant: ['tabular-nums'],
  },
  subTagEmpty: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.star.filled,
  },
  subTagText: {
    fontSize: 12,
    fontWeight: '700',
  },
  compactTime: {
    minWidth: 170,
  },
  compactSide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  sideContent: {
    flexShrink: 0,
    alignItems: 'flex-end',
    gap: 0,
  },
  wakeChip: { marginBottom: 3 },
  bigValue: {
    color: Colors.text.primary,
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  bigUnit: {
    color: Colors.text.muted,
    fontSize: 13,
    fontWeight: '400',
  },
  barSection: {
    gap: 7,
  },
  bar: {
    flexDirection: 'row',
    height: 6,
    gap: 2,
    borderRadius: 3,
    overflow: 'hidden',
  },
  barSegment: {
    height: '100%',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 14,
    rowGap: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  legendText: {
    color: Colors.text.muted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  legendValue: {
    color: Colors.text.secondary,
    fontWeight: '600',
  },
  notesText: {
    color: Colors.text.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  dateText: {
    color: Colors.text.primary,
    fontSize: 16,
    fontWeight: '600',
    flexShrink: 0,
  },
  decayedText: {
    color: Colors.status.dangerLight,
  },
});
