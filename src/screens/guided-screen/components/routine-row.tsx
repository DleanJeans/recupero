import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import type { GuidedRoutine } from '../../../types/guided-routine';
import { Colors } from '../../../utils/colors';
import { PLATFORM_LABEL, routineSummary } from '../../../utils/guided-routine-utils';
import { CURRENT_PLATFORM, canRunRoutines } from '../../../utils/guided-run';

interface Props {
  routine: GuidedRoutine;
  running: boolean;
  onOpen: () => void;
  onPlay: () => void;
}

export function RoutineRow({ routine, running, onOpen, onPlay }: Props) {
  const elsewhere = routine.platform && routine.platform !== CURRENT_PLATFORM;
  const summary = running ? 'Running' : routineSummary(routine);
  return (
    <Pressable
      style={({ pressed }) => [styles.row, running && styles.running, pressed && styles.pressed]}
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={routine.name}
    >
      <View style={styles.icon}>
        <AppIcon
          value={routine.emoji}
          size={24}
        />
      </View>
      <View style={styles.texts}>
        <Text
          style={styles.name}
          numberOfLines={1}
        >
          {routine.name}
        </Text>
        {summary ? (
          <Text
            style={styles.summary}
            numberOfLines={1}
          >
            {summary}
          </Text>
        ) : null}
      </View>
      {elsewhere && routine.platform ? (
        <Text style={styles.tag}>{PLATFORM_LABEL[routine.platform]} only</Text>
      ) : canRunRoutines ? (
        <Button
          variant="icon"
          onPress={onPlay}
          style={styles.play}
          accessibilityLabel={`Start ${routine.name}`}
        >
          <Ionicons
            name={running ? 'ellipsis-horizontal' : 'play'}
            size={20}
            color={Colors.bg.primary}
          />
        </Button>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: Colors.bg.input,
  },
  running: { borderWidth: 1, borderColor: Colors.type.neutral },
  pressed: { opacity: 0.7 },
  icon: { width: 36, alignItems: 'center' },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: Colors.text.primary, fontSize: 16, fontWeight: '700' },
  summary: { color: Colors.text.light, fontSize: 13 },
  tag: { color: Colors.text.muted, fontSize: 12, flexShrink: 0 },
  play: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.type.neutral,
  },
});
