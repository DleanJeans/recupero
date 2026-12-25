import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { DashboardWidget, DashboardWidgetType } from '../../types/dashboard';
import { Colors } from '../../utils/colors';
import {
  DASHBOARD_GAP,
  DASHBOARD_ROW_HEIGHT,
  getWidgetSizes,
  WIDGET_INFO,
  WIDGET_TYPES,
} from '../../utils/dashboard-utils';
import { Text } from '../text';
import { WidgetCard } from './widget-card';

/** Every widget at its smallest size. Small ones come first, so two always share a row. */
const PREVIEWS: DashboardWidget[] = WIDGET_TYPES.map(type => ({
  id: `preview-${type}`,
  type,
  size: getWidgetSizes(type)[0],
})).sort((a, b) => Number(a.size !== 'small') - Number(b.size !== 'small'));

interface WidgetGalleryProps {
  onAdd: (type: DashboardWidgetType) => void;
  /** One widget per row, for the narrow panel on wide windows. */
  singleColumn?: boolean;
}

/** The widgets to choose from, each showing the user's own data. */
export function WidgetGallery({ onAdd, singleColumn }: WidgetGalleryProps) {
  return (
    <View style={styles.grid}>
      {PREVIEWS.map(widget => {
        const { name } = WIDGET_INFO[widget.type];
        return (
          <Pressable
            key={widget.type}
            style={({ pressed }) => [
              styles.item,
              (singleColumn || widget.size !== 'small') && styles.itemWide,
              pressed && styles.pressed,
            ]}
            onPress={() => onAdd(widget.type)}
            accessibilityRole="button"
            accessibilityLabel={`Add ${name}`}
          >
            <View style={styles.preview}>
              <WidgetCard
                widget={widget}
                inert
                style={!singleColumn && styles.sheetCard}
              />
            </View>
            <View style={styles.caption}>
              <Text
                style={styles.name}
                numberOfLines={1}
              >
                {name}
              </Text>
              <Ionicons
                name="add"
                size={20}
                color={Colors.text.secondary}
              />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: DASHBOARD_GAP, rowGap: 14 },
  item: { flexGrow: 1, flexShrink: 1, flexBasis: '40%', minWidth: 0 },
  itemWide: { flexBasis: '100%' },
  pressed: { opacity: 0.7 },
  preview: { height: DASHBOARD_ROW_HEIGHT },
  sheetCard: { backgroundColor: Colors.bg.primary },
  caption: { flexDirection: 'row', alignItems: 'center', paddingTop: 6, paddingHorizontal: 2 },
  name: { flex: 1, color: Colors.text.secondary, fontSize: 14, fontWeight: '600' },
});
