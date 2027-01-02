import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { PART_ROLES } from '../../data/parts-guide';
import { useMeasuredSize } from '../../hooks/use-measured-size';
import { usePartsStore } from '../../store/parts-store';
import { Colors } from '../../utils/colors';
import { layoutBody } from '../../utils/part-map-utils';
import { mixColors } from '../../utils/project-time-utils';
import { AppIcon } from '../app-icon';
import { Text } from '../text';
import { BodyFigure } from './body-figure';
import { PartLine } from './part-line';

interface PartsBodyProps {
  onPressPart: (partId: string) => void;
}

/** Where in the body each part is felt. */
export function PartsBody({ onPressPart }: PartsBodyProps) {
  const [{ width, height }, onLayout] = useMeasuredSize();
  const parts = usePartsStore(state => state.parts);
  const layout = useMemo(() => layoutBody(parts, width, height), [parts, width, height]);

  return (
    <View
      style={styles.body}
      onLayout={onLayout}
    >
      {height > 0 && (
        <>
          <BodyFigure
            height={height}
            style={{ position: 'absolute', top: 0, left: layout.figure.left }}
          />
          {layout.tags.map(({ part, pin, tag }) => (
            <PartLine
              key={part.id}
              from={pin}
              to={tag}
              color={PART_ROLES[part.role].color}
              opacity={0.5}
              width={2}
            />
          ))}
          {layout.tags.map(({ part, pin }) => (
            <View
              key={part.id}
              pointerEvents="none"
              style={[
                styles.halo,
                { left: pin.x - 17, top: pin.y - 17, backgroundColor: `${PART_ROLES[part.role].color}47` },
              ]}
            >
              <View style={[styles.pin, { backgroundColor: PART_ROLES[part.role].color }]} />
            </View>
          ))}
          {layout.tags.map(({ part, side, tag }) => (
            <Pressable
              key={part.id}
              style={({ pressed }) => [
                styles.tag,
                {
                  top: tag.y - 22,
                  [side]: layout.inset,
                  maxWidth: layout.tagWidth,
                  borderColor: mixColors(PART_ROLES[part.role].color, Colors.bg.card, 0.6),
                },
                pressed && styles.pressed,
              ]}
              onPress={() => onPressPart(part.id)}
              accessibilityRole="button"
            >
              <AppIcon
                value={part.icon}
                size={19}
              />
              <Text
                style={styles.name}
                numberOfLines={1}
              >
                {part.name}
              </Text>
            </Pressable>
          ))}
          {layout.tags.length === 0 && (
            <Text style={styles.empty}>Parts show up here once you say where you feel them.</Text>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, minHeight: 0 },
  halo: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pin: { width: 20, height: 20, borderRadius: 10 },
  tag: {
    position: 'absolute',
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 8,
    paddingRight: 11,
    borderRadius: 22,
    borderWidth: 2,
    backgroundColor: Colors.bg.card,
  },
  pressed: { opacity: 0.7 },
  name: { color: Colors.text.primary, fontSize: 14, fontWeight: '500', flexShrink: 1 },
  empty: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    textAlign: 'center',
    color: Colors.text.light,
    fontSize: 14,
    paddingHorizontal: 24,
  },
});
