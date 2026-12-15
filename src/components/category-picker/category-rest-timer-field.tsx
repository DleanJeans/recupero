import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useBehaviorStore } from '../../store/behavior-store';
import type { CategoryRestTimer } from '../../types/behavior';
import { Colors } from '../../utils/colors';
import { DEFAULT_REST_SECONDS, formatRestClock, getBehaviorRestMode } from '../../utils/rest-timer-utils';
import { BehaviorIcon } from '../behavior-icon';
import { CheckboxRow } from '../checkbox-row';
import { RestLengthChips } from '../rest-length-chips';
import { SelectPill } from '../select-pill';
import { Text } from '../text';

const MAX_LISTED = 8;

interface Props {
  categoryId?: string;
  value: CategoryRestTimer | undefined;
  onChange: (value: CategoryRestTimer | undefined) => void;
}

/** Category form: the rest timer its behaviours inherit (length + alert), and which of them follow it. */
export function CategoryRestTimerField({ categoryId, value, onChange }: Props) {
  const behaviors = useBehaviorStore(s => s.behaviors);
  const members = categoryId ? behaviors.filter(b => b.categoryId === categoryId && b.archivedAt == null) : [];
  const listed = members.slice(0, MAX_LISTED);

  return (
    <CheckboxRow
      label="Rest timer"
      hint="Count down after each log of a behavior in this category"
      checked={value != null}
      onToggle={() => onChange(value ? undefined : { seconds: DEFAULT_REST_SECONDS })}
    >
      {value && (
        <View style={styles.body}>
          <Text style={styles.label}>Length</Text>
          <RestLengthChips
            value={value.seconds}
            onChange={seconds => onChange({ ...value, seconds })}
          />
          <View style={styles.alertRow}>
            <Text style={styles.label}>When done</Text>
            <View style={styles.segment}>
              <SelectPill
                label="Sound + buzz"
                active={value.alert !== 'buzz'}
                onPress={() => onChange({ seconds: value.seconds })}
                activeBtnStyle={styles.segActive}
                activeTextStyle={styles.segActiveText}
                style={styles.segBtn}
              />
              <SelectPill
                label="Buzz only"
                active={value.alert === 'buzz'}
                onPress={() => onChange({ ...value, alert: 'buzz' })}
                activeBtnStyle={styles.segActive}
                activeTextStyle={styles.segActiveText}
                style={styles.segBtn}
              />
            </View>
          </View>
          {listed.map(behavior => {
            const mode = getBehaviorRestMode(behavior.restTimer, value.seconds);
            const text =
              mode === 'off'
                ? 'Off'
                : mode === 'own' && behavior.restTimer
                  ? `${formatRestClock(behavior.restTimer.seconds)} own`
                  : formatRestClock(value.seconds);
            return (
              <View
                key={behavior.id}
                style={styles.member}
              >
                <BehaviorIcon
                  behavior={behavior}
                  size={20}
                />
                <Text
                  style={styles.memberName}
                  numberOfLines={1}
                >
                  {behavior.name}
                </Text>
                <Text
                  style={[styles.memberValue, mode === 'own' && styles.own, mode === 'off' && styles.off]}
                  numberOfLines={1}
                >
                  {text}
                </Text>
              </View>
            );
          })}
          {members.length > listed.length && (
            <Text style={styles.more}>+{members.length - listed.length} more behaviors</Text>
          )}
        </View>
      )}
    </CheckboxRow>
  );
}

const styles = StyleSheet.create({
  body: { gap: 10, paddingTop: 4 },
  label: { color: Colors.text.muted, fontSize: 12, fontWeight: '600' },
  alertRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  segment: {
    flexDirection: 'row',
    marginLeft: 'auto',
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border.default,
  },
  segBtn: { paddingHorizontal: 12, minHeight: 36 },
  segActive: { backgroundColor: '#13314f' },
  segActiveText: { color: '#8cc8ff', fontWeight: '600' },
  member: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border.default,
  },
  memberName: { flex: 1, color: Colors.text.secondary, fontSize: 14 },
  memberValue: {
    color: Colors.text.muted,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
    minWidth: 36,
    textAlign: 'right',
  },
  own: { color: '#8cc8ff' },
  off: { color: Colors.text.faint },
  more: { color: Colors.text.muted, fontSize: 12 },
});
