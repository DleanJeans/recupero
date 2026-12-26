import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BackButton } from '../../../components/back-button';
import { Button } from '../../../components/button';
import { ScreenTitle } from '../../../components/screen-title';
import { SidebarMenuButton } from '../../../components/sidebar/sidebar-menu-button';
import { TextInput } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface PlacesHeaderProps {
  /** Undefined shows the title instead of the search box. */
  query?: string;
  /** Room for the search box and an Add button beside the title. */
  wide: boolean;
  onQuery: (query: string | undefined) => void;
  onSubmit: () => void;
  onAdd: () => void;
}

export function PlacesHeader({ query, wide, onQuery, onSubmit, onAdd }: PlacesHeaderProps) {
  const searching = query != null;
  return (
    <View style={styles.header}>
      <BackButton />
      {(wide || !searching) && <ScreenTitle style={[styles.title, !wide && styles.fill]}>Places</ScreenTitle>}
      {wide && <View style={styles.fill} />}
      {(wide || searching) && (
        <TextInput
          style={[styles.search, wide ? styles.searchWide : styles.fill]}
          value={query ?? ''}
          onChangeText={onQuery}
          onSubmitEditing={onSubmit}
          placeholder="Search places or an address"
          placeholderTextColor={Colors.text.faint}
          returnKeyType="search"
          accessibilityLabel="Search"
          autoFocus={!wide}
        />
      )}
      {wide ? (
        <Button
          variant="primary"
          onPress={onAdd}
          style={styles.add}
        >
          Add place
        </Button>
      ) : (
        <Button
          variant="icon"
          onPress={() => onQuery(searching ? undefined : '')}
          accessibilityLabel={searching ? 'Close search' : 'Search'}
          style={styles.icon}
        >
          <Ionicons
            name={searching ? 'close' : 'search'}
            size={24}
            color={Colors.text.primary}
          />
        </Button>
      )}
      <SidebarMenuButton spot="end" />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 10,
  },
  title: { fontSize: 24 },
  fill: { flex: 1, minWidth: 0 },
  search: {
    height: 42,
    color: Colors.text.primary,
    backgroundColor: Colors.bg.input,
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 0,
    fontSize: 15,
  },
  searchWide: { width: 320 },
  add: { justifyContent: 'center', height: 42, borderRadius: 999, paddingHorizontal: 18 },
  icon: { justifyContent: 'center' },
});
