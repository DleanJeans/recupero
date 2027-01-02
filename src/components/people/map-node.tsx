import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import type { MapBox, MapBubble, MapFold, Point } from '../../utils/people-map-utils';
import { getMapLabelSize } from '../../utils/person-label-utils';
import { AppIcon } from '../app-icon';
import { BlackAndWhite } from '../black-and-white';
import { Text } from '../text';

const LABEL_WIDTH = 96;
const NODE_COLOR = '#262626';
const FOLD_ARROWS = { down: '▾', left: '◂', right: '▸' };

interface MapNodeProps {
  point: Point;
  name: string;
  emoji: string;
  me?: boolean;
  /** Shown in black and white. */
  deceased?: boolean;
  focused?: boolean;
  dim?: boolean;
  showLabel: boolean;
  /** Covers lines that run behind the name. */
  backed?: boolean;
  onPress: () => void;
}

/** A person on the people map: their icon in a circle, with their name under it. */
export function MapNode({ point, name, emoji, me, deceased, focused, dim, showLabel, backed, onPress }: MapNodeProps) {
  const radius = me ? 21 : 16;
  const icon = (
    <AppIcon
      value={emoji}
      size={me ? 20 : 16}
      boxSize={me ? 26 : 20}
      imageRadius={me ? 13 : 10}
    />
  );
  return (
    <>
      <Pressable
        onPress={onPress}
        hitSlop={6}
        style={[
          styles.node,
          {
            left: point.x - radius,
            top: point.y - radius,
            width: radius * 2,
            height: radius * 2,
            borderRadius: radius,
            borderColor: focused ? Colors.text.primary : me ? Colors.type.neutral : Colors.border.dim,
            borderWidth: focused || me ? 2.5 : 1.5,
            opacity: dim ? 0.22 : 1,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={deceased ? `${name}, deceased` : name}
      >
        {deceased ? (
          <BlackAndWhite
            size={28}
            background={NODE_COLOR}
          >
            {icon}
          </BlackAndWhite>
        ) : (
          icon
        )}
      </Pressable>
      {showLabel ? (
        <View
          pointerEvents="none"
          style={[
            styles.labelBox,
            { left: point.x - LABEL_WIDTH / 2, top: point.y + radius + 2, opacity: dim ? 0.22 : 1 },
          ]}
        >
          <Text
            numberOfLines={1}
            style={[
              styles.label,
              backed && styles.labelBacked,
              me && styles.labelMe,
              name.endsWith(')') && { fontSize: getMapLabelSize(name) },
            ]}
          >
            {name}
          </Text>
        </View>
      ) : null}
    </>
  );
}

interface MissingNodeProps {
  point: Point;
  /** "Add Mia's parent" */
  label: string;
  dim?: boolean;
  /** Left out where they can't be added. */
  onPress?: () => void;
}

/** A relative nobody has added yet: an empty dashed circle that adds them when tapped. */
export function MissingNode({ point, label, dim, onPress }: MissingNodeProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      hitSlop={6}
      style={[styles.missing, { left: point.x - 16, top: point.y - 16 }, dim && styles.missingDim]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Text style={styles.missingMark}>?</Text>
    </Pressable>
  );
}

interface MapBubbleViewProps {
  bubble: MapBubble;
  onPress: () => void;
}

/** "+N": people of a group not shown yet. */
export function MapBubbleView({ bubble, onPress }: MapBubbleViewProps) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={[styles.bubble, { left: bubble.x - 17, top: bubble.y - 17 }]}
      accessibilityRole="button"
      accessibilityLabel={`Show ${bubble.count} more`}
    >
      <Text style={styles.count}>{`+${bubble.count}`}</Text>
    </Pressable>
  );
}

interface MapFoldViewProps {
  fold: MapFold;
  /** Which way the hidden children are. */
  toward: 'down' | 'left' | 'right';
  onPress: () => void;
}

/** "+N ▾" next to someone whose children are hidden, on the side they are on. */
export function MapFoldView({ fold, toward, onPress }: MapFoldViewProps) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={[styles.fold, { left: fold.x - 28, top: fold.y - 13 }]}
      accessibilityRole="button"
      accessibilityLabel={`Show ${fold.count} more`}
    >
      <Text style={styles.count}>{`+${fold.count} ${FOLD_ARROWS[toward]}`}</Text>
    </Pressable>
  );
}

interface MapBoxViewProps {
  box: MapBox;
  /** "· friends of the family" after the name on the family tree. */
  note?: string;
}

/** The dashed box around another family's small tree, with its name above. */
export function MapBoxView({ box, note }: MapBoxViewProps) {
  return (
    <>
      <View
        pointerEvents="none"
        style={[styles.box, { left: box.x, top: box.y, width: box.width, height: box.height }]}
      />
      <View
        pointerEvents="none"
        style={[styles.boxLabelBox, { left: box.x + box.width / 2 - 120, top: box.y - 20 }]}
      >
        <Text
          numberOfLines={1}
          style={styles.boxLabel}
        >
          {note ? `${box.name} · ${note}` : box.name}
        </Text>
      </View>
    </>
  );
}

interface SectorLabelProps {
  point: Point & { align: 'left' | 'center' | 'right' };
  name: string;
}

/** A slice's name at the edge of the friend circle. */
export function SectorLabel({ point, name }: SectorLabelProps) {
  const width = 120;
  const left = point.align === 'right' ? point.x - width : point.align === 'left' ? point.x : point.x - width / 2;
  return (
    <View
      pointerEvents="none"
      style={[styles.sectorBox, { left, top: point.y - 9, width }]}
    >
      <Text
        numberOfLines={1}
        style={[styles.sector, { textAlign: point.align }]}
      >
        {name}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  node: {
    position: 'absolute',
    backgroundColor: NODE_COLOR,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missing: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.bg.primary,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.text.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missingDim: { opacity: 0.22 },
  missingMark: { color: Colors.text.muted, fontSize: 14, fontWeight: '700' },
  labelBox: { position: 'absolute', width: LABEL_WIDTH },
  label: {
    textAlign: 'center',
    color: Colors.text.secondary,
    fontSize: 12,
    fontWeight: '600',
    textShadowColor: Colors.bg.primary,
    textShadowRadius: 3,
  },
  labelMe: { color: Colors.type.neutral },
  labelBacked: {
    alignSelf: 'center',
    maxWidth: LABEL_WIDTH,
    paddingHorizontal: 3,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: Colors.bg.primary,
  },
  bubble: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.bg.card,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border.light,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fold: {
    position: 'absolute',
    width: 56,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.bg.card,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border.light,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { color: Colors.text.secondary, fontSize: 12, fontWeight: '700' },
  box: {
    position: 'absolute',
    borderRadius: 22,
    backgroundColor: '#181818',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#2c2c2c',
  },
  boxLabelBox: { position: 'absolute', width: 240 },
  boxLabel: {
    textAlign: 'center',
    color: Colors.text.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  sectorBox: { position: 'absolute' },
  sector: { color: '#777', fontSize: 12, fontWeight: '600' },
});
