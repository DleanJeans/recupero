import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useMapControlsBottom } from '../../hooks/use-map-controls-bottom';
import { usePersonLabel } from '../../hooks/use-person-labels';
import { useWebZoom } from '../../hooks/use-web-zoom';
import type { Person } from '../../types/person';
import { Colors } from '../../utils/colors';
import { describeMissing } from '../../utils/missing-relatives';
import {
  CIRCLE_RADII,
  fitPoints,
  getSectorLabel,
  type MapLayout,
  type MapLine,
  type MapTurn,
  ME_ID,
  type Point,
  zoomAt,
} from '../../utils/people-map-utils';
import { Button } from '../button';
import { CircleGuide, MapLineView, PlainSegment, SectorEdge } from './map-line';
import { MapBoxView, MapBubbleView, MapFoldView, MapNode, MissingNode, SectorLabel } from './map-node';

const MIN_SCALE = 0.35;
const MAX_SCALE = 3;
/** Names of people you rarely talk to show from this zoom up when the map is crowded. */
const LABEL_ZOOM = 1.4;
/** What the turn button does next, by how the tree is turned now. */
const TURN_BUTTONS = {
  0: { icon: 'rotate-right', label: 'Turn the tree 90°' },
  90: { icon: 'swap-horizontal', label: 'Turn the tree the other way' },
  '-90': { icon: 'family-tree', label: 'Turn the tree upright' },
} as const;

interface PeopleMapCanvasProps {
  mode: 'tree' | 'circle';
  layout: MapLayout;
  lines: MapLine[];
  people: Map<string, Person>;
  /** Your own photo or emoji, for the "You" node. */
  myEmoji: string;
  focusId?: string;
  /** People the tapped person is linked to: they stay bright. */
  nearIds: ReadonlySet<string>;
  myStrength: (personId: string) => number;
  /** The map fits these points whenever fitKey changes. */
  fitTo: Point[];
  fitKey: string;
  /** Which way the layout given here is turned. */
  turn?: MapTurn;
  /** Shows the turn button when set. */
  onTurn?: () => void;
  onPressPerson: (personId: string) => void;
  /** A dashed person, by the id they have in the layout. */
  onPressMissing?: (missingId: string) => void;
  onPressLine: (line: MapLine) => void;
  onPressBubble: (groupId: string) => void;
  onPressFold: (personId: string) => void;
  onPressBackground: () => void;
}

/** The people map itself: drag to move, pinch, Ctrl + scroll or the buttons to zoom, tap people, lines and bubbles. */
export function PeopleMapCanvas({
  mode,
  layout,
  lines,
  people,
  myEmoji,
  focusId,
  nearIds,
  myStrength,
  fitTo,
  fitKey,
  turn = 0,
  onTurn,
  onPressPerson,
  onPressMissing,
  onPressLine,
  onPressBubble,
  onPressFold,
  onPressBackground,
}: PeopleMapCanvasProps) {
  const labelOf = usePersonLabel();
  const controlsBottom = useMapControlsBottom();
  const [view, setView] = useState({ width: 0, height: 0 });
  // Zoomed in far enough to name everyone
  const [closeUp, setCloseUp] = useState(false);
  const frame = useRef<View>(null);
  const scale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const saved = useSharedValue({ scale: 1, tx: 0, ty: 0 });

  // Where the map was last put, so the zoom buttons never read a value that is still changing
  const target = useRef({ scale: 1, tx: 0, ty: 0 });
  const moveTo = useCallback(
    (next: { scale: number; tx: number; ty: number }) => {
      target.current = next;
      scale.value = next.scale;
      tx.value = next.tx;
      ty.value = next.ty;
      setCloseUp(next.scale >= LABEL_ZOOM);
    },
    [scale, tx, ty],
  );
  const settle = useCallback((next: { scale: number; tx: number; ty: number }) => {
    target.current = next;
    setCloseUp(next.scale >= LABEL_ZOOM);
  }, []);

  const fit = useCallback(
    (points: Point[]) => moveTo(fitPoints(points, view, { padding: 40, minScale: MIN_SCALE, maxScale: 1.6 })),
    [moveTo, view],
  );

  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: layout.width, y: layout.height },
  ];
  // Refit only when asked (fitKey), when the map is turned or when the window changes size
  useEffect(() => {
    if (view.width > 0) fit(fitTo.length ? fitTo : corners);
  }, [fitKey, turn, view.width, view.height]);

  const zoomBy = (factor: number, at: Point = { x: view.width / 2, y: view.height / 2 }) => {
    moveTo(zoomAt(target.current, factor, at, { minScale: MIN_SCALE, maxScale: MAX_SCALE }));
  };
  useWebZoom(frame, zoomBy);

  const pan = Gesture.Pan()
    .averageTouches(true)
    .onStart(() => {
      saved.value = { scale: scale.value, tx: tx.value, ty: ty.value };
    })
    .onUpdate(event => {
      tx.value = saved.value.tx + event.translationX;
      ty.value = saved.value.ty + event.translationY;
    })
    .onEnd(() => {
      runOnJS(settle)({ scale: scale.value, tx: tx.value, ty: ty.value });
    });
  const pinch = Gesture.Pinch()
    .onStart(() => {
      saved.value = { scale: scale.value, tx: tx.value, ty: ty.value };
    })
    .onUpdate(event => {
      const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, saved.value.scale * event.scale));
      const ratio = next / saved.value.scale;
      // Keep the point between the fingers still
      scale.value = next;
      tx.value = event.focalX - (event.focalX - saved.value.tx) * ratio;
      ty.value = event.focalY - (event.focalY - saved.value.ty) * ratio;
    })
    .onEnd(() => {
      runOnJS(settle)({ scale: scale.value, tx: tx.value, ty: ty.value });
    });
  const gesture = Gesture.Simultaneous(pan, pinch);

  const contentStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setView(current => (current.width === width && current.height === height ? current : { width, height }));
  };

  const nameOf = (id: string) => {
    const person = people.get(id);
    return person && labelOf(person);
  };
  const crowded = layout.positions.size > 30;
  const center = layout.center;
  return (
    <View
      ref={frame}
      style={styles.viewport}
      onLayout={onLayout}
    >
      <GestureDetector gesture={gesture}>
        <View
          style={styles.viewport}
          collapsable={false}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onPressBackground}
            accessible={false}
          />
          <Animated.View style={[styles.content, { width: layout.width, height: layout.height }, contentStyle]}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={onPressBackground}
              accessible={false}
            />
            {center
              ? Object.values(CIRCLE_RADII).map(radius => (
                  <CircleGuide
                    key={radius}
                    center={center}
                    radius={radius}
                  />
                ))
              : null}
            {center
              ? layout.sectors.map(sector => (
                  <React.Fragment key={sector.groupId}>
                    <SectorEdge
                      center={center}
                      angle={sector.start}
                    />
                    <SectorLabel
                      point={getSectorLabel(sector, center)}
                      name={sector.name}
                    />
                  </React.Fragment>
                ))
              : null}
            {layout.boxes.map(box => (
              <MapBoxView
                key={box.groupId}
                box={box}
                note={mode === 'tree' ? 'friends of the family' : undefined}
              />
            ))}
            <View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { opacity: focusId ? 0.3 : 1 }]}
            >
              {layout.segments.map(segment => (
                <PlainSegment
                  key={`${segment.x1},${segment.y1},${segment.x2},${segment.y2}`}
                  segment={segment}
                />
              ))}
            </View>
            {lines.map(line => {
              const from = layout.positions.get(line.fromId);
              const to = layout.positions.get(line.toId);
              if (!from || !to) return null;
              return (
                <MapLineView
                  key={line.key}
                  line={line}
                  from={from}
                  to={to}
                  onPress={onPressLine}
                />
              );
            })}
            {[...layout.positions].map(([id, point]) => {
              const me = id === ME_ID;
              const person = people.get(id);
              if (!me && !person) return null;
              const showLabel = mode === 'tree' || !crowded || closeUp || me || id === focusId || myStrength(id) >= 2;
              return (
                <MapNode
                  key={id}
                  point={point}
                  name={person && !me ? labelOf(person) : 'You'}
                  emoji={me ? myEmoji : (person?.emoji ?? '🧑')}
                  me={me}
                  deceased={!me && person?.deceased}
                  focused={id === focusId}
                  dim={!!focusId && !nearIds.has(id)}
                  showLabel={showLabel}
                  // Turned, the couples' lines run down through the names
                  backed={turn !== 0}
                  onPress={() => onPressPerson(id)}
                />
              );
            })}
            {layout.missing.map(person => {
              const point = layout.positions.get(person.id);
              return point ? (
                <MissingNode
                  key={person.id}
                  point={point}
                  label={`Add ${describeMissing(person, nameOf)}`}
                  dim={!!focusId}
                  onPress={onPressMissing ? () => onPressMissing(person.id) : undefined}
                />
              ) : null;
            })}
            {layout.bubbles.map(bubble => (
              <MapBubbleView
                key={bubble.groupId}
                bubble={bubble}
                onPress={() => onPressBubble(bubble.groupId)}
              />
            ))}
            {layout.folds.map(fold => (
              <MapFoldView
                key={fold.personId}
                fold={fold}
                toward={turn === 0 ? 'down' : turn === 90 ? 'left' : 'right'}
                onPress={() => onPressFold(fold.personId)}
              />
            ))}
          </Animated.View>
        </View>
      </GestureDetector>
      <View style={[styles.zoom, { bottom: controlsBottom }]}>
        {onTurn ? (
          <Button
            variant="icon"
            onPress={onTurn}
            style={styles.zoomButton}
            accessibilityLabel={TURN_BUTTONS[turn].label}
          >
            <MaterialCommunityIcons
              name={TURN_BUTTONS[turn].icon}
              size={20}
              color={Colors.text.secondary}
            />
          </Button>
        ) : null}
        <Button
          variant="icon"
          onPress={() => zoomBy(1.3)}
          style={styles.zoomButton}
          accessibilityLabel="Zoom in"
        >
          <Ionicons
            name="add"
            size={20}
            color={Colors.text.secondary}
          />
        </Button>
        <Button
          variant="icon"
          onPress={() => zoomBy(1 / 1.3)}
          style={styles.zoomButton}
          accessibilityLabel="Zoom out"
        >
          <Ionicons
            name="remove"
            size={20}
            color={Colors.text.secondary}
          />
        </Button>
        <Button
          variant="icon"
          onPress={() => fit([...layout.positions.values()])}
          style={styles.zoomButton}
          accessibilityLabel="Fit everyone"
        >
          <Ionicons
            name="scan-outline"
            size={18}
            color={Colors.text.secondary}
          />
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  viewport: { flex: 1, overflow: 'hidden' },
  content: { position: 'absolute', left: 0, top: 0, transformOrigin: 'top left' },
  zoom: { position: 'absolute', right: 10, gap: 6 },
  zoomButton: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border.default,
    backgroundColor: Colors.bg.card,
  },
});
