import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { IconTile } from '../../../components/icon-tile';
import { Text } from '../../../components/text';
import type { BehaviorEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';

interface Props {
  icon: BehaviorEntry['icon'];
  fallback: string;
  name: string;
  /** Under the name, e.g. "12 votes". */
  detail: string;
  onRemove: () => void;
  /** What of it counts. */
  children?: React.ReactNode;
}

/** One thing that votes for an identity: its icon, name and votes, with a button to take it off. */
export function VoterCard({ icon, fallback, name, detail, onRemove, children }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <IconTile
          value={icon}
          fallback={fallback}
          size={38}
          radius={11}
          emojiSize={21}
        />
        <View style={styles.texts}>
          <Text
            style={styles.name}
            numberOfLines={1}
          >
            {name}
          </Text>
          <Text
            style={styles.detail}
            numberOfLines={1}
          >
            {detail}
          </Text>
        </View>
        <Button
          variant="icon"
          onPress={onRemove}
          accessibilityLabel={`Remove ${name}`}
        >
          <Ionicons
            name="close"
            size={22}
            color={Colors.text.light}
          />
        </Button>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.bg.card, borderRadius: 16, padding: 12, gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  texts: { flex: 1, minWidth: 0 },
  name: { color: Colors.text.primary, fontSize: 16, fontWeight: '600' },
  detail: { color: Colors.text.light, fontSize: 13 },
});
