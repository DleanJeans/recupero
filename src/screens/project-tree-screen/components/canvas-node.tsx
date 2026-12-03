import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, type SharedValue, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import type { ProjectNode } from '../../../types/project';
import type { NodeProgress, NodeState } from '../../../utils/project-utils';
import { getNodeBox, TreeNodeView } from './tree-node-view';

interface CanvasNodeProps {
  node: ProjectNode;
  x: number;
  y: number;
  /** Canvas zoom, so a drag moves the node as far as the finger. */
  scale: SharedValue<number>;
  arranging: boolean;
  state: NodeState;
  progress: NodeProgress;
  color: string;
  size: number;
  selected: boolean;
  onPress: () => void;
  onMoved: (x: number, y: number) => void;
}

/** A node on the free canvas. While arranging, dragging it moves it and saves the new spot on release. */
export function CanvasNode({ node, x, y, scale, arranging, onMoved, ...nodeProps }: CanvasNodeProps) {
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const box = getNodeBox(nodeProps.size, true);

  // The saved spot moved: drop the drag offset now that the node is drawn there.
  useEffect(() => {
    dx.value = 0;
    dy.value = 0;
  }, [x, y, dx, dy]);

  const drag = Gesture.Pan()
    .enabled(arranging)
    .onUpdate(event => {
      dx.value = event.translationX / scale.value;
      dy.value = event.translationY / scale.value;
    })
    .onEnd(() => {
      if (Math.abs(dx.value) < 1 && Math.abs(dy.value) < 1) {
        dx.value = 0;
        dy.value = 0;
        return;
      }
      runOnJS(onMoved)(x + dx.value, y + dy.value);
    });

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: dx.value }, { translateY: dy.value }] }));

  return (
    <GestureDetector gesture={drag}>
      <Animated.View
        style={[
          styles.box,
          { left: x - box.centerX, top: y - box.centerY, width: box.width, height: box.height },
          style,
        ]}
      >
        <TreeNodeView
          node={node}
          compact
          {...nodeProps}
        />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ box: { position: 'absolute' } });
