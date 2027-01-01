import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Button } from '../../../components/button';
import { SocialIcon } from '../../../components/social-icon';
import { Text } from '../../../components/text';
import { usePersonLabel } from '../../../hooks/use-person-labels';
import { Colors } from '../../../utils/colors';
import type { DetectedName } from '../../../utils/detected-name-utils';
import { formatDaysSince, getDaysSince } from '../../../utils/people-utils';

interface DetectedNameRowProps {
  row: DetectedName;
  now: number;
  onOpen: () => void;
  /** Picks who the name is. */
  onAssign: () => void;
  onIgnore: () => void;
}

const seenAgo = (at: number, now: number) => {
  const days = getDaysSince(at, now);
  return days === 0 ? 'today' : `${formatDaysSince(days)} ago`;
};

/** A detected name, its apps and who it is. Someone not in People gets Ignore and Assign buttons; holding a row reassigns. */
export function DetectedNameRow({ row, now, onOpen, onAssign, onIgnore }: DetectedNameRowProps) {
  const { name, apps, person, at } = row;
  const labelOf = usePersonLabel();
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={person ? onOpen : onAssign}
      onLongPress={onAssign}
      accessibilityRole="button"
    >
      <AppIcon
        value={person?.emoji ?? '❔'}
        size={22}
        boxSize={36}
        imageRadius={18}
      />
      <View style={styles.text}>
        <Text
          style={styles.name}
          numberOfLines={1}
        >
          {name}
        </Text>
        <View style={styles.detail}>
          {apps.map(app => (
            <SocialIcon
              key={app}
              app={app}
              size={13}
            />
          ))}
          <Text
            style={styles.who}
            numberOfLines={1}
          >
            {`${person ? labelOf(person) : 'Not in People'} · ${seenAgo(at, now)}`}
          </Text>
        </View>
      </View>
      {person ? (
        <Ionicons
          name="chevron-forward"
          size={18}
          color={Colors.text.faint}
        />
      ) : (
        <>
          <Button
            variant="icon"
            onPress={onIgnore}
            accessibilityLabel={`Ignore ${name}`}
          >
            <Ionicons
              name="eye-off-outline"
              size={20}
              color={Colors.text.muted}
            />
          </Button>
          <Button
            size="sm"
            onPress={onAssign}
          >
            Assign
          </Button>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.bg.primary,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  text: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
  detail: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  who: { flexShrink: 1, color: Colors.text.muted, fontSize: 12 },
  pressed: { opacity: 0.6 },
});
