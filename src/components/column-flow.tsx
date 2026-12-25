import React from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { useColumns } from '../hooks/use-wide-layout';
import { splitIntoColumns, WIDE_CONTENT_MAX } from '../utils/wide-layout-utils';

interface ColumnFlowProps {
  /** 3 lets the sections spread over three columns from THREE_COLUMN_MIN of content. */
  maxCols?: 2 | 3;
  /** Space between sections (columns sit at least 16 apart). */
  gap?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Lays its children (a screen's sections) out by the shared column rule: one column in portrait, side-by-side
 * columns in landscape, filled top to bottom in reading order. A lone section keeps to the first column, so it doesn't
 * stretch across the page and then shrink when a second one appears.
 */
export function ColumnFlow({ maxCols = 2, gap = 16, style, children }: ColumnFlowProps) {
  const [columns, onLayout] = useColumns(maxCols);
  const items = React.Children.toArray(children);
  if (columns === 1) {
    return (
      <View
        style={[{ gap }, style]}
        onLayout={onLayout}
      >
        {children}
      </View>
    );
  }
  return (
    <View
      style={[styles.row, { gap: Math.max(gap, 16) }, style]}
      onLayout={onLayout}
    >
      {(items.length < 2 ? [items, []] : splitIntoColumns(items, columns)).map((run, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: columns are positional
        <View
          key={index}
          style={[styles.column, { gap }]}
        >
          {run}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    width: '100%',
    maxWidth: WIDE_CONTENT_MAX,
    alignSelf: 'center',
  },
  column: { flex: 1, flexBasis: 0, minWidth: 0 },
});
