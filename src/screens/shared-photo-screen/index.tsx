import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo, useRef, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '../../components/back-button';
import { Button } from '../../components/button';
import { IconPickerSheet } from '../../components/icon-picker/icon-picker-sheet';
import { IconTile } from '../../components/icon-tile';
import { SafeAreaView } from '../../components/safe-area-view';
import { SidebarMenuButton } from '../../components/sidebar/sidebar-menu-button';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { usePersonLabel } from '../../hooks/use-person-labels';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { EMPTY_PERSON, usePeopleStore } from '../../store/people-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { ME_ID } from '../../utils/people-map-utils';
import { savePhoto } from '../../utils/photos';
import { NARROW_CONTENT_MAX } from '../../utils/wide-layout-utils';

type SharedPhotoRoute = NativeStackScreenProps<RootStackParamList, 'SharedPhoto'>['route'];

/** A picture shared from another app: pick who it is, confirm, then fit it in the icon editor's Image tab. */
export function SharedPhotoScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { uri } = useRoute<SharedPhotoRoute>().params;
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const column = wideContentStyle(wide, NARROW_CONTENT_MAX, landscape);
  const people = usePeopleStore(state => state.people);
  const labelOf = usePersonLabel();
  const updatePerson = usePeopleStore(state => state.updatePerson);
  const self = usePeopleStore(state => state.selfProfile[0]);
  const saveSelf = usePeopleStore(state => state.saveSelf);
  const me = useMemo(() => ({ ...(self ?? { ...EMPTY_PERSON, createdAt: 0 }), id: ME_ID, name: 'You' }), [self]);
  // You first, then everyone else by name
  const choices = useMemo(() => [me, ...[...people].sort((a, b) => a.name.localeCompare(b.name))], [me, people]);
  const [chosenId, setChosenId] = useState<string>();
  /** The saved picture, while the editor is open on it. */
  const [editing, setEditing] = useState<string>();
  const saved = useRef<string | null>(null);
  const close = () => (navigation.canGoBack() ? navigation.goBack() : navigation.replace('Social'));
  const chosen = choices.find(person => person.id === chosenId);

  const keep = async () => {
    saved.current ??= await savePhoto(uri);
    return saved.current;
  };

  const confirm = async () => {
    try {
      setEditing(await keep());
    } catch {
      Alert.alert('Could not save the picture', 'Try sharing it again.');
    }
  };

  const give = (icon: string) => {
    if (!chosen) return;
    // "You" is only how the list shows your profile: the name you saved stays
    if (chosen.id === ME_ID) saveSelf({ ...chosen, name: self?.name ?? '', emoji: icon });
    else updatePerson(chosen.id, { ...chosen, emoji: icon });
    navigation.replace('Person', { personId: chosen.id });
  };

  const addSomeone = async () => {
    try {
      navigation.replace('Person', { photo: await keep() });
    } catch {
      Alert.alert('Could not save the picture', 'Try sharing it again.');
    }
  };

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
      <ScrollView
        contentContainerStyle={[styles.content, column, { paddingBottom: 16 + (chosen ? 0 : insets.bottom) }]}
      >
        <Image
          source={{ uri }}
          style={styles.photo}
          resizeMode="cover"
        />
        {choices.map(person => (
          <Pressable
            key={person.id}
            style={({ pressed }) => [styles.person, chosenId === person.id && styles.chosen, pressed && styles.pressed]}
            onPress={() => setChosenId(person.id)}
            accessibilityState={{ selected: chosenId === person.id }}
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
              {labelOf(person)}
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
      {chosen ? (
        <View style={[styles.footer, column, { paddingBottom: 12 + insets.bottom }]}>
          <Button
            variant="primary"
            onPress={confirm}
          >
            {`Use for ${chosen.id === ME_ID ? 'you' : labelOf(chosen)}`}
          </Button>
        </View>
      ) : null}
      {editing && chosen ? (
        <IconPickerSheet
          value={editing}
          nameHint={chosen.id === ME_ID ? self?.name : chosen.name}
          forPhoto
          hideRemove
          onChange={give}
          onClose={() => setEditing(undefined)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 8 },
  title: { flex: 1, color: Colors.text.primary, fontSize: 20, fontWeight: '700' },
  content: { paddingHorizontal: 16, gap: 8 },
  footer: { paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.border.default },
  photo: { width: 96, height: 96, borderRadius: 24, alignSelf: 'center', backgroundColor: Colors.bg.input },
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
