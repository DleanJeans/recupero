import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useRef, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { AppIcon } from '../../../components/app-icon';
import { ToggleNamesButton } from '../../../components/category-picker/toggle-names-button';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { Category } from '../../../types/behavior';
import type { RootStackParamList } from '../../../types/navigation';
import {
  ARCHIVED_CATEGORY_FILTER_ID,
  ARCHIVED_FILTER_LABEL,
  getActiveBehaviors,
  isArchivedCategoryFilterId,
} from '../../../utils/archive-utils';
import { computeBehaviorCounts } from '../../../utils/behavior-counts';
import { CATEGORY_CHIP_GAP, fitCategoryRow } from '../../../utils/category-row-utils';
import { Colors } from '../../../utils/colors';

const CATEGORY_GRID_ANIMATION_DURATION = 240;
const CATEGORY_CHIP_HEIGHT = 32;
const MORE_CHIP_WIDTH = 62;
const SWIPE_ACTIVATE_DISTANCE = 8;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface Props {
  selectedCategoryId: string | null;
  onSelectCategory: (id: string | null) => void;
}

export const CategoriesFilter = React.memo(function CategoriesFilter({ selectedCategoryId, onSelectCategory }: Props) {
  const navigation = useNavigation<NavigationProp>();
  const categories = useBehaviorStore(s => s.categories);
  const behaviors = useBehaviorStore(s => s.behaviors);
  const hideNames = useSettingsStore(s => s.hideCategoryNames);
  const [expanded, setExpanded] = useState(false);
  const [renderExpanded, setRenderExpanded] = useState(false);
  const [gridWidth, setGridWidth] = useState(0);
  const [chipWidths, setChipWidths] = useState<Record<string, number>>({});
  const gridHeight = useSharedValue(0);
  const gridAnimationTarget = useSharedValue(0);
  const collapsedGridHeight = useSharedValue(0);
  const expandedGridHeight = useSharedValue(0);
  const expandedRef = useRef(false);
  const transitionIdRef = useRef(0);
  const animatedGridStyle = useAnimatedStyle(() => ({
    height: gridHeight.value || undefined,
  }));

  const handleChipLayout = (key: string, event: LayoutChangeEvent) => {
    const { width } = event.nativeEvent.layout;
    setChipWidths(current => (current[key] === width ? current : { ...current, [key]: width }));
  };

  const activeBehaviors = useMemo(() => getActiveBehaviors(behaviors), [behaviors]);
  const archivedCount = behaviors.length - activeBehaviors.length;
  const archivedSelected = isArchivedCategoryFilterId(selectedCategoryId);
  const { behaviorCounts, allCount } = useMemo(() => computeBehaviorCounts(activeBehaviors), [activeBehaviors]);
  const hasArchivedChip = archivedCount > 0 || archivedSelected;
  const collapsedFit = useMemo(
    () =>
      fitCategoryRow({
        ids: categories.map(category => category.id),
        widths: { ...chipWidths, more: MORE_CHIP_WIDTH },
        rowWidth: gridWidth,
        selectedId: selectedCategoryId,
        alwaysShowMore: hasArchivedChip && !archivedSelected,
      }),
    [categories, chipWidths, gridWidth, hasArchivedChip, archivedSelected, selectedCategoryId],
  );
  const collapsedCategories = useMemo(() => {
    if (!collapsedFit) return categories;
    return collapsedFit.visibleIds
      .map(id => categories.find(category => category.id === id))
      .filter((category): category is Category => category != null);
  }, [categories, collapsedFit]);

  const visibleCategories = renderExpanded ? categories : collapsedCategories;

  const handleCategoryLongPress = (category: Category) => {
    navigation.navigate('CategoryForm', { categoryId: category.id });
  };

  // The Archived chip only shows once expanded (or while it is the selected filter), so it also needs the toggle.
  const showArchivedChip = hasArchivedChip && (renderExpanded || archivedSelected);
  const canExpand = collapsedFit ? collapsedFit.showMore : hasArchivedChip || categories.length > 0;
  const hiddenCount = categories.length - collapsedCategories.length + (hasArchivedChip && !archivedSelected ? 1 : 0);

  const finishCollapse = (transitionId: number) => {
    if (transitionIdRef.current === transitionId && !expandedRef.current) {
      setRenderExpanded(false);
    }
  };

  const handleToggleExpanded = () => {
    const nextExpanded = !expandedRef.current;
    expandedRef.current = nextExpanded;
    const transitionId = transitionIdRef.current + 1;
    transitionIdRef.current = transitionId;
    setExpanded(nextExpanded);

    if (nextExpanded) {
      setRenderExpanded(true);
      const targetHeight = expandedGridHeight.value;
      if (targetHeight > 0) {
        gridAnimationTarget.value = targetHeight;
        gridHeight.value = withTiming(targetHeight, { duration: CATEGORY_GRID_ANIMATION_DURATION });
      }
      return;
    }

    const targetHeight = collapsedGridHeight.value;
    if (targetHeight <= 0) {
      setRenderExpanded(false);
      return;
    }

    gridAnimationTarget.value = targetHeight;
    gridHeight.value = withTiming(targetHeight, { duration: CATEGORY_GRID_ANIMATION_DURATION }, finished => {
      if (finished) runOnJS(finishCollapse)(transitionId);
    });
  };

  // Swipe down on the chips = Show more, swipe up = Show less. Captures only a mostly-vertical move in the
  // direction that changes state, so taps, long-presses and the chips' own touches keep working.
  const swipeStateRef = useRef({ canExpand, toggle: handleToggleExpanded });
  swipeStateRef.current = { canExpand, toggle: handleToggleExpanded };
  const swipeResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_event, gesture) => {
        const { dx, dy } = gesture;
        if (Math.abs(dy) < SWIPE_ACTIVATE_DISTANCE || Math.abs(dy) < Math.abs(dx) * 1.5) return false;
        return swipeStateRef.current.canExpand && dy > 0 !== expandedRef.current;
      },
      onPanResponderGrant: () => swipeStateRef.current.toggle(),
      onPanResponderTerminationRequest: () => false,
    }),
  ).current;

  return (
    <View style={styles.container}>
      <Animated.View
        {...swipeResponder.panHandlers}
        style={[styles.gridViewport, animatedGridStyle]}
      >
        <View
          onLayout={(event: LayoutChangeEvent) => {
            const { height, width } = event.nativeEvent.layout;
            setGridWidth(width);

            const measuredHeight = renderExpanded ? expandedGridHeight : collapsedGridHeight;
            measuredHeight.value = height;
            if (gridHeight.value === 0) {
              gridHeight.value = height;
              gridAnimationTarget.value = height;
            } else if (gridAnimationTarget.value !== height) {
              gridAnimationTarget.value = height;
              gridHeight.value = withTiming(height, { duration: CATEGORY_GRID_ANIMATION_DURATION });
            }
          }}
          style={styles.grid}
        >
          <CategoryChip
            label="All"
            count={allCount}
            active={selectedCategoryId === null}
            iconOnly={hideNames}
            onLayout={event => handleChipLayout('all', event)}
            onPress={() => onSelectCategory(null)}
          />
          {visibleCategories.map(category => (
            <CategoryChip
              key={category.id}
              icon={category.emoji}
              label={category.name}
              count={behaviorCounts[category.id] ?? 0}
              active={selectedCategoryId === category.id}
              iconOnly={hideNames}
              onLayout={event => handleChipLayout(category.id, event)}
              onPress={() => onSelectCategory(category.id)}
              onLongPress={() => handleCategoryLongPress(category)}
            />
          ))}
          {showArchivedChip && (
            <CategoryChip
              icon="🗄️"
              label={ARCHIVED_FILTER_LABEL}
              count={archivedCount}
              active={archivedSelected}
              iconOnly={hideNames}
              dashed
              onPress={() => onSelectCategory(archivedSelected ? null : ARCHIVED_CATEGORY_FILTER_ID)}
            />
          )}
          {renderExpanded && <ToggleNamesButton />}
          {(renderExpanded || canExpand) && (
            <CategoryExpandButton
              expanded={expanded}
              hiddenCount={hiddenCount}
              onPress={handleToggleExpanded}
            />
          )}
        </View>
      </Animated.View>
    </View>
  );
});

interface CategoryExpandButtonProps {
  expanded: boolean;
  hiddenCount: number;
  onPress: () => void;
}

/** Last chip of the row: "+N ▾" opens every category in place, "▴" folds them back to one row. */
function CategoryExpandButton({ expanded, hiddenCount, onPress }: CategoryExpandButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={expanded ? 'Show fewer categories' : `Show ${hiddenCount} more categories`}
      accessibilityState={{ expanded }}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.chip, styles.toggleChip, pressed && styles.chipPressed]}
    >
      <Text
        style={styles.toggleLabel}
        numberOfLines={1}
      >
        {expanded ? 'Less ▴' : hiddenCount > 0 ? `+${hiddenCount} ▾` : 'More ▾'}
      </Text>
    </Pressable>
  );
}

interface CategoryChipProps {
  icon?: string;
  iconOnly?: boolean;
  label: string;
  count: number;
  active: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
  /** Dashed border, for the Archived chip. */
  dashed?: boolean;
}

function CategoryChip({
  icon,
  iconOnly = false,
  label,
  count,
  active,
  onPress,
  onLongPress,
  onLayout,
  dashed = false,
}: CategoryChipProps) {
  return (
    <Pressable
      accessibilityLabel={`${label}, ${count} behaviors`}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onLongPress={onLongPress}
      onLayout={onLayout}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        dashed && styles.chipDashed,
        active && styles.chipActive,
        pressed && styles.chipPressed,
      ]}
    >
      {icon ? (
        <AppIcon
          value={icon}
          style={[styles.icon, !active && styles.iconInactive]}
        />
      ) : (
        iconOnly && (
          <Text style={[styles.chipLabel, active ? styles.chipLabelActive : styles.chipLabelInactive]}>{label}</Text>
        )
      )}
      {!iconOnly && (
        <Text style={[styles.chipLabel, active ? styles.chipLabelActive : styles.chipLabelInactive]}>{label}</Text>
      )}
      <Text style={[styles.count, active ? styles.countActive : styles.countInactive]}>{count}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginBottom: 10,
  },
  gridViewport: {
    overflow: 'hidden',
    width: '100%',
  },
  toggleChip: {
    width: MORE_CHIP_WIDTH,
    justifyContent: 'center',
    paddingHorizontal: 0,
    borderColor: 'rgba(74, 222, 128, 0.3)',
  },
  toggleLabel: {
    color: Colors.type.desirable,
    fontSize: 13,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    flexShrink: 0,
    gap: CATEGORY_CHIP_GAP,
    width: '100%',
    alignItems: 'center',
  },
  chip: {
    height: CATEGORY_CHIP_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    backgroundColor: Colors.bg.card,
    borderColor: Colors.border.default,
    borderRadius: CATEGORY_CHIP_HEIGHT / 2,
    borderWidth: 1,
  },
  chipDashed: {
    borderStyle: 'dashed',
    borderColor: Colors.border.light,
  },
  chipActive: {
    backgroundColor: 'rgba(74, 222, 128, 0.12)',
    borderColor: 'rgba(74, 222, 128, 0.4)',
  },
  chipPressed: {
    opacity: 0.7,
  },
  icon: {
    fontSize: 14,
  },
  iconInactive: {
    opacity: 0.85,
  },
  chipLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  chipLabelActive: {
    color: Colors.type.desirable,
  },
  chipLabelInactive: {
    color: Colors.text.muted,
  },
  count: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  countActive: {
    color: Colors.type.desirable,
  },
  countInactive: {
    color: Colors.text.dim,
  },
});
