import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppModal } from '../../../components/app-modal';
import { Text } from '../../../components/text';
import { useProjectsStore } from '../../../store/projects-store';
import type { Project, TreeDirection } from '../../../types/project';
import { Colors } from '../../../utils/colors';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];
const DIRECTIONS: Array<{ direction: TreeDirection; label: string; icon: IoniconName }> = [
  { direction: 'down', label: 'Down', icon: 'arrow-down' },
  { direction: 'up', label: 'Up', icon: 'arrow-up' },
  { direction: 'right', label: 'Right', icon: 'arrow-forward' },
  { direction: 'left', label: 'Left', icon: 'arrow-back' },
];

interface LayoutSheetProps {
  project: Project;
  onClose: () => void;
}

/** Tree or free canvas, which way the tree grows, and mirroring. */
export function LayoutSheet({ project, onClose }: LayoutSheetProps) {
  const insets = useSafeAreaInsets();
  const setLayout = useProjectsStore(s => s.setLayout);
  const clearCanvasPositions = useProjectsStore(s => s.clearCanvasPositions);
  const direction = project.direction ?? 'down';
  const canvas = project.mode === 'canvas';
  const horizontal = direction === 'right' || direction === 'left';

  return (
    <AppModal
      visible
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="Close"
      />
      <View style={[styles.sheet, { paddingBottom: 24 + insets.bottom }]}>
        <View style={styles.grab} />
        <Text style={styles.heading}>View</Text>
        <View style={styles.segment}>
          {(['tree', 'canvas'] as const).map(mode => {
            const on = (mode === 'canvas') === canvas;
            return (
              <Pressable
                key={mode}
                style={[styles.segmentItem, on && styles.segmentOn]}
                onPress={() => setLayout(project.id, { mode })}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <Text
                  style={[styles.segmentText, on && styles.segmentTextOn]}
                  numberOfLines={1}
                >
                  {mode === 'tree' ? 'Tree' : 'Free canvas'}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.hint}>
          {canvas
            ? 'Drag to move around, pinch to zoom. Tap Move nodes to drag nodes anywhere.'
            : 'Nodes line up by level automatically.'}
        </Text>

        <Text style={styles.heading}>{canvas ? 'Layout for nodes not moved yet' : 'Grows'}</Text>
        <View style={styles.row}>
          {DIRECTIONS.map(item => {
            const on = item.direction === direction;
            return (
              <Pressable
                key={item.direction}
                style={[styles.dir, on && { borderColor: project.color, backgroundColor: `${project.color}22` }]}
                onPress={() => setLayout(project.id, { direction: item.direction })}
                accessibilityRole="button"
                accessibilityLabel={`Grow ${item.label}`}
                accessibilityState={{ selected: on }}
              >
                <Ionicons
                  name={item.icon}
                  size={22}
                  color={on ? project.color : Colors.text.light}
                />
                <Text
                  style={[styles.dirLabel, on && { color: project.color }]}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          style={styles.flipRow}
          onPress={() => setLayout(project.id, { flipped: !project.flipped })}
          accessibilityRole="switch"
          accessibilityState={{ checked: !!project.flipped }}
        >
          <Ionicons
            name={horizontal ? 'swap-vertical' : 'swap-horizontal'}
            size={20}
            color={Colors.text.light}
          />
          <Text
            style={styles.flipText}
            numberOfLines={1}
          >
            {horizontal ? 'Flip top to bottom' : 'Flip left to right'}
          </Text>
          <View style={[styles.toggle, project.flipped && { backgroundColor: project.color }]}>
            <View style={[styles.knob, project.flipped && styles.knobOn]} />
          </View>
        </Pressable>
        {canvas && project.nodes.some(node => node.canvas) && (
          <Pressable
            style={styles.flipRow}
            onPress={() => clearCanvasPositions(project.id)}
            accessibilityRole="button"
          >
            <Ionicons
              name="grid-outline"
              size={20}
              color={Colors.text.light}
            />
            <Text
              style={styles.flipText}
              numberOfLines={1}
            >
              Line nodes up again
            </Text>
          </Pressable>
        )}
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    backgroundColor: Colors.bg.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: Colors.border.dim,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  grab: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border.light,
    alignSelf: 'center',
    marginBottom: 8,
  },
  heading: { color: Colors.text.muted, fontSize: 12, fontWeight: '700', marginTop: 14, marginBottom: 8 },
  hint: { color: Colors.text.faint, fontSize: 12, marginTop: 6 },
  segment: { flexDirection: 'row', backgroundColor: Colors.bg.input, borderRadius: 12, padding: 3 },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 10 },
  segmentOn: { backgroundColor: Colors.bg.elevated },
  segmentText: { color: Colors.text.light, fontSize: 14, fontWeight: '600' },
  segmentTextOn: { color: Colors.text.primary },
  row: { flexDirection: 'row', gap: 8 },
  dir: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.border.default,
    backgroundColor: Colors.bg.input,
  },
  dirLabel: { color: Colors.text.light, fontSize: 12, fontWeight: '600' },
  flipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: Colors.bg.input,
  },
  flipText: { color: Colors.text.primary, fontSize: 14, flex: 1 },
  toggle: { width: 42, height: 24, borderRadius: 12, backgroundColor: Colors.border.light, padding: 3 },
  knob: { width: 18, height: 18, borderRadius: 9, backgroundColor: Colors.text.primary },
  knobOn: { marginLeft: 18 },
});
