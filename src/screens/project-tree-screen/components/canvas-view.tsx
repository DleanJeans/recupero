import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useProjectsStore } from '../../../store/projects-store';
import type { Project } from '../../../types/project';
import { Colors } from '../../../utils/colors';
import {
  evaluateNode,
  getCanvasPositions,
  getLineGeometry,
  getNodeState,
  layoutTree,
  type ProjectContext,
} from '../../../utils/project-utils';
import { CanvasNode } from './canvas-node';

const NODE_SIZE = 48;
const LINE = 3;
const MIN_SCALE = 0.4;
const MAX_SCALE = 2.5;
const CONTENT_MARGIN = 200;
/** Nodes can't be dragged further up or left than this, so they stay inside the content. */
const MIN_POSITION = 60;

interface CanvasViewProps {
  project: Project;
  context: ProjectContext;
  selectedId?: string;
  /** Drag nodes to move them instead of panning. */
  arranging: boolean;
  onPressNode: (nodeId: string) => void;
}

/** Free canvas (layout C): drag to pan, pinch to zoom. Nodes sit where they were dragged, or where the tree would
 *  put them until then. Lines are straight. */
export function CanvasView({ project, context, selectedId, arranging, onPressNode }: CanvasViewProps) {
  const setNodeCanvasPosition = useProjectsStore(s => s.setNodeCanvasPosition);
  const positions = useMemo(
    () => getCanvasPositions(project, layoutTree(project, { mainGap: 130, crossGap: 110, padding: 80 }, 65)),
    [project],
  );
  const byId = useMemo(() => new Map(project.nodes.map(node => [node.id, node])), [project.nodes]);
  // The content must cover every node: Android ignores touches outside a view's bounds.
  const contentSize = useMemo(() => {
    let width = 0;
    let height = 0;
    for (const position of positions.values()) {
      width = Math.max(width, position.x + CONTENT_MARGIN);
      height = Math.max(height, position.y + CONTENT_MARGIN);
    }
    return { width, height };
  }, [positions]);

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedTx = useSharedValue(0);
  const savedTy = useSharedValue(0);

  // While arranging, one finger drags nodes, so panning takes two.
  const pan = Gesture.Pan()
    .minPointers(arranging ? 2 : 1)
    .averageTouches(true)
    .onStart(() => {
      savedTx.value = tx.value;
      savedTy.value = ty.value;
    })
    .onUpdate(event => {
      tx.value = savedTx.value + event.translationX;
      ty.value = savedTy.value + event.translationY;
    });
  const pinch = Gesture.Pinch()
    .onStart(() => {
      savedScale.value = scale.value;
    })
    .onUpdate(event => {
      scale.value = Math.min(MAX_SCALE, Math.max(MIN_SCALE, savedScale.value * event.scale));
    });
  const gesture = Gesture.Simultaneous(pan, pinch);

  const contentStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={styles.viewport}
        collapsable={false}
      >
        <Animated.View style={[styles.content, contentSize, contentStyle]}>
          {project.nodes.flatMap(child =>
            child.parentIds.map(parentId => {
              const from = positions.get(parentId);
              const to = positions.get(child.id);
              if (!from || !to) return null;
              const line = getLineGeometry(from.x, from.y, to.x, to.y);
              return (
                <View
                  key={`${parentId}-${child.id}`}
                  style={[
                    styles.line,
                    {
                      left: line.cx - line.length / 2,
                      top: line.cy - LINE / 2,
                      width: line.length,
                      backgroundColor: byId.get(parentId)?.unlockedAt != null ? project.color : Colors.border.dim,
                      transform: [{ rotate: `${line.angle}deg` }],
                    },
                  ]}
                />
              );
            }),
          )}
          {project.nodes.map(node => {
            const position = positions.get(node.id);
            if (!position) return null;
            return (
              <CanvasNode
                key={node.id}
                node={node}
                x={position.x}
                y={position.y}
                scale={scale}
                arranging={arranging}
                state={getNodeState(node, byId)}
                progress={evaluateNode(node, byId, context)}
                color={project.color}
                size={NODE_SIZE}
                selected={node.id === selectedId}
                onPress={() => onPressNode(node.id)}
                onMoved={(x, y) =>
                  setNodeCanvasPosition(project.id, node.id, {
                    x: Math.round(Math.max(MIN_POSITION, x)),
                    y: Math.round(Math.max(MIN_POSITION, y)),
                  })
                }
              />
            );
          })}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  viewport: { flex: 1, overflow: 'hidden' },
  content: { position: 'absolute', left: 0, top: 0, transformOrigin: 'top left' },
  line: { position: 'absolute', height: LINE, borderRadius: LINE / 2 },
});
