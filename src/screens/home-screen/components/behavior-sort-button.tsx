import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { useDetectHerePlace } from '../../../hooks/use-detect-here-place';
import { useCuesStore } from '../../../store/cues-store';
import { useScreenUiStore } from '../../../store/screen-ui-store';
import { useSettingsStore } from '../../../store/settings-store';
import {
  BEHAVIOR_SORTS,
  type BehaviorSort,
  DECAY_OVERRIDES,
  getDecayOverrideHint,
  isDefaultBehaviorSort,
} from '../../../utils/behavior-sort-utils';
import { Colors } from '../../../utils/colors';

const ACTIVE_COLOR = '#93c5fd';
const GROUP_OPTIONS = [
  { grouped: true, label: 'Grouped', a11y: 'Show each group as one card' },
  { grouped: false, label: 'Individual', a11y: 'Show each behavior on its own' },
] as const;
const ACTIVE_BG = 'rgba(59,130,246,0.16)';
const SEGMENT_ON = '#3b82f6';

const SORT_ICONS: Record<BehaviorSort, React.ComponentProps<typeof Ionicons>['name']> = {
  recent: 'time-outline',
  mostHere: 'location-outline',
  mostXp: 'arrow-down',
  leastXp: 'arrow-up',
  decaySoon: 'hourglass-outline',
  mostDecay: 'trending-down',
  name: 'text-outline',
};

/** Routines header sort button: a menu of list orders plus the Decay switch used to work out XP. */
export function BehaviorSortButton() {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const sort = useScreenUiStore(s => s.homeBehaviorSort);
  const setSort = useScreenUiStore(s => s.setHomeBehaviorSort);
  const decay = useScreenUiStore(s => s.homeDecayOverride);
  const setDecay = useScreenUiStore(s => s.setHomeDecayOverride);
  const active = !isDefaultBehaviorSort(sort, decay);
  const sortPlace = useScreenUiStore(s => s.homeSortPlace);
  const setSortPlace = useScreenUiStore(s => s.setHomeSortPlace);
  const detectedPlaceId = useScreenUiStore(s => s.homeDetectedPlaceId);
  const places = useCuesStore(s => s.places);
  useDetectHerePlace(open && sort === 'mostHere');
  const detectedName = places.find(p => p.id === detectedPlaceId)?.name;
  const pickedName = sortPlace === 'auto' ? undefined : places.find(p => p.id === sortPlace)?.name;
  /** "Pick…" opens the saved places under the switch. */
  const [picking, setPicking] = useState(false);
  const groupBehaviors = useSettingsStore(s => s.groupRoutinesBehaviors);
  const setGroupBehaviors = useSettingsStore(s => s.setGroupRoutinesBehaviors);

  return (
    <>
      <Button
        variant="icon"
        onPress={() => setOpen(true)}
        accessibilityLabel="Sort behaviors"
        style={active && styles.activeButton}
      >
        <Ionicons
          name="swap-vertical"
          size={22}
          color={active ? ACTIVE_COLOR : Colors.text.secondary}
        />
      </Button>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          style={[styles.backdrop, { paddingTop: insets.top + 48 }]}
          onPress={() => setOpen(false)}
        >
          {/* Stops taps inside the menu from closing it. */}
          <Pressable style={styles.menu}>
            <Text style={styles.heading}>SORT BY</Text>
            {BEHAVIOR_SORTS.map(option => {
              const on = option.id === sort;
              return (
                <Pressable
                  key={option.id}
                  style={({ pressed }) => [styles.row, on && styles.rowOn, pressed && styles.pressed]}
                  onPress={() => {
                    setSort(option.id);
                    // Most logged here stays open so the place can be picked below.
                    if (option.id !== 'mostHere') setOpen(false);
                  }}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={option.label}
                >
                  <Ionicons
                    name={SORT_ICONS[option.id]}
                    size={18}
                    color={on ? ACTIVE_COLOR : Colors.text.light}
                  />
                  <Text
                    style={[styles.label, on && styles.labelOn]}
                    numberOfLines={1}
                  >
                    {option.label}
                  </Text>
                  {on && (
                    <Ionicons
                      name="checkmark"
                      size={18}
                      color={ACTIVE_COLOR}
                    />
                  )}
                </Pressable>
              );
            })}
            {sort === 'mostHere' && (
              <>
                <Text style={[styles.heading, styles.decayHeading]}>PLACE</Text>
                <View style={styles.segment}>
                  <Pressable
                    style={[styles.segmentItem, sortPlace === 'auto' && styles.segmentItemOn]}
                    onPress={() => {
                      setSortPlace('auto');
                      setPicking(false);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: sortPlace === 'auto' }}
                    accessibilityLabel="Auto place, wherever I am"
                  >
                    <Text
                      style={[styles.segmentLabel, sortPlace === 'auto' && styles.segmentLabelOn]}
                      numberOfLines={1}
                    >
                      {detectedName ? `Auto · ${detectedName}` : 'Auto'}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[styles.segmentItem, sortPlace !== 'auto' && styles.segmentItemOn]}
                    onPress={() => setPicking(p => !p)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: sortPlace !== 'auto', expanded: picking }}
                    accessibilityLabel={pickedName ? `Picked place ${pickedName}` : 'Pick a place'}
                  >
                    <Text
                      style={[styles.segmentLabel, sortPlace !== 'auto' && styles.segmentLabelOn]}
                      numberOfLines={1}
                    >
                      {pickedName ?? 'Pick…'}
                    </Text>
                  </Pressable>
                </View>
                {picking && (
                  <ScrollView style={styles.placeList}>
                    {places.map(place => {
                      const on = place.id === sortPlace;
                      return (
                        <Pressable
                          key={place.id}
                          style={({ pressed }) => [styles.placeRow, on && styles.rowOn, pressed && styles.pressed]}
                          onPress={() => {
                            setSortPlace(place.id);
                            setPicking(false);
                            setOpen(false);
                          }}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: on }}
                          accessibilityLabel={place.name}
                        >
                          <Ionicons
                            name="location-outline"
                            size={16}
                            color={on ? ACTIVE_COLOR : Colors.text.light}
                          />
                          <Text
                            style={[styles.placeLabel, on && styles.labelOn]}
                            numberOfLines={1}
                          >
                            {place.name}
                          </Text>
                          {on && (
                            <Ionicons
                              name="checkmark"
                              size={16}
                              color={ACTIVE_COLOR}
                            />
                          )}
                        </Pressable>
                      );
                    })}
                    {places.length === 0 && (
                      <Text style={styles.hint}>No saved places yet. Add them on the Cues tab.</Text>
                    )}
                  </ScrollView>
                )}
              </>
            )}
            <Text style={[styles.heading, styles.decayHeading]}>GROUPS</Text>
            <View style={styles.segment}>
              {GROUP_OPTIONS.map(option => {
                const on = option.grouped === groupBehaviors;
                return (
                  <Pressable
                    key={option.label}
                    style={[styles.segmentItem, on && styles.segmentItemOn]}
                    onPress={() => setGroupBehaviors(option.grouped)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={option.a11y}
                  >
                    <Text
                      style={[styles.segmentLabel, on && styles.segmentLabelOn]}
                      numberOfLines={1}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.heading, styles.decayHeading]}>DECAY</Text>
            <View style={styles.segment}>
              {DECAY_OVERRIDES.map(option => {
                const on = option.id === decay;
                return (
                  <Pressable
                    key={option.id}
                    style={[styles.segmentItem, on && styles.segmentItemOn]}
                    onPress={() => setDecay(option.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={`${option.label} decay`}
                  >
                    <Text
                      style={[styles.segmentLabel, on && styles.segmentLabelOn]}
                      numberOfLines={1}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.hint}>{getDecayOverrideHint(decay)}</Text>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  activeButton: { backgroundColor: ACTIVE_BG, borderRadius: 20 },
  backdrop: { flex: 1, alignItems: 'flex-end', paddingRight: 8, backgroundColor: 'rgba(0,0,0,0.35)' },
  menu: {
    width: 296,
    backgroundColor: Colors.bg.elevated,
    borderRadius: 16,
    padding: 8,
    elevation: 8,
  },
  heading: {
    color: Colors.text.muted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
    marginHorizontal: 10,
    marginTop: 8,
    marginBottom: 6,
  },
  decayHeading: { marginTop: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 42,
    paddingHorizontal: 10,
    borderRadius: 11,
  },
  rowOn: { backgroundColor: ACTIVE_BG },
  pressed: { opacity: 0.6 },
  label: { flex: 1, color: Colors.text.lightest, fontSize: 15 },
  labelOn: { color: ACTIVE_COLOR, fontWeight: '700' },
  placeList: { maxHeight: 200, marginTop: 6 },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: 11,
  },
  placeLabel: { flex: 1, color: Colors.text.lightest, fontSize: 14 },
  segment: {
    flexDirection: 'row',
    backgroundColor: Colors.bg.dark,
    borderRadius: 11,
    padding: 3,
    marginHorizontal: 4,
  },
  segmentItem: {
    flex: 1,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  segmentItemOn: { backgroundColor: SEGMENT_ON },
  segmentLabel: { color: Colors.text.muted, fontSize: 13, fontWeight: '700' },
  segmentLabelOn: { color: Colors.text.primary },
  hint: { color: Colors.text.muted, fontSize: 12, lineHeight: 17, marginHorizontal: 10, marginTop: 8, marginBottom: 4 },
});
