import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useRef, useState } from 'react';
import { type LayoutChangeEvent, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { useCustomCueOptions } from '../../hooks/use-custom-cue-options';
import { useCuesStore } from '../../store/cues-store';
import type { CueRef, CueSourceKind } from '../../types/cue';
import { Colors } from '../../utils/colors';
import { fitChipCount, orderCueRefs, stablePinnedFirst } from '../../utils/cue-row-utils';
import {
  bodyCueRef,
  type CueSource,
  cueKindToTriggerType,
  getCueAccent,
  getCueSources,
  moodCueRef,
} from '../../utils/cue-utils';
import { AppIcon } from '../app-icon';
import { Text } from '../text';
import { type AddCueOptionKind, AddCueOptionModal } from './add-cue-option-modal';

const GROUP_LABELS: Record<CueSourceKind, string> = {
  place: 'Place',
  mood: 'Mood',
  body: 'Body',
};

const GROUP_ORDER: CueSourceKind[] = ['place', 'mood', 'body'];

interface CuePickerProps {
  selected: CueRef[];
  onToggle: (ref: CueRef) => void;
  /** One folded row per type (Place, Mood, Body) with a "+N ▾" chip; swipe down or tap it to show all. */
  compact?: boolean;
  /** How often each cue was used (for this behaviour): the most used come first in a folded row. */
  usage?: Record<string, number>;
}

/** Multi-select chips for the cues (places, moods, body sensations) that led to a log. */
export function CuePicker({ selected, onToggle, compact, usage }: CuePickerProps) {
  const places = useCuesStore(state => state.places);
  const custom = useCustomCueOptions();
  const [adding, setAdding] = useState<AddCueOptionKind>();
  const groups = useMemo(() => {
    const sources = getCueSources(places, custom);
    return GROUP_ORDER.map(kind => ({ kind, sources: sources.filter(source => source.kind === kind) })).filter(
      group => group.sources.length > 0,
    );
  }, [places, custom]);

  // A mood or sensation added from the log screen is almost always the one that prompted this log, so select it.
  const handleAdded = (kind: AddCueOptionKind, id: string) =>
    onToggle(kind === 'mood' ? moodCueRef(id) : bodyCueRef(id));

  // Order is fixed when the form opens, so chips don't jump around while picking.
  const initialSelected = useRef(selected).current;

  if (compact) {
    return (
      <View style={styles.compactContainer}>
        {groups.map(group => {
          const order = orderCueRefs(
            group.sources.map(source => source.ref),
            initialSelected,
            usage,
          );
          const sources = order
            .map(ref => group.sources.find(source => source.ref === ref))
            .filter((source): source is CueSource => source != null);
          return (
            <CueRow
              key={group.kind}
              kind={group.kind}
              sources={sources}
              selected={selected}
              onToggle={onToggle}
              onAdd={group.kind === 'place' ? undefined : () => setAdding(group.kind as AddCueOptionKind)}
            />
          );
        })}
        <AddCueOptionModal
          kind={adding}
          onClose={() => setAdding(undefined)}
          onAdded={handleAdded}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {groups.map(group => (
        <View
          key={group.kind}
          style={styles.group}
        >
          <Text style={styles.groupLabel}>{GROUP_LABELS[group.kind]}</Text>
          <View style={styles.chips}>
            {group.sources.map(source => (
              <CueChip
                key={source.ref}
                source={source}
                active={selected.includes(source.ref)}
                onPress={() => onToggle(source.ref)}
              />
            ))}
            {group.kind !== 'place' ? (
              <AddChip
                label={group.kind === 'mood' ? 'New mood' : 'New sensation'}
                onPress={() => setAdding(group.kind as AddCueOptionKind)}
              />
            ) : null}
          </View>
        </View>
      ))}
      <AddCueOptionModal
        kind={adding}
        onClose={() => setAdding(undefined)}
        onAdded={handleAdded}
      />
    </View>
  );
}

const ROW_GAP = 6;
const MORE_WIDTH = 52;
const SWIPE_DISTANCE = 8;

interface CueRowProps {
  kind: CueSourceKind;
  sources: CueSource[];
  selected: CueRef[];
  onToggle: (ref: CueRef) => void;
  onAdd?: () => void;
}

/** "Place  [Home] [Gaming Cafe] [+9 ▾]": as many chips as fit on one row; tap "+N ▾" or swipe down to show all. */
function CueRow({ kind, sources: allSources, selected, onToggle, onAdd }: CueRowProps) {
  const [expanded, setExpandedState] = useState(false);
  // What was picked when the row last folded: those chips lead the folded row, so a pick made while unfolded stays visible.
  const [pinned, setPinned] = useState<string[]>(() => selected);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const setExpanded = (update: (value: boolean) => boolean) => {
    setExpandedState(value => {
      const next = update(value);
      if (!next) setPinned(selectedRef.current);
      return next;
    });
  };
  const sources = useMemo(() => {
    const order = stablePinnedFirst(
      allSources.map(source => source.ref),
      pinned,
    );
    return order
      .map(ref => allSources.find(source => source.ref === ref))
      .filter((source): source is CueSource => source != null);
  }, [allSources, pinned]);
  const [rowWidth, setRowWidth] = useState(0);
  const [widths, setWidths] = useState<Record<string, number>>({});
  const fitCount = fitChipCount({
    ids: sources.map(source => source.ref),
    widths,
    rowWidth,
    moreWidth: MORE_WIDTH,
    gap: ROW_GAP,
    // "New mood" / "New sensation" only show when unfolded, so the toggle is always there for them.
    alwaysShowMore: onAdd != null,
  });
  const shown = expanded ? sources : sources.slice(0, fitCount ?? 0);
  const hiddenCount = sources.length - (fitCount ?? sources.length);
  const canExpand = fitCount != null && (hiddenCount > 0 || onAdd != null);

  const stateRef = useRef({ expanded, canExpand });
  stateRef.current = { expanded, canExpand };
  // Swipe down unfolds, swipe up folds. Only a mostly vertical move in that direction is taken, so taps still work.
  const swipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_event, { dx, dy }) => {
        if (Math.abs(dy) < SWIPE_DISTANCE || Math.abs(dy) < Math.abs(dx) * 1.5) return false;
        const state = stateRef.current;
        return state.expanded ? dy < 0 : state.canExpand && dy > 0;
      },
      onPanResponderGrant: () => setExpanded(value => !value),
      onPanResponderTerminationRequest: () => false,
    }),
  ).current;

  const measure = (ref: string, event: LayoutChangeEvent) => {
    const { width } = event.nativeEvent.layout;
    setWidths(current => (current[ref] === width ? current : { ...current, [ref]: width }));
  };

  return (
    <View
      style={styles.row}
      {...swipe.panHandlers}
    >
      <Text
        style={styles.rowLabel}
        numberOfLines={1}
      >
        {GROUP_LABELS[kind]}
      </Text>
      <View
        style={styles.rowChips}
        onLayout={event => setRowWidth(event.nativeEvent.layout.width)}
      >
        {/* Invisible copies of every chip, laid out without wrapping, to measure how many fit. */}
        <View
          style={styles.measure}
          pointerEvents="none"
        >
          {sources.map(source => (
            <View
              key={source.ref}
              onLayout={event => measure(source.ref, event)}
            >
              <CueChip
                source={source}
                active={false}
                onPress={() => {}}
              />
            </View>
          ))}
        </View>
        {shown.map(source => (
          <CueChip
            key={source.ref}
            source={source}
            active={selected.includes(source.ref)}
            onPress={() => onToggle(source.ref)}
          />
        ))}
        {expanded && onAdd ? (
          <AddChip
            label={kind === 'mood' ? 'New mood' : 'New sensation'}
            onPress={onAdd}
          />
        ) : null}
        {canExpand || expanded ? (
          <Pressable
            style={({ pressed }) => [styles.chip, styles.moreChip, pressed && styles.pressed]}
            onPress={() => setExpanded(value => !value)}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            accessibilityLabel={
              expanded ? `Show fewer ${GROUP_LABELS[kind]} cues` : `Show all ${GROUP_LABELS[kind]} cues`
            }
            hitSlop={4}
          >
            <Text
              style={styles.moreLabel}
              numberOfLines={1}
            >
              {expanded ? '▴' : hiddenCount > 0 ? `+${hiddenCount} ▾` : '▾'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

interface AddChipProps {
  label: string;
  onPress: () => void;
}

function AddChip({ label, onPress }: AddChipProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.chip, styles.addChip, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons
        name="add"
        size={14}
        color={Colors.text.faint}
      />
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

interface CueChipProps {
  source: CueSource;
  active: boolean;
  onPress: () => void;
}

function CueChip({ source, active, onPress }: CueChipProps) {
  const accent = getCueAccent(cueKindToTriggerType(source.kind));
  return (
    <Pressable
      style={({ pressed }) => [
        styles.chip,
        active && { backgroundColor: `${accent}22`, borderColor: accent },
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityLabel={`${GROUP_LABELS[source.kind]} cue: ${source.label}`}
      accessibilityState={{ checked: active }}
    >
      {source.emoji ? (
        <AppIcon
          value={source.emoji}
          style={styles.emoji}
        />
      ) : (
        <Ionicons
          name="location-outline"
          size={14}
          color={active ? accent : Colors.text.faint}
        />
      )}
      <Text
        style={[styles.label, active && styles.activeLabel]}
        numberOfLines={1}
      >
        {source.label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  compactContainer: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  rowLabel: { width: 40, color: Colors.text.faint, fontSize: 11, fontWeight: '600', lineHeight: 34 },
  rowChips: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', gap: ROW_GAP },
  measure: { position: 'absolute', top: 0, left: 0, flexDirection: 'row', gap: ROW_GAP, opacity: 0 },
  moreChip: { minWidth: MORE_WIDTH, justifyContent: 'center', paddingHorizontal: 8 },
  moreLabel: { color: Colors.text.light, fontSize: 13, fontWeight: '700' },
  group: { gap: 6 },
  groupLabel: { color: Colors.text.faint, fontSize: 11, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: '100%',
    minHeight: 34,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.border.default,
    backgroundColor: Colors.bg.card,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  addChip: { borderStyle: 'dashed', backgroundColor: 'transparent' },
  emoji: { fontSize: 14 },
  label: { color: Colors.text.muted, fontSize: 13, fontWeight: '600', flexShrink: 1 },
  activeLabel: { color: Colors.text.primary },
  pressed: { opacity: 0.7 },
});
