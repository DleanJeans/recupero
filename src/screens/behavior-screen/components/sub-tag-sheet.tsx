import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from '../../../components/app-icon';
import { AppModal } from '../../../components/app-modal';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { BehaviorEntry, LogEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { getSubBehaviors, getSubColor } from '../../../utils/sub-behavior-utils';
import { formatCompactTimeRange, formatDuration, formatTime } from '../../../utils/time-utils';

interface Props {
  behavior: BehaviorEntry;
  log: LogEntry;
  onClose: () => void;
  /** Open straight on the split view. */
  startSplit?: boolean;
  /** Called after a split is saved (before onClose). */
  onSplit?: () => void;
}

const MINUTE = 60_000;
const STEPS = [-5, -1, 1, 5];

/** Bottom sheet from a log's sub tag: pick the sub it was for, or split it between two subs at a chosen time. */
export function SubTagSheet({ behavior, log, onClose, startSplit, onSplit }: Props) {
  const insets = useSafeAreaInsets();
  const hour12 = useSettingsStore(s => s.timeFormat === '12h');
  const subs = getSubBehaviors(behavior);
  const end = log.endTimestamp;
  const canSplit = end != null && end - log.timestamp >= 2 * MINUTE && subs.length > 1;
  const [splitting, setSplitting] = useState(startSplit === true && canSplit);
  const [at, setAt] = useState(() => (end == null ? log.timestamp : roundToMinute((log.timestamp + end) / 2)));
  const [firstSubId, setFirstSubId] = useState(log.subId ?? subs[0]?.id);
  const [secondSubId, setSecondSubId] = useState(() => subs.find(sub => sub.id !== (log.subId ?? subs[0]?.id))?.id);

  const pick = (subId: string) => {
    useBehaviorStore.getState().setLogSub(behavior.id, log.id, subId);
    onClose();
  };
  const saveSplit = () => {
    useBehaviorStore.getState().splitLog(behavior.id, log.id, at, firstSubId, secondSubId);
    onSplit?.();
    onClose();
  };
  const move = (minutes: number) => {
    if (end == null) return;
    setAt(value => Math.min(end - MINUTE, Math.max(log.timestamp + MINUTE, value + minutes * MINUTE)));
  };
  const share = end == null ? 0.5 : (at - log.timestamp) / (end - log.timestamp);

  return (
    <AppModal
      transparent
      visible
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="Close"
      />
      <View style={[styles.sheet, { paddingBottom: 20 + insets.bottom }]}>
        <View style={styles.grab} />
        <Text
          style={styles.title}
          numberOfLines={1}
        >
          {formatCompactTimeRange(log.timestamp, end, hour12)}
          {end != null ? ` · ${formatDuration(end - log.timestamp)}` : ''}
        </Text>
        {!splitting ? (
          <>
            <Text style={styles.subtitle}>Which sub was this for?</Text>
            {subs.map(sub => {
              const selected = sub.id === log.subId;
              const color = getSubColor(behavior, sub.id);
              return (
                <Pressable
                  key={sub.id}
                  style={({ pressed }) => [
                    styles.option,
                    selected && { borderColor: color, backgroundColor: `${color}14` },
                    pressed && styles.pressed,
                  ]}
                  onPress={() => pick(sub.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  {sub.icon ? (
                    <AppIcon
                      value={sub.icon}
                      size={20}
                    />
                  ) : (
                    <View style={[styles.dot, { backgroundColor: color }]} />
                  )}
                  <Text
                    style={styles.optionName}
                    numberOfLines={1}
                  >
                    {sub.name}
                  </Text>
                  {!sub.xp && <Text style={styles.optionHint}>time only</Text>}
                </Pressable>
              );
            })}
            {canSplit && (
              <Pressable
                style={({ pressed }) => [styles.splitButton, pressed && styles.pressed]}
                onPress={() => setSplitting(true)}
                accessibilityRole="button"
              >
                <Text style={styles.splitButtonText}>✂ Split between two subs</Text>
              </Pressable>
            )}
          </>
        ) : (
          <>
            <Text style={styles.subtitle}>Split at {formatTime(at, hour12)}</Text>
            <View style={styles.bar}>
              <View
                style={[styles.part, { flex: share, backgroundColor: `${getSubColor(behavior, firstSubId ?? '')}40` }]}
              >
                <Text
                  style={styles.partText}
                  numberOfLines={1}
                >
                  {formatDuration(at - log.timestamp)}
                </Text>
              </View>
              <View style={styles.handle} />
              <View
                style={[
                  styles.part,
                  { flex: 1 - share, backgroundColor: `${getSubColor(behavior, secondSubId ?? '')}40` },
                ]}
              >
                <Text
                  style={styles.partText}
                  numberOfLines={1}
                >
                  {end != null ? formatDuration(end - at) : ''}
                </Text>
              </View>
            </View>
            <View style={styles.steps}>
              {STEPS.map(step => (
                <Pressable
                  key={step}
                  style={({ pressed }) => [styles.step, pressed && styles.pressed]}
                  onPress={() => move(step)}
                  accessibilityRole="button"
                  accessibilityLabel={`Move split ${step > 0 ? 'later' : 'earlier'} by ${Math.abs(step)} minutes`}
                >
                  <Text style={styles.stepText}>
                    {step > 0 ? '+' : '−'}
                    {Math.abs(step)}m
                  </Text>
                </Pressable>
              ))}
            </View>
            <SubRow
              label="Before"
              behavior={behavior}
              value={firstSubId}
              onChange={setFirstSubId}
            />
            <SubRow
              label="After"
              behavior={behavior}
              value={secondSubId}
              onChange={setSecondSubId}
            />
            <Pressable
              style={({ pressed }) => [styles.save, pressed && styles.pressed]}
              onPress={saveSplit}
              accessibilityRole="button"
            >
              <Text style={styles.saveText}>Split</Text>
            </Pressable>
          </>
        )}
      </View>
    </AppModal>
  );
}

/** Pure: a label and one chip per sub, for each side of a split. */
function SubRow({
  label,
  behavior,
  value,
  onChange,
}: {
  label: string;
  behavior: BehaviorEntry;
  value: string | undefined;
  onChange: (id: string) => void;
}) {
  return (
    <View style={styles.subRow}>
      <Text style={styles.subRowLabel}>{label}</Text>
      {getSubBehaviors(behavior).map(sub => {
        const selected = sub.id === value;
        const color = getSubColor(behavior, sub.id);
        return (
          <Pressable
            key={sub.id}
            style={[styles.chip, selected && { borderColor: color, backgroundColor: `${color}24` }]}
            onPress={() => onChange(sub.id)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${label}: ${sub.name}`}
          >
            {sub.icon ? (
              <AppIcon
                value={sub.icon}
                size={14}
              />
            ) : (
              <View style={[styles.dot, { backgroundColor: color, width: 10, height: 10 }]} />
            )}
            {selected && (
              <Text
                style={[styles.chipText, { color }]}
                numberOfLines={1}
              >
                {sub.name}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

function roundToMinute(ms: number): number {
  return Math.round(ms / MINUTE) * MINUTE;
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  sheet: {
    backgroundColor: Colors.bg.card,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 8,
  },
  grab: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border.default,
    marginBottom: 6,
  },
  title: {
    color: Colors.text.primary,
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {
    color: Colors.text.muted,
    fontSize: 13,
    marginBottom: 4,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border.default,
    backgroundColor: Colors.bg.input,
    paddingHorizontal: 14,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  optionName: {
    flex: 1,
    color: Colors.text.primary,
    fontSize: 15,
    fontWeight: '700',
  },
  optionHint: {
    color: Colors.text.muted,
    fontSize: 12,
  },
  splitButton: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  splitButtonText: {
    color: Colors.text.light,
    fontSize: 14,
    fontWeight: '700',
  },
  bar: {
    flexDirection: 'row',
    height: 42,
    borderRadius: 12,
    overflow: 'hidden',
  },
  part: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
  },
  partText: {
    color: Colors.text.primary,
    fontSize: 13,
    fontWeight: '800',
  },
  handle: {
    width: 5,
    backgroundColor: '#fff',
  },
  steps: {
    flexDirection: 'row',
    gap: 8,
  },
  step: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: Colors.bg.input,
  },
  stepText: {
    color: Colors.text.light,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  subRowLabel: {
    width: 52,
    color: Colors.text.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 10,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  save: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 46,
    borderRadius: 23,
    backgroundColor: '#4ADE80',
    marginTop: 6,
  },
  saveText: {
    color: '#000',
    fontSize: 15,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.7,
  },
});
