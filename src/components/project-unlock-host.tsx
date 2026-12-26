import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFloatingInsets } from '../hooks/use-floating-insets';
import { useIsWide } from '../hooks/use-wide-layout';
import { useProjectUnlockStore } from '../store/project-unlock-store';
import { Colors } from '../utils/colors';
import { WIDE_TOAST_MAX } from '../utils/wide-layout-utils';
import { AppIcon } from './app-icon';
import { Text } from './text';

const SHOW_MS = 4500;
const EDGE_GAP = 12;

interface ProjectUnlockHostProps {
  onOpen: (projectId: string) => void;
  /** Width of the side rail or sidebar; the banner centres over the page beside it. */
  sideNavWidth?: number;
}

/** Banner at the top for each unlocked skill-tree node, one at a time. Tapping it opens the project. */
export function ProjectUnlockHost({ onOpen, sideNavWidth = 0 }: ProjectUnlockHostProps) {
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const sideInsets = useFloatingInsets(EDGE_GAP, sideNavWidth);
  const notice = useProjectUnlockStore(s => s.notices[0]);
  const dismiss = useProjectUnlockStore(s => s.dismiss);
  const slide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!notice) return;
    slide.setValue(0);
    Animated.spring(slide, { toValue: 1, useNativeDriver: true, friction: 8 }).start();
    const timer = setTimeout(() => dismiss(notice.id), SHOW_MS);
    return () => clearTimeout(timer);
  }, [notice, dismiss, slide]);

  if (!notice) return null;

  return (
    <Animated.View
      // The empty strip beside the card must not swallow clicks on the header behind it
      pointerEvents="box-none"
      style={[
        styles.wrap,
        sideInsets,
        {
          top: insets.top + 8,
          opacity: slide,
          transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] }) }],
        },
      ]}
    >
      <Pressable
        style={[styles.card, wide && styles.cardWide]}
        onPress={() => {
          dismiss(notice.id);
          onOpen(notice.projectId);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${notice.nodeTitle} unlocked in ${notice.projectName}`}
      >
        <View style={styles.icon}>
          <AppIcon
            value={notice.nodeEmoji}
            fallback="🔓"
            size={styles.emoji.fontSize}
          />
        </View>
        <View style={styles.text}>
          <Text
            style={styles.title}
            numberOfLines={1}
          >
            {notice.projectComplete ? 'Project complete!' : `${notice.nodeTitle} unlocked`}
          </Text>
          <Text
            style={styles.subtitle}
            numberOfLines={1}
          >
            {notice.projectComplete ? `${notice.projectName} · every node done` : notice.projectName}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', alignItems: 'center' },
  card: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#14532d',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#4ade80',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  // Wide windows: a compact card instead of a banner across the page.
  cardWide: { maxWidth: WIDE_TOAST_MAX },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.bg.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 22 },
  text: { flex: 1, minWidth: 0 },
  title: { color: '#dcfce7', fontSize: 15, fontWeight: '700' },
  subtitle: { color: '#86efac', fontSize: 12 },
});
