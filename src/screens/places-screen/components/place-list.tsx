import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import type { PlaceSearchResult } from '../../../utils/place-search';
import { PlaceListRow } from './place-list-row';

export interface PlaceListItem {
  id: string;
  icon: string;
  name: string;
  detail: string;
  value: string;
  isHome: boolean;
  here: boolean;
}

interface PlaceListProps {
  items: PlaceListItem[];
  /** The search text; empty or unset shows every place. */
  query: string;
  /** Addresses found for the query. Undefined until you search. */
  addresses?: PlaceSearchResult[];
  searching: boolean;
  bottomInset: number;
  onPick: (id: string) => void;
  onPickAddress: (result: PlaceSearchResult) => void;
  onSearchAddresses: () => void;
}

export function PlaceList({
  items,
  query,
  addresses,
  searching,
  bottomInset,
  onPick,
  onPickAddress,
  onSearchAddresses,
}: PlaceListProps) {
  const needle = query.trim().toLowerCase();
  const shown = needle ? items.filter(item => `${item.name} ${item.detail}`.toLowerCase().includes(needle)) : items;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.content, { paddingBottom: 80 + bottomInset }]}
      keyboardShouldPersistTaps="handled"
    >
      {!needle && items.length > 0 && (
        <View style={styles.headRow}>
          <Text style={styles.head}>
            {items.length} {items.length === 1 ? 'place' : 'places'}, nearest first
          </Text>
          <Text style={styles.head}>Last 7 days</Text>
        </View>
      )}
      {items.length === 0 && !needle && (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No saved places</Text>
          <Text style={styles.emptyBody}>Tap Add place, or hold a spot on the map.</Text>
        </View>
      )}
      {needle && shown.length > 0 && <Text style={styles.head}>Saved</Text>}
      {shown.map(({ id, ...item }) => (
        <PlaceListRow
          key={id}
          {...item}
          onPress={() => onPick(id)}
        />
      ))}

      {needle ? (
        <>
          <Text style={styles.head}>Addresses</Text>
          {addresses?.map(result => (
            <Pressable
              key={`${result.lat},${result.lng}`}
              style={({ pressed }) => [styles.address, pressed && styles.pressed]}
              onPress={() => onPickAddress(result)}
              accessibilityRole="button"
              accessibilityLabel={`Add ${result.label} as a place`}
            >
              <Ionicons
                name="location"
                size={20}
                color={Colors.text.secondary}
              />
              <Text
                style={styles.addressText}
                numberOfLines={2}
              >
                {result.label}
              </Text>
              <Ionicons
                name="add"
                size={22}
                color={Colors.cue.location}
              />
            </Pressable>
          ))}
          {searching ? (
            <ActivityIndicator color={Colors.cue.location} />
          ) : addresses == null ? (
            <Pressable
              style={({ pressed }) => [styles.address, pressed && styles.pressed]}
              onPress={onSearchAddresses}
              accessibilityRole="button"
            >
              <Ionicons
                name="search"
                size={20}
                color={Colors.cue.location}
              />
              <Text
                style={styles.addressText}
                numberOfLines={1}
              >
                Search addresses for “{query.trim()}”
              </Text>
            </Pressable>
          ) : addresses.length === 0 ? (
            <Text style={styles.emptyBody}>No address found.</Text>
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { gap: 7, paddingHorizontal: 12 },
  headRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  head: { color: Colors.text.muted, fontSize: 13, fontWeight: '600', paddingHorizontal: 4 },
  empty: { gap: 4, backgroundColor: Colors.bg.card, borderRadius: 12, padding: 16 },
  emptyTitle: { color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
  emptyBody: { color: Colors.text.muted, fontSize: 13, lineHeight: 18 },
  address: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    padding: 14,
  },
  addressText: { flex: 1, color: Colors.text.primary, fontSize: 14 },
  pressed: { opacity: 0.72 },
});
