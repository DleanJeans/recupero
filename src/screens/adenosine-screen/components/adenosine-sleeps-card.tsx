import React, { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { NEED_TONE_COLORS } from '../../../components/needs/need-bar-row';
import { Text } from '../../../components/text';
import { useAdenosineStore } from '../../../store/adenosine-store';
import type { AdenosineSleepResult } from '../../../utils/adenosine-utils';
import { formatAdenosineHours, formatSleepDay, getAdenosineTone } from '../../../utils/adenosine-utils';
import { Colors } from '../../../utils/colors';
import { formatDuration, formatTime } from '../../../utils/time-utils';

const SHOWN = 5;
/** Larger system text would push the last column off the card. */
const MAX_FONT_SCALE = 1.1;

interface AdenosineSleepsCardProps {
  sleeps: readonly AdenosineSleepResult[];
}

/** Recent sleeps as a table, newest first: when, time asleep, and the buildup before and after. */
export function AdenosineSleepsCard({ sleeps }: AdenosineSleepsCardProps) {
  const maxHours = useAdenosineStore(state => state.maxHours);
  // The table keeps its tallest height while the screen is open, so the settings below don't move as you drag them.
  const tallest = useRef(0);
  const shown = sleeps.slice(0, SHOWN);
  tallest.current = Math.max(tallest.current, shown.length);
  if (tallest.current === 0) return null;
  const blanks = Array.from({ length: tallest.current - shown.length }, (_, i) => `blank-${i}`);
  // Laid out column by column, so each column is as wide as its own longest text.
  const columns: Column[] = [
    { key: 'day', header: 'DAY', cells: shown.map(sleep => ({ text: formatSleepDay(sleep.start), strong: true })) },
    { key: 'from', header: 'FROM', align: 'center', cells: shown.map(sleep => ({ text: formatTime(sleep.start) })) },
    {
      key: 'dash',
      header: '\u00a0',
      align: 'center',
      cells: shown.map(() => ({ text: '—', color: Colors.text.muted })),
    },
    { key: 'to', header: 'TO', align: 'center', cells: shown.map(sleep => ({ text: formatTime(sleep.end) })) },
    {
      key: 'asleep',
      header: 'ASLEEP',
      align: 'right',
      cells: shown.map(sleep => ({ text: formatDuration(sleep.asleepHours * 3_600_000) })),
    },
    {
      key: 'before',
      header: 'BEFORE',
      align: 'right',
      cells: shown.map(sleep => ({
        text: formatAdenosineHours(sleep.before),
        color: NEED_TONE_COLORS[getAdenosineTone(sleep.before, maxHours)],
        strong: true,
      })),
    },
    {
      key: 'after',
      header: 'AFTER',
      align: 'right',
      cells: shown.map(sleep => ({
        text: formatAdenosineHours(sleep.after),
        color: NEED_TONE_COLORS[getAdenosineTone(sleep.after, maxHours)],
        strong: true,
      })),
    },
  ];
  return (
    <View style={styles.card}>
      {columns.map(column => (
        <View
          key={column.key}
          style={styles.column}
        >
          <Text
            style={[styles.cell, styles.headerText, column.align && { textAlign: column.align }]}
            numberOfLines={1}
            ellipsizeMode="clip"
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {column.header}
          </Text>
          {column.cells.map((cell, index) => (
            <Text
              key={`${shown[index].logId}-${shown[index].start}`}
              style={[
                styles.cell,
                styles.cellText,
                index > 0 && styles.rowDivider,
                // The first column's times read better lined up on the right, next to the dash.
                column.align && { textAlign: column.align === 'center' ? 'right' : column.align },
                column.key === 'dash' && styles.centered,
                cell.strong && styles.strong,
                cell.color != null && { color: cell.color },
              ]}
              numberOfLines={1}
              ellipsizeMode="clip"
              maxFontSizeMultiplier={MAX_FONT_SCALE}
            >
              {cell.text}
            </Text>
          ))}
          {blanks.map(key => (
            <Text
              key={key}
              style={[styles.cell, styles.cellText]}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
            >
              {' '}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

interface Column {
  key: string;
  header: string;
  /** Header alignment; times are right-aligned under a centred header, numbers right under a right one. */
  align?: 'center' | 'right';
  cells: { text: string; color?: string; strong?: boolean }[];
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 8,
    paddingBottom: 4,
  },
  column: { flexGrow: 1 },
  cell: { paddingHorizontal: 3, paddingVertical: 8 },
  headerText: {
    color: Colors.text.faint,
    fontSize: 10.5,
    fontWeight: '700',
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.default,
  },
  cellText: { color: Colors.text.secondary, fontSize: 13 },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border.default },
  strong: { color: Colors.text.primary, fontWeight: '700' },
  centered: { textAlign: 'center' },
});
