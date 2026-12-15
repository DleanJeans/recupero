import { Ionicons } from '@expo/vector-icons';
import * as Application from 'expo-application';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { AppUsage, type LaunchableApp } from '../../../modules/app-usage';
import { useSyncedAppsStore } from '../../store/synced-apps-store';
import { useSyncedImagesStore } from '../../store/synced-images-store';
import { Colors } from '../../utils/colors';
import { filterSyncedApps, type SyncedApp } from '../../utils/synced-apps-utils';
import { appIconImageId } from '../../utils/synced-image-utils';
import { AppRowIcon } from '../app-picker-modal';
import { Text, TextInput } from '../text';

interface Props {
  onUse: (value: string) => void;
}

/** Pick an installed app's launcher icon as the icon (stored as a file:// image). */
export function AppsPanel({ onUse }: Props) {
  if (Platform.OS === 'web') return <SyncedAppsPanel onUse={onUse} />;
  return <InstalledAppsPanel onUse={onUse} />;
}

/** Web: the phone's app list, brought over by cloud sync. */
function SyncedAppsPanel({ onUse }: Props) {
  const apps = useSyncedAppsStore(s => s.apps);
  const [query, setQuery] = useState('');
  const rows = useMemo(() => filterSyncedApps(apps, query), [apps, query]);

  const pick = (app: SyncedApp) => {
    // The icon keeps the phone's file uri; its picture comes from the synced copies, so keep this one there too.
    const images = useSyncedImagesStore.getState().images;
    const id = appIconImageId(app.id);
    if (!images.some(image => image.id === id))
      useSyncedImagesStore.getState().setImages([...images, { id, data: app.icon }]);
    onUse(app.iconUri);
  };

  return (
    <View style={styles.flex}>
      <View style={styles.searchWrap}>
        <Ionicons
          name="search-outline"
          size={17}
          color={Colors.text.faint}
        />
        <TextInput
          style={styles.search}
          placeholder="Search apps"
          placeholderTextColor={Colors.text.faint}
          value={query}
          onChangeText={setQuery}
        />
      </View>
      <FlatList
        data={rows}
        keyExtractor={app => app.id}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            onPress={() => pick(item)}
          >
            <Image
              source={{ uri: item.icon }}
              style={styles.icon}
            />
            <Text
              style={styles.label}
              numberOfLines={1}
            >
              {item.label}
            </Text>
          </Pressable>
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {apps.length === 0 ? 'Open Recupero on your phone to sync its apps' : 'No apps found'}
          </Text>
        }
      />
    </View>
  );
}

function InstalledAppsPanel({ onUse }: Props) {
  const [apps, setApps] = useState<LaunchableApp[] | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!AppUsage?.getLaunchableApps) {
      setApps([]);
      return;
    }
    AppUsage.getLaunchableApps()
      .then(list => {
        // The native list leaves this app out, so add Recupero itself (its icon loads like any other app's).
        const own = Application.applicationId ? [{ packageName: Application.applicationId, label: 'Recupero' }] : [];
        setApps([...own, ...list].sort((a, b) => a.label.localeCompare(b.label)));
      })
      .catch(() => setApps([]));
  }, []);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!apps) return [];
    if (!q) return apps;
    return apps.filter(app => app.label.toLowerCase().includes(q) || app.packageName.toLowerCase().includes(q));
  }, [apps, query]);

  const pick = async (app: LaunchableApp) => {
    const uri = await AppUsage?.getAppIcon?.(app.packageName).catch(() => null);
    if (uri) onUse(uri);
  };

  return (
    <View style={styles.flex}>
      <View style={styles.searchWrap}>
        <Ionicons
          name="search-outline"
          size={17}
          color={Colors.text.faint}
        />
        <TextInput
          style={styles.search}
          placeholder="Search apps"
          placeholderTextColor={Colors.text.faint}
          value={query}
          onChangeText={setQuery}
        />
      </View>
      {apps == null ? (
        <ActivityIndicator
          color={Colors.text.faint}
          style={styles.loading}
        />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={app => app.packageName}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              onPress={() => pick(item)}
            >
              <AppRowIcon packageName={item.packageName} />
              <Text
                style={styles.label}
                numberOfLines={1}
              >
                {item.label}
              </Text>
            </Pressable>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No apps found</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 6,
    borderRadius: 10,
    backgroundColor: Colors.bg.input,
  },
  search: { flex: 1, color: Colors.text.primary, fontSize: 15, paddingVertical: 0 },
  icon: { width: 36, height: 36, borderRadius: 8 },
  loading: { paddingVertical: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  pressed: { opacity: 0.6 },
  label: { flex: 1, color: Colors.text.primary, fontSize: 15 },
  empty: { color: Colors.text.muted, textAlign: 'center', paddingVertical: 24 },
});
