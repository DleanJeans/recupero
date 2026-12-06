import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { v4 as uuidv4 } from 'uuid';
import { Button } from '../../../components/button';
import { EmojiPicker } from '../../../components/emoji-picker';
import { Text, TextInput } from '../../../components/text';
import type { SubBehavior } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { getSubColor } from '../../../utils/sub-behavior-utils';

interface Props {
  value: SubBehavior[];
  onChange: (subs: SubBehavior[]) => void;
}

/**
 * Sub-behaviors a behaviour's logs can be tagged with (e.g. Recupero / Lyricsionary / Others under Claude).
 * Each row: icon, name, XP on/off, move up, remove.
 */
export function SubBehaviorsField({ value, onChange }: Props) {
  const update = (id: string, patch: Partial<SubBehavior>) =>
    onChange(value.map(sub => (sub.id === id ? { ...sub, ...patch } : sub)));
  const moveUp = (index: number) => {
    if (index === 0) return;
    const next = [...value];
    [next[index - 1], next[index]] = [next[index], next[index - 1]];
    onChange(next);
  };
  const add = () => onChange([...value, { id: uuidv4(), name: '', xp: true }]);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Sub-behaviors</Text>
      {value.map((sub, index) => (
        <View
          key={sub.id}
          style={styles.row}
        >
          <EmojiPicker
            value={sub.icon ?? ''}
            onChangeText={icon => update(sub.id, { icon: icon || undefined })}
            nameHint={sub.name}
          />
          <TextInput
            style={[styles.input, { borderLeftColor: getSubColor({ subBehaviors: value }, sub.id) }]}
            placeholder={index === 0 ? 'e.g. Recupero' : 'Name'}
            placeholderTextColor={Colors.text.faint}
            value={sub.name}
            onChangeText={name => update(sub.id, { name })}
            autoCorrect={false}
          />
          <Pressable
            style={({ pressed }) => [styles.xp, sub.xp && styles.xpOn, pressed && styles.pressed]}
            onPress={() => update(sub.id, { xp: !sub.xp })}
            accessibilityRole="switch"
            accessibilityState={{ checked: sub.xp }}
            accessibilityLabel={`XP for ${sub.name || 'this sub'}`}
          >
            <Text
              style={[styles.xpLabel, sub.xp && styles.xpLabelOn]}
              numberOfLines={1}
            >
              {sub.xp ? 'XP' : 'Time'}
            </Text>
          </Pressable>
          <Button
            variant="icon"
            onPress={() => moveUp(index)}
            disabled={index === 0}
            accessibilityLabel={`Move ${sub.name || 'sub'} up`}
          >
            <Ionicons
              name="arrow-up"
              size={18}
              color={index === 0 ? Colors.text.faint : Colors.text.light}
            />
          </Button>
          <Button
            variant="icon"
            onPress={() => onChange(value.filter(other => other.id !== sub.id))}
            accessibilityLabel={`Remove ${sub.name || 'sub'}`}
          >
            <Ionicons
              name="close"
              size={18}
              color={Colors.text.light}
            />
          </Button>
        </View>
      ))}
      <Pressable
        style={({ pressed }) => [styles.add, pressed && styles.pressed]}
        onPress={add}
        accessibilityRole="button"
      >
        <Ionicons
          name="add"
          size={16}
          color={Colors.text.muted}
        />
        <Text style={styles.addLabel}>Add sub-behavior</Text>
      </Pressable>
      <Text style={styles.hint}>
        Tag each log with what the time was for (e.g. which project). Subs with XP get their own rank; "Time" subs only
        count time. Tracked apps show the subs as chips on the floating timer.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  label: {
    color: Colors.text.light,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  input: {
    flex: 1,
    minWidth: 0,
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    borderRadius: 8,
    borderLeftWidth: 3,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 15,
  },
  xp: {
    minWidth: 48,
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  xpOn: {
    borderColor: '#2D6A40',
    backgroundColor: 'rgba(74,222,128,0.12)',
  },
  xpLabel: {
    color: Colors.text.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  xpLabelOn: {
    color: '#4ADE80',
  },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border.default,
    paddingVertical: 10,
  },
  addLabel: {
    color: Colors.text.muted,
    fontSize: 14,
    fontWeight: '600',
  },
  hint: {
    color: Colors.text.faint,
    fontSize: 12,
  },
  pressed: {
    opacity: 0.7,
  },
});
