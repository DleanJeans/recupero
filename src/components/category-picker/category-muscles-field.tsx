import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useBehaviorStore } from '../../store/behavior-store';
import type { Muscle } from '../../types/behavior';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { formatMuscles, getBehaviorMusclesMode, toggleMuscle } from '../../utils/muscle-utils';
import { BehaviorIcon } from '../behavior-icon';
import { CheckboxRow } from '../checkbox-row';
import { MuscleChips } from '../muscles/muscle-chips';
import { Text } from '../text';

const MAX_LISTED = 10;

interface Props {
  categoryId?: string;
  value: Muscle[] | undefined;
  onChange: (value: Muscle[] | undefined) => void;
}

/** Category form: "Muscles worked" switch, its default muscles, and what each of its behaviors trains. */
export function CategoryMusclesField({ categoryId, value, onChange }: Props) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const behaviors = useBehaviorStore(s => s.behaviors);
  const members = categoryId ? behaviors.filter(b => b.categoryId === categoryId && b.archivedAt == null) : [];
  const listed = members.slice(0, MAX_LISTED);
  // Unticking and ticking again brings the same muscles back.
  const unticked = useRef<Muscle[]>([]);
  const toggle = () => {
    if (value) unticked.current = value;
    onChange(value ? undefined : unticked.current);
  };

  return (
    <CheckboxRow
      label="Muscles worked"
      hint="Tag behaviors with the muscles they train, so the Body screen knows when each has recovered"
      checked={value != null}
      onToggle={toggle}
    >
      {value && (
        <View style={styles.body}>
          <Text style={styles.label}>Default for this category</Text>
          <MuscleChips
            value={value}
            onToggle={muscle => onChange(toggleMuscle(value, muscle))}
          />
          <Text style={styles.hint}>
            Behaviors with no muscles of their own use this. Leave it empty when the exercises differ.
          </Text>
          {listed.map(behavior => {
            const mode = getBehaviorMusclesMode(behavior.muscles);
            const text =
              mode === 'off'
                ? 'None'
                : mode === 'own' && behavior.muscles
                  ? formatMuscles(behavior.muscles)
                  : value.length
                    ? `${formatMuscles(value)} (default)`
                    : 'Not set';
            return (
              <Pressable
                key={behavior.id}
                style={({ pressed }) => [styles.member, pressed && styles.pressed]}
                onPress={() => navigation.navigate('BehaviorForm', { behaviorId: behavior.id })}
                accessibilityRole="button"
                accessibilityLabel={`${behavior.name}: ${text}`}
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
                  style={[styles.memberValue, mode === 'own' && styles.own, mode !== 'own' && styles.faint]}
                  numberOfLines={1}
                >
                  {text}
                </Text>
              </Pressable>
            );
          })}
          {members.length > listed.length && (
            <Text style={styles.hint}>+{members.length - listed.length} more behaviors</Text>
          )}
          {listed.length > 0 && <Text style={styles.hint}>Tap a behavior to change its muscles.</Text>}
        </View>
      )}
    </CheckboxRow>
  );
}

const styles = StyleSheet.create({
  body: { gap: 10, paddingTop: 4 },
  label: { color: Colors.text.muted, fontSize: 12, fontWeight: '600' },
  hint: { color: Colors.text.muted, fontSize: 12 },
  member: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 8,
    minHeight: 36,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border.default,
  },
  pressed: { opacity: 0.7 },
  memberName: { flex: 1, minWidth: 0, color: Colors.text.secondary, fontSize: 14 },
  memberValue: { color: Colors.text.muted, fontSize: 12, flexShrink: 1, maxWidth: '55%', textAlign: 'right' },
  own: { color: '#8cc8ff' },
  faint: { color: Colors.text.faint },
});
