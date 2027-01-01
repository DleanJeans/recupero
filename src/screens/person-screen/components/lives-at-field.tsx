import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import type { SavedPlace } from '../../../types/cue';
import { Colors } from '../../../utils/colors';
import { getPlaceEmoji } from '../../../utils/cue-utils';

interface LivesAtFieldProps {
  /** The saved place linked to this person. */
  place?: SavedPlace;
  /** An address saved on the person that isn't a place yet. */
  address: string;
  onAdd: () => void;
  onChoose: () => void;
  onSaveAddress: () => void;
  onRemoveAddress: () => void;
  onOpen: () => void;
  onUnlink: () => void;
  /** Picks everyone else who lives there. */
  onHousehold: () => void;
}

/** Where a person lives: one of the saved places, which are added and edited on the Places screen. */
export function LivesAtField({
  place,
  address,
  onAdd,
  onChoose,
  onSaveAddress,
  onRemoveAddress,
  onOpen,
  onUnlink,
  onHousehold,
}: LivesAtFieldProps) {
  const card = (icon: string, title: string, detail: string, onRemove: () => void, removeLabel: string) => (
    <View style={styles.card}>
      <Pressable
        style={({ pressed }) => [styles.main, pressed && place && styles.pressed]}
        onPress={onOpen}
        disabled={!place}
        accessibilityRole="button"
        accessibilityLabel={place ? `${title}, open in Places` : title}
      >
        <AppIcon
          value={icon}
          style={styles.icon}
        />
        <View style={styles.copy}>
          <Text
            style={styles.title}
            numberOfLines={1}
          >
            {title}
          </Text>
          <Text
            style={styles.detail}
            numberOfLines={1}
          >
            {detail}
          </Text>
        </View>
      </Pressable>
      <Button
        variant="icon"
        onPress={onRemove}
        accessibilityLabel={removeLabel}
      >
        <Ionicons
          name="close"
          size={20}
          color={Colors.text.muted}
        />
      </Button>
    </View>
  );

  return (
    <View style={styles.field}>
      <Text style={styles.label}>LIVES AT</Text>
      {place ? (
        <>
          {card(getPlaceEmoji(place), place.name, place.address || 'Opens in Places', onUnlink, 'Unlink place')}
          <Button onPress={onHousehold}>Who else lives here?</Button>
        </>
      ) : address ? (
        <>
          {card('📍', address, 'Saved address, not a place yet', onRemoveAddress, 'Remove address')}
          <Button onPress={onSaveAddress}>Save as place</Button>
        </>
      ) : null}
      {!place && (
        <View style={styles.row}>
          {!address && (
            <Button
              onPress={onAdd}
              style={styles.action}
            >
              + Add place
            </Button>
          )}
          <Button
            onPress={onChoose}
            style={styles.action}
          >
            Choose saved
          </Button>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { color: Colors.text.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    paddingLeft: 12,
    paddingRight: 4,
  },
  main: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  pressed: { opacity: 0.6 },
  icon: { fontSize: 22 },
  copy: { flex: 1, minWidth: 0 },
  title: { color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
  detail: { color: Colors.text.muted, fontSize: 12 },
  row: { flexDirection: 'row', gap: 8 },
  action: { flex: 1 },
});
