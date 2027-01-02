import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SELF_COLOR } from '../../data/parts-guide';
import { useMeasuredSize } from '../../hooks/use-measured-size';
import { useTodayStr } from '../../hooks/use-today-str';
import { usePartsStore } from '../../store/parts-store';
import { Colors } from '../../utils/colors';
import { layoutPartsMap } from '../../utils/part-map-utils';
import { Text } from '../text';
import { PartLine } from './part-line';
import { PartNode } from './part-node';
import { PartZone, PartZoneTitle } from './part-zone';

const ZONES = ['manager', 'firefighter', 'exile'] as const;
const GHOST_LABELS = ['Your first part?', 'Or over here?', 'For later'];

interface PartsMapProps {
  selectedId?: string;
  /** The part that was just met grows in. */
  newId?: string;
  onPressPart: (partId: string) => void;
  onPressYou: () => void;
}

/** You in the middle of it, the parts that protect you, and the hurt ones they guard. */
export function PartsMap({ selectedId, newId, onPressPart, onPressYou }: PartsMapProps) {
  const [{ width, height }, onLayout] = useMeasuredSize();
  const parts = usePartsStore(state => state.parts);
  const today = useTodayStr();
  const todayParts = usePartsStore(state => state.days.find(day => day.id === today)?.parts);
  const layout = useMemo(() => layoutPartsMap(parts, width, height), [parts, width, height]);
  const { you } = layout;

  return (
    <View
      style={styles.map}
      onLayout={onLayout}
    >
      {width > 0 && (
        <>
          {ZONES.map(role => (
            <PartZone
              key={role}
              role={role}
              rect={layout.zones[role]}
            />
          ))}
          {layout.lines.map(({ key, ...line }) => (
            <PartLine
              key={key}
              {...line}
            />
          ))}
          {ZONES.map(role => (
            <PartZoneTitle
              key={role}
              role={role}
              rect={layout.zones[role]}
              short={layout.landscape && height < 360}
            />
          ))}
          <Pressable
            style={({ pressed }) => [
              styles.youGlow,
              {
                left: you.x - you.size / 2 - YOU_GLOW,
                top: you.y - you.size / 2 - YOU_GLOW,
                borderRadius: you.size,
              },
              pressed && styles.pressed,
            ]}
            onPress={onPressYou}
            accessibilityRole="button"
            accessibilityLabel="You"
          >
            <View style={[styles.you, { width: you.size, height: you.size, borderRadius: you.size / 2 }]}>
              <Text style={styles.youText}>You</Text>
            </View>
          </Pressable>
          {layout.ghosts.map((spot, index) => (
            <View
              key={GHOST_LABELS[index]}
              pointerEvents="none"
              style={[styles.ghost, { left: spot.x - 70, top: spot.y - spot.size / 2 }]}
            >
              <View style={[styles.ghostRing, { width: spot.size, height: spot.size, borderRadius: spot.size / 2 }]}>
                <Text style={styles.ghostMark}>?</Text>
              </View>
              <Text
                style={styles.ghostLabel}
                numberOfLines={1}
              >
                {GHOST_LABELS[index]}
              </Text>
            </View>
          ))}
          {layout.nodes.map(({ part, ...spot }) => (
            <PartNode
              key={part.id}
              part={part}
              spot={spot}
              glowing={todayParts != null && part.id in todayParts}
              selected={part.id === selectedId}
              pops={part.id === newId}
              onPress={onPressPart}
            />
          ))}
        </>
      )}
    </View>
  );
}

const YOU_GLOW = 9;

const styles = StyleSheet.create({
  map: { flex: 1, minHeight: 0 },
  pressed: { opacity: 0.7 },
  youGlow: { position: 'absolute', padding: YOU_GLOW, backgroundColor: '#40351a' },
  you: { backgroundColor: SELF_COLOR, alignItems: 'center', justifyContent: 'center' },
  youText: { color: Colors.bg.dark, fontSize: 20, fontWeight: '700' },
  ghost: { position: 'absolute', width: 140, alignItems: 'center', gap: 3 },
  ghostRing: {
    borderWidth: 3,
    borderStyle: 'dashed',
    borderColor: Colors.border.light,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostMark: { color: Colors.text.muted, fontSize: 24 },
  ghostLabel: { color: '#a8a8a8', fontSize: 14, lineHeight: 19 },
});
