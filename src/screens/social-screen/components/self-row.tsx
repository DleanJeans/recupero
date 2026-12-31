import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Text } from '../../../components/text';
import { useCuesStore } from '../../../store/cues-store';
import { EMPTY_PERSON, usePeopleStore } from '../../../store/people-store';
import { Colors } from '../../../utils/colors';
import { getProfileProgress } from '../../../utils/profile-progress';
import { getSelfEmoji } from '../../../utils/self-utils';

interface SelfRowProps {
  onOpen: () => void;
}

/** You, listed like the other people but with no contact to log: your photo, name and how filled your profile is. */
export function SelfRow({ onOpen }: SelfRowProps) {
  const self = usePeopleStore(state => state.selfProfile[0]);
  const hasPlace = useCuesStore(state => state.places.some(place => place.id === self?.placeId));
  const { done, total } = getProfileProgress(self ?? EMPTY_PERSON, hasPlace);
  const name = self?.name ? `${self.name} (you)` : 'You';
  const full = done === total;
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${name}, profile ${done}/${total} filled`}
    >
      <AppIcon
        value={getSelfEmoji(self)}
        size={24}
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
        <View style={styles.profileRow}>
          <Text
            style={styles.profileText}
            numberOfLines={1}
          >
            Profile
          </Text>
          <View style={styles.profileTrack}>
            <View
              style={[
                styles.fill,
                { width: `${(done / total) * 100}%` },
                full ? styles.profileFull : styles.profileFill,
              ]}
            />
          </View>
          <Text
            style={styles.profileText}
            numberOfLines={1}
          >
            {`${done}/${total}`}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pressed: { opacity: 0.6 },
  text: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  profileText: { color: Colors.text.muted, fontSize: 11 },
  profileTrack: { flex: 1, height: 5, borderRadius: 3, backgroundColor: Colors.bg.input, overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3 },
  profileFill: { backgroundColor: Colors.type.neutral },
  profileFull: { backgroundColor: Colors.type.desirable },
});
