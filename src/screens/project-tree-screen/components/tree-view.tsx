import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { Project } from '../../../types/project';
import { Colors } from '../../../utils/colors';
import {
  evaluateNode,
  getNodeState,
  isHorizontal,
  layoutTree,
  type ProjectContext,
} from '../../../utils/project-utils';
import { getNodeBox, TreeNodeView } from './tree-node-view';

const NODE_SIZE = 60;
const LINE = 3;
/** Node circle plus its two label lines. */
const NODE_WITH_LABEL = NODE_SIZE / 2 + 40;

interface TreeViewProps {
  project: Project;
  context: ProjectContext;
  selectedId?: string;
  bottomPadding: number;
  onPressNode: (nodeId: string) => void;
}

/** The auto-laid-out tree (layout A), facing the project's direction, scrollable both ways. */
export function TreeView({ project, context, selectedId, bottomPadding, onPressNode }: TreeViewProps) {
  const direction = project.direction ?? 'down';
  const layout = useMemo(() => {
    const horizontal = isHorizontal(direction);
    const metrics = horizontal
      ? { mainGap: 150, crossGap: 112, padding: 70 }
      : { mainGap: 130, crossGap: 130, padding: 70 };
    // Where the elbow turns, measured from the parent's level: halfway when growing sideways, past the
    // parent's label when growing down, and short of the child's label when growing up.
    const gapPastLabel = (metrics.mainGap - NODE_WITH_LABEL - NODE_SIZE / 2) / 2;
    const turnOffset = horizontal
      ? metrics.mainGap / 2
      : direction === 'down'
        ? NODE_WITH_LABEL + gapPastLabel
        : NODE_SIZE / 2 + gapPastLabel;
    return layoutTree(project, metrics, turnOffset);
  }, [project, direction]);
  const byId = useMemo(() => new Map(project.nodes.map(node => [node.id, node])), [project.nodes]);
  const box = getNodeBox(NODE_SIZE);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }}>
      <ScrollView
        horizontal
        contentContainerStyle={styles.hContent}
      >
        <View style={{ width: layout.width, height: layout.height + 20 }}>
          {layout.segments.map((segment, index) => {
            const vertical = segment.x1 === segment.x2;
            const left = Math.min(segment.x1, segment.x2) - (vertical ? LINE / 2 : 0);
            const top = Math.min(segment.y1, segment.y2) - (vertical ? 0 : LINE / 2);
            return (
              <View
                key={`s${index}`}
                style={[
                  styles.line,
                  {
                    left,
                    top,
                    width: vertical ? LINE : Math.abs(segment.x2 - segment.x1) + LINE / 2,
                    height: vertical ? Math.abs(segment.y2 - segment.y1) + LINE / 2 : LINE,
                    backgroundColor: segment.fromUnlocked ? project.color : Colors.border.dim,
                  },
                ]}
              />
            );
          })}
          {layout.nodes.map(placed => {
            const node = byId.get(placed.id);
            if (!node) return null;
            return (
              <View
                key={node.id}
                style={[
                  styles.box,
                  { left: placed.x - box.centerX, top: placed.y - box.centerY, width: box.width, height: box.height },
                ]}
              >
                <TreeNodeView
                  node={node}
                  state={getNodeState(node, byId)}
                  progress={evaluateNode(node, byId, context)}
                  color={project.color}
                  size={NODE_SIZE}
                  selected={node.id === selectedId}
                  onPress={() => onPressNode(node.id)}
                />
              </View>
            );
          })}
        </View>
      </ScrollView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  hContent: { flexGrow: 1, justifyContent: 'center' },
  line: { position: 'absolute', borderRadius: LINE / 2 },
  box: { position: 'absolute' },
});
