import React, { useMemo, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import {
  dropCrowdedEnds,
  getDashesAlong,
  getDotsAlong,
  simplifyPolyline,
  splitAtBreaks,
  thinPoints,
} from '../../../utils/chart-utils';
import { Colors } from '../../../utils/colors';
import { Text } from '../../text';
import { LineReveal } from './line-reveal';

export interface ChartPoint {
  /** X value: a timestamp, or any number when the axis isn't time. */
  x: number;
  y: number;
  /** Start a new line here instead of joining it to the point before. */
  breakBefore?: boolean;
}

export interface ChartSeries {
  key: string;
  color: string;
  points: readonly ChartPoint[];
  /** Line thickness. */
  width?: number;
  /** Drawn as a row of dots, e.g. across days with no data. */
  dotted?: boolean;
  /** Drawn in dashes, e.g. what's still to come. */
  dashed?: boolean;
}

export interface ChartDot {
  key: string;
  x: number;
  y: number;
  color: string;
  selected?: boolean;
  /** Drawn as a ring in `color`, e.g. a reading that doesn't count toward the trend. */
  hollow?: boolean;
}

interface NeedLineChartProps {
  xMin: number;
  xMax: number;
  yMin?: number;
  yMax?: number;
  height: number;
  series: readonly ChartSeries[];
  /** Dashed horizontal line, e.g. the low line. */
  guideY?: number;
  guideColor?: string;
  dots?: readonly ChartDot[];
  onDotPress?: (key: string) => void;
  /** Shaded x ranges, e.g. quiet hours. */
  shade?: ReadonlyArray<{ from: number; to: number }>;
  xLabels?: ReadonlyArray<{ x: number; label: string }>;
  /** Thin upright line, e.g. at now when the lines run past it. */
  markX?: number;
  /** Share of the width the lines are drawn to (0 to 1), to animate them from left to right. Omit for still lines. */
  reveal?: SharedValue<number>;
}

const MAX_POINTS = 360;
const DASH = 5;
const DOT = 9;
/** Spacing of the dots of a dotted series. */
const DOTTED_STEP = 6;
/** Length and spacing of the dashes of a dashed series. */
const DASHED_LENGTH = 6;
const DASHED_GAP = 4;
/** Wide enough for a date like "Dec 20" on one line. */
const LABEL_WIDTH = 44;
/** Centres of two day names closer than this print on top of each other. */
const MIN_LABEL_GAP = 24;

/**
 * Line chart drawn with plain Views (no SVG dependency): each segment is a thin rotated bar.
 * Points that lie on a straight line are merged first, and each bar overlaps the next by its
 * rounded cap, so lines draw as solid strokes rather than a chain of tiny dots.
 * Used for need levels over time and for the learned rate.
 */
export function NeedLineChart({
  xMin,
  xMax,
  yMin = 0,
  yMax = 100,
  height,
  series,
  guideY,
  guideColor = Colors.type.neutral,
  dots,
  onDotPress,
  shade,
  xLabels,
  markX,
  reveal,
}: NeedLineChartProps) {
  const [width, setWidth] = useState(0);
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const pad = 4;
  const sx = (x: number) => ((x - xMin) / Math.max(1, xMax - xMin)) * width;
  const sy = (y: number) => pad + (1 - (y - yMin) / Math.max(1e-6, yMax - yMin)) * (height - 2 * pad);

  const segments = useMemo(() => {
    if (width === 0) return [];
    const result: Array<{
      key: string;
      left: number;
      top: number;
      length: number;
      angle: number;
      color: string;
      w: number;
    }> = [];
    const parts = series.flatMap(line =>
      splitAtBreaks(line.points).map((part, index) => ({ ...line, key: `${line.key}-${index}`, points: part })),
    );
    for (const line of parts) {
      const w = line.width ?? 2;
      const points = simplifyPolyline(
        thinPoints(line.points, MAX_POINTS).map(point => ({ x: sx(point.x), y: sy(point.y) })),
      );
      if (line.dashed) {
        getDashesAlong(points, DASHED_LENGTH, DASHED_GAP).forEach(([from, to], n) => {
          const length = Math.max(w, Math.hypot(to.x - from.x, to.y - from.y));
          result.push({
            key: `${line.key}-${n}`,
            left: (from.x + to.x) / 2 - length / 2,
            top: (from.y + to.y) / 2 - w / 2,
            length,
            angle: Math.atan2(to.y - from.y, to.x - from.x),
            color: line.color,
            w,
          });
        });
        continue;
      }
      for (let i = 0; i + 1 < points.length; i++) {
        const { x: x1, y: y1 } = points[i];
        const { x: x2, y: y2 } = points[i + 1];
        if (line.dotted) {
          getDotsAlong(points[i], points[i + 1], DOTTED_STEP).forEach((spot, n) => {
            result.push({
              key: `${line.key}-${i}-${n}`,
              left: spot.x - w / 2,
              top: spot.y - w / 2,
              length: w,
              angle: 0,
              color: line.color,
              w,
            });
          });
          continue;
        }
        const length = Math.hypot(x2 - x1, y2 - y1) + w;
        result.push({
          key: `${line.key}-${i}`,
          left: (x1 + x2) / 2 - length / 2,
          top: (y1 + y2) / 2 - w / 2,
          length,
          angle: Math.atan2(y2 - y1, x2 - x1),
          color: line.color,
          w,
        });
      }
    }
    return result;
    // sx/sy only depend on the values below.
  }, [series, width, height, xMin, xMax, yMin, yMax]);

  const lines = segments.map(segment => (
    <View
      key={segment.key}
      style={{
        position: 'absolute',
        left: segment.left,
        top: segment.top,
        width: segment.length,
        height: segment.w,
        borderRadius: segment.w / 2,
        backgroundColor: segment.color,
        transform: [{ rotate: `${segment.angle}rad` }],
      }}
    />
  ));

  return (
    <View>
      <View
        style={[styles.plot, { height }]}
        onLayout={onLayout}
      >
        {width > 0 && (
          <>
            {shade?.map(range => (
              <View
                key={`shade-${range.from}`}
                style={[styles.shade, { left: sx(range.from), width: Math.max(0, sx(range.to) - sx(range.from)) }]}
              />
            ))}
            {markX != null && <View style={[styles.mark, { left: sx(markX) }]} />}
            {guideY != null &&
              Array.from({ length: Math.ceil(width / (DASH * 2)) }, (_, i) => (
                <View
                  key={`dash-${i}`}
                  style={[styles.dash, { left: i * DASH * 2, top: sy(guideY), backgroundColor: guideColor }]}
                />
              ))}
            {reveal ? (
              <LineReveal
                reveal={reveal}
                width={width}
              >
                {lines}
              </LineReveal>
            ) : (
              lines
            )}
            {dots?.map(dot => (
              <Pressable
                key={dot.key}
                onPress={onDotPress ? () => onDotPress(dot.key) : undefined}
                hitSlop={10}
                style={[
                  styles.dot,
                  {
                    left: sx(dot.x) - DOT / 2,
                    top: sy(dot.y) - DOT / 2,
                    backgroundColor: dot.color,
                  },
                  dot.hollow && { backgroundColor: Colors.bg.input, borderColor: dot.color },
                  dot.selected && styles.dotSelected,
                ]}
              />
            ))}
          </>
        )}
      </View>
      {xLabels && width > 0 ? (
        <View style={styles.labels}>
          {dropCrowdedEnds(
            xLabels.map(label => ({
              ...label,
              center: Math.min(width - LABEL_WIDTH, Math.max(0, sx(label.x) - LABEL_WIDTH / 2)) + LABEL_WIDTH / 2,
            })),
            MIN_LABEL_GAP,
          ).map(label => (
            <Text
              key={`${label.x}`}
              style={[styles.label, { left: label.center - LABEL_WIDTH / 2 }]}
              numberOfLines={1}
            >
              {label.label}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  plot: {
    overflow: 'hidden',
    borderRadius: 8,
    backgroundColor: Colors.bg.darker,
  },
  shade: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  mark: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  dash: {
    position: 'absolute',
    width: DASH,
    height: 1,
    opacity: 0.5,
  },
  dot: {
    position: 'absolute',
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 1.5,
    borderColor: Colors.bg.primary,
  },
  dotSelected: {
    transform: [{ scale: 1.5 }],
    borderColor: Colors.text.primary,
  },
  labels: {
    height: 14,
    marginTop: 2,
  },
  label: {
    position: 'absolute',
    width: LABEL_WIDTH,
    textAlign: 'center',
    color: Colors.text.faint,
    fontSize: 9,
  },
});
