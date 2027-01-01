import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Button } from '../../../components/button';
import { CONTACT_TONE_COLORS } from '../../../components/needs/contact-tone-colors';
import { Text } from '../../../components/text';
import { usePersonLabel } from '../../../hooks/use-person-labels';
import { useCuesStore } from '../../../store/cues-store';
import { usePeopleStore } from '../../../store/people-store';
import type { ContactKind } from '../../../types/person';
import { Colors } from '../../../utils/colors';
import { CONTACT_EMOJIS, CONTACT_LABELS } from '../../../utils/people-utils';
import { getProfileProgress } from '../../../utils/profile-progress';
import { describeLastContact, getContactWaitPercent, type PersonStatus } from '../../../utils/social-utils';

const KINDS: ContactKind[] = ['message', 'call', 'in-person'];
/** Shorter than CONTACT_LABELS, so three fit side by side. */
const SHORT_LABELS: Record<ContactKind, string> = { message: 'Message', call: 'Call', 'in-person': 'Met' };

interface PersonRowProps {
  status: PersonStatus;
  onOpen: () => void;
}

/** Someone you keep in touch with: how long it has been against their nudge days. Log opens the ways to be in touch. */
export function PersonRow({ status, onOpen }: PersonRowProps) {
  const { person, tone } = status;
  const name = usePersonLabel()(person);
  const logContact = usePeopleStore(state => state.logContact);
  const [logging, setLogging] = useState(false);
  const color = CONTACT_TONE_COLORS[tone];
  const hasPlace = useCuesStore(state => state.places.some(place => place.id === person.placeId));
  const profile = getProfileProgress(person, hasPlace);
  const profileCount = `${profile.done}/${profile.total}`;
  const full = profile.done === profile.total;
  return (
    <View style={styles.card}>
      <View style={styles.main}>
        <Pressable
          style={({ pressed }) => [styles.person, pressed && styles.pressed]}
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={`${name}, ${describeLastContact(status)}, profile ${profileCount} filled`}
        >
          <AppIcon
            value={person.emoji}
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
            <Text
              style={styles.detail}
              numberOfLines={1}
            >
              {describeLastContact(status)}
            </Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${getContactWaitPercent(status)}%`, backgroundColor: color }]} />
            </View>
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
                    { width: `${(profile.done / profile.total) * 100}%` },
                    full ? styles.profileFull : styles.profileFill,
                  ]}
                />
              </View>
              <Text
                style={styles.profileText}
                numberOfLines={1}
              >
                {profileCount}
              </Text>
            </View>
          </View>
        </Pressable>
        <Button
          variant="icon"
          onPress={() => setLogging(open => !open)}
          accessibilityLabel={logging ? 'Cancel' : `Log contact with ${name}`}
        >
          <Ionicons
            name={logging ? 'close' : 'chatbubble-ellipses-outline'}
            size={21}
            color={logging ? Colors.text.muted : color}
          />
        </Button>
      </View>
      {logging && (
        <View style={styles.kinds}>
          {KINDS.map(kind => (
            <Pressable
              key={kind}
              style={({ pressed }) => [styles.kind, pressed && styles.pressed]}
              onPress={() => {
                logContact(person.id, kind);
                setLogging(false);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Log ${CONTACT_LABELS[kind]} with ${name}`}
            >
              <Text
                style={styles.kindText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {`${CONTACT_EMOJIS[kind]} ${SHORT_LABELS[kind]}`}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 8,
    gap: 8,
  },
  main: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  person: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  pressed: { opacity: 0.6 },
  text: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  detail: { color: Colors.text.muted, fontSize: 12 },
  track: { height: 5, borderRadius: 3, marginTop: 3, backgroundColor: Colors.bg.input, overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  profileText: { color: Colors.text.muted, fontSize: 11 },
  profileTrack: { flex: 1, height: 5, borderRadius: 3, backgroundColor: Colors.bg.input, overflow: 'hidden' },
  profileFill: { backgroundColor: Colors.type.neutral },
  profileFull: { backgroundColor: Colors.type.desirable },
  kinds: { flexDirection: 'row', gap: 6, paddingRight: 8 },
  kind: {
    flex: 1,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: Colors.bg.input,
  },
  kindText: { color: Colors.text.primary, fontSize: 13, fontWeight: '600' },
});
