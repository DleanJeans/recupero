import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo, useRef, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '../../components/back-button';
import { IconTile } from '../../components/icon-tile';
import { SafeAreaView } from '../../components/safe-area-view';
import { SidebarMenuButton } from '../../components/sidebar/sidebar-menu-button';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { usePeopleStore } from '../../store/people-store';
import type { RootStackParamList } from '../../types/navigation';
import type { Person } from '../../types/person';
import { Colors } from '../../utils/colors';
import { savePhoto } from '../../utils/photos';
import { NARROW_CONTENT_MAX } from '../../utils/wide-layout-utils';

type SharedPhotoRoute = NativeStackScreenProps<RootStackParamList, 'SharedPhoto'>['route'];

/** A picture shared from another app: tap who it is, and it becomes their picture. */
export function SharedPhotoScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { uri } = useRoute<SharedPhotoRoute>().params;
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const column = wideContentStyle(wide, NARROW_CONTENT_MAX, landscape);
  const people = usePeopleStore(state => state.people);
  const updatePerson = usePeopleStore(state => state.updatePerson);
  const sorted = useMemo(() => [...people].sort((a, b) => a.name.localeCompare(b.name)), [people]);
  const [chosen, setChosen] = useState<{ id: string; previous: string }>();
  const saved = useRef<string | null>(null);
  const close = () => (navigation.canGoBack() ? navigation.goBack() : navigation.replace('Social'));

  const keep = async () => {
    saved.current ??= await savePhoto(uri);
    return saved.current;
  };

  const give = async (person: Person) => {
    try {
      const photo = await keep();
      // Picking someone else moves the picture, so a wrong tap is undone
      const before = chosen && usePeopleStore.getState().people.find(item => item.id === chosen.id);
      if (before && before.id !== person.id) updatePerson(before.id, { ...before, emoji: chosen.previous });
      if (chosen?.id !== person.id) setChosen({ id: person.id, previous: person.emoji });
      updatePerson(person.id, { ...person, emoji: photo });
    } catch {
      Alert.alert('Could not save the picture', 'Try sharing it again.');
    }
  };

  const addSomeone = async () => {
    try {
      navigation.replace('Person', { photo: await keep() });
    } catch {
      Alert.alert('Could not save the picture', 'Try sharing it again.');
    }
  };

  const chosenName = people.find(person => person.id === chosen?.id)?.name;

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <View style={[styles.header, column]}>
        <BackButton onPress={close} />
        <Text
          style={styles.title}
          numberOfLines={1}
        >
          Who is this?
        </Text>
        <SidebarMenuButton spot="end" />
      </View>
      <ScrollView contentContainerStyle={[styles.content, column, { paddingBottom: 16 + insets.bottom }]}>
        <Image
          source={{ uri }}
          style={styles.photo}
          resizeMode="cover"
        />
        <Text style={styles.done}>{chosenName ? `Saved as ${chosenName}'s picture` : ''}</Text>
        {sorted.map(person => (
          <Pressable
            key={person.id}
            style={({ pressed }) => [
              styles.person,
              chosen?.id === person.id && styles.chosen,
              pressed && styles.pressed,
            ]}
            onPress={() => give(person)}
            accessibilityRole="button"
          >
            <IconTile
              value={person.emoji}
              size={36}
              radius={10}
              fallback="🧑"
              style={styles.tile}
            />
            <Text
              style={styles.name}
              numberOfLines={1}
            >
              {person.name}
            </Text>
          </Pressable>
        ))}
        <Pressable
          style={({ pressed }) => [styles.add, pressed && styles.pressed]}
          onPress={addSomeone}
          accessibilityRole="button"
        >
          <Ionicons
            name="add"
            size={18}
            color={Colors.text.primary}
          />
          <Text style={styles.addLabel}>New person</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 8 },
  title: { flex: 1, color: Colors.text.primary, fontSize: 20, fontWeight: '700' },
  content: { paddingHorizontal: 16, gap: 8 },
  photo: { width: 96, height: 96, borderRadius: 24, alignSelf: 'center', backgroundColor: Colors.bg.input },
  done: { color: Colors.type.desirable, fontSize: 13, textAlign: 'center', minHeight: 18 },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: Colors.bg.card,
  },
  chosen: { borderColor: Colors.type.desirable },
  tile: { backgroundColor: 'transparent' },
  name: { flex: 1, color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 12,
    borderRadius: 10,
    backgroundColor: Colors.bg.input,
  },
  addLabel: { color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
