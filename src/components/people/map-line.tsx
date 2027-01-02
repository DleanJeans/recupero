import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import {
  FEELING_COLORS,
  getBrokenDashes,
  type MapLine,
  type Point,
  type Segment,
  STRENGTH_WIDTHS,
} from '../../utils/people-map-utils';

/** Tall enough to tap a thin line. */
const HIT_HEIGHT = 18;
const DASH = 5;
const PLAIN_WIDTH = 1.6;
const PLAIN_COLOR = '#6b6b6b';

function geometry(from: Point, to: Point) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return {
    cx: (from.x + to.x) / 2,
    cy: (from.y + to.y) / 2,
    length: Math.hypot(dx, dy),
    angle: (Math.atan2(dy, dx) * 180) / Math.PI,
  };
}

interface MapLineViewProps {
  line: MapLine;
  from: Point;
  to: Point;
  onPress?: (line: MapLine) => void;
}

/**
 * One line between two people: colour for how they get along (two halves when they feel differently), width for
 * how strong it is, or a plain grey dashed line. Ex-partners' has gaps. A tall see-through band around it takes the tap.
 */
export function MapLineView({ line, from, to, onPress }: MapLineViewProps) {
  const { cx, cy, length, angle } = geometry(from, to);
  if (length < 1) return null;
  const width = line.dashed ? 1.4 : (STRENGTH_WIDTHS[line.strength] ?? 3);
  const split = line.feelingBack != null && line.feelingBack !== line.feeling;
  const backColor = FEELING_COLORS[split ? (line.feelingBack as number) : line.feeling];
  let body: React.ReactNode;
  if (line.dashed) {
    const count = Math.floor(length / (DASH * 2));
    body = (
      <View style={styles.dashes}>
        {Array.from({ length: count }, (_, i) => (
          <View
            key={i}
            style={{ width: DASH, height: width, backgroundColor: PLAIN_COLOR }}
          />
        ))}
      </View>
    );
  } else if (line.broken) {
    body = getBrokenDashes(length).map(({ at, size }) => (
      <View
        key={at}
        style={[
          styles.dash,
          {
            left: at,
            width: size,
            height: width,
            marginTop: -width / 2,
            backgroundColor: at + size / 2 > length / 2 ? backColor : FEELING_COLORS[line.feeling],
          },
        ]}
      />
    ));
  } else {
    body = (
      <View style={[styles.bar, { height: width, borderRadius: width / 2 }]}>
        <View style={[styles.flex, { backgroundColor: FEELING_COLORS[line.feeling] }]} />
        <View style={[styles.flex, { backgroundColor: backColor }]} />
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress ? () => onPress(line) : undefined}
      disabled={!onPress}
      style={[
        styles.band,
        {
          left: cx - length / 2,
          top: cy - HIT_HEIGHT / 2,
          width: length,
          opacity: line.dim ? 0.12 : 1,
          transform: [{ rotate: `${angle}deg` }],
        },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {body}
    </Pressable>
  );
}

interface PlainSegmentProps {
  segment: Segment;
}

/**
 * A plain grey family-tree line (always level or upright), with gaps between two who were partners: a level line
 * upright, an upright one when the tree is turned.
 */
export function PlainSegment({ segment }: PlainSegmentProps) {
  const left = Math.min(segment.x1, segment.x2);
  const top = Math.min(segment.y1, segment.y2);
  const level = Math.abs(segment.y1 - segment.y2) < 0.5;
  if (segment.broken) {
    const length = level ? Math.abs(segment.x2 - segment.x1) : Math.abs(segment.y2 - segment.y1);
    return getBrokenDashes(length).map(({ at, size }) => (
      <View
        key={at}
        pointerEvents="none"
        style={[
          styles.plain,
          level
            ? { left: left + at, top: top - PLAIN_WIDTH / 2, width: size, height: PLAIN_WIDTH }
            : { left: left - PLAIN_WIDTH / 2, top: top + at, width: PLAIN_WIDTH, height: size },
        ]}
      />
    ));
  }
  return (
    <View
      pointerEvents="none"
      style={[
        styles.plain,
        level
          ? { left, top: top - PLAIN_WIDTH / 2, width: Math.abs(segment.x2 - segment.x1), height: PLAIN_WIDTH }
          : { left: left - PLAIN_WIDTH / 2, top, width: PLAIN_WIDTH, height: Math.abs(segment.y2 - segment.y1) },
      ]}
    />
  );
}

interface CircleGuideProps {
  center: Point;
  radius: number;
}

/** A faint dashed ring of the friend circle. */
export function CircleGuide({ center, radius }: CircleGuideProps) {
  return (
    <View
      pointerEvents="none"
      style={[
        styles.ring,
        {
          left: center.x - radius,
          top: center.y - radius,
          width: radius * 2,
          height: radius * 2,
          borderRadius: radius,
        },
      ]}
    />
  );
}

interface SectorEdgeProps {
  center: Point;
  angle: number;
}

/** The faint line between two slices of the friend circle. */
export function SectorEdge({ center, angle }: SectorEdgeProps) {
  const inner = 36;
  const outer = 188;
  const from = { x: center.x + Math.cos(angle) * inner, y: center.y + Math.sin(angle) * inner };
  const to = { x: center.x + Math.cos(angle) * outer, y: center.y + Math.sin(angle) * outer };
  const g = geometry(from, to);
  return (
    <View
      pointerEvents="none"
      style={[
        styles.edge,
        { left: g.cx - g.length / 2, top: g.cy - 0.75, width: g.length, transform: [{ rotate: `${g.angle}deg` }] },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', height: HIT_HEIGHT, justifyContent: 'center' },
  bar: { flexDirection: 'row', overflow: 'hidden' },
  flex: { flex: 1 },
  dashes: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dash: { position: 'absolute', top: '50%' },
  plain: { position: 'absolute', backgroundColor: PLAIN_COLOR },
  ring: { position: 'absolute', borderWidth: 1, borderStyle: 'dashed', borderColor: Colors.border.default },
  edge: { position: 'absolute', height: 1.5, backgroundColor: '#1f1f1f' },
});
