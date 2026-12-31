import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { TieChoices, TieForm } from '../../utils/add-ties-utils';
import { Colors } from '../../utils/colors';
import { FEELING_LABELS, STRENGTH_LABELS, STRENGTHS } from '../../utils/people-map-utils';
import { CheckboxRow } from '../checkbox-row';
import { Text } from '../text';
import { FeelingRow } from './feeling-row';
import { TieChip } from './tie-chip';

interface AddTieDetailsProps {
  choices: TieChoices;
  onChange: (patch: Partial<TieChoices>) => void;
  /** What shows before anything is picked. */
  base: Omit<TieForm, 'relation'>;
  /** A tie with you can follow how often you talk. */
  withMe: boolean;
  /** "You", one name or "them". */
  from: string;
  to: string;
  /** Always open, where there is room for it. */
  unfolded?: boolean;
}

/** How they get along and how strong the tie is, folded to one line until you want to change it. */
export function AddTieDetails({ choices, onChange, base, withMe, from, to, unfolded }: AddTieDetailsProps) {
  const [open, setOpen] = useState(false);
  const feeling = choices.feeling ?? base.feeling;
  const split = choices.split ?? base.feelingBack != null;
  const feelingBack = choices.feelingBack ?? base.feelingBack ?? feeling;
  const byTalks = withMe && !base.strengthByHand;
  const strength = choices.strength ?? (byTalks ? 0 : base.strength);
  const strengthText = strength ? STRENGTH_LABELS[strength].toLowerCase() : 'follows talks';
  return (
    <>
      {unfolded ? null : (
        <Pressable
          style={styles.fold}
          onPress={() => setOpen(!open)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
        >
          <Text
            style={styles.foldText}
            numberOfLines={1}
          >
            {`Get along: ${FEELING_LABELS[feeling]} · Strength: ${strengthText}`}
          </Text>
          <Ionicons
            name={open ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={Colors.text.muted}
          />
        </Pressable>
      )}
      {open || unfolded ? (
        <>
          <Text style={styles.label}>{split ? `${from} about ${to}`.toUpperCase() : 'HOW THEY GET ALONG'}</Text>
          <FeelingRow
            value={feeling}
            onChange={next => onChange({ feeling: next })}
          />
          {split ? (
            <>
              <Text style={styles.label}>{`${to} about ${from}`.toUpperCase()}</Text>
              <FeelingRow
                value={feelingBack}
                onChange={next => onChange({ feelingBack: next })}
              />
            </>
          ) : null}
          <CheckboxRow
            label="Feels different each way"
            checked={split}
            onToggle={() => onChange({ split: !split })}
          />
          <Text style={styles.label}>HOW STRONG</Text>
          <View style={styles.wrap}>
            {withMe ? (
              <TieChip
                label="Follows talks"
                on={strength === 0}
                onPress={() => onChange({ strength: 0 })}
              />
            ) : null}
            {STRENGTHS.map(step => (
              <TieChip
                key={step}
                label={STRENGTH_LABELS[step]}
                on={step === strength}
                onPress={() => onChange({ strength: step })}
              />
            ))}
          </View>
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  fold: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  foldText: { flex: 1, color: Colors.text.secondary, fontSize: 13 },
  label: { color: Colors.text.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
