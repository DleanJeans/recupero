import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { useScreenUiStore } from '../../../store/screen-ui-store';
import {
  BEHAVIOR_SORTS,
  type BehaviorSort,
  DECAY_OVERRIDES,
  getDecayOverrideHint,
  isDefaultBehaviorSort,
} from '../../../utils/behavior-sort-utils';
import { Colors } from '../../../utils/colors';

const ACTIVE_COLOR = '#93c5fd';
const ACTIVE_BG = 'rgba(59,130,246,0.16)';
const SEGMENT_ON = '#3b82f6';

const SORT_ICONS: Record<BehaviorSort, React.ComponentProps<typeof Ionicons>['name']> = {
  recent: 'time-outline',
  mostXp: 'arrow-down',
  leastXp: 'arrow-up',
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
                    setOpen(false);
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
