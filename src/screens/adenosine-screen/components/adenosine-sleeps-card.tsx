import React from 'react';
import { StyleSheet, View } from 'react-native';
import { NEED_TONE_COLORS } from '../../../components/needs/need-bar-row';
import { Text } from '../../../components/text';
import { useAdenosineStore } from '../../../store/adenosine-store';
import type { AdenosineSleepResult } from '../../../utils/adenosine-utils';
import { formatAdenosineHours, formatSleepDay, getAdenosineTone } from '../../../utils/adenosine-utils';
import { Colors } from '../../../utils/colors';
import { formatDuration, formatTime } from '../../../utils/time-utils';

const SHOWN = 5;

interface AdenosineSleepsCardProps {
  sleeps: readonly AdenosineSleepResult[];
}

/** Recent sleeps as a table, newest first: when, time asleep, and the buildup before and after. */
export function AdenosineSleepsCard({ sleeps }: AdenosineSleepsCardProps) {
  const maxHours = useAdenosineStore(state => state.maxHours);
  if (sleeps.length === 0) return null;
  return (
    <View style={styles.card}>
      <View style={[styles.row, styles.headerRow]}>
        <Cell
          style={styles.day}
          header
        >
          DAY
        </Cell>
        <Cell
          style={styles.time}
          header
          center
        >
          FROM
        </Cell>
        <View style={styles.dash} />
        <Cell
          style={styles.time}
          header
          center
        >
          TO
        </Cell>
        <Cell
          style={styles.asleep}
          header
          right
        >
          ASLEEP
        </Cell>
        <Cell
          style={styles.hours}
          header
          right
        >
          BEFORE
        </Cell>
        <Cell
          style={styles.hours}
          header
          right
        >
          AFTER
        </Cell>
      </View>
      {sleeps.slice(0, SHOWN).map((sleep, index) => (
        <View
          key={`${sleep.logId}-${sleep.start}`}
          style={[styles.row, index > 0 && styles.rowDivider]}
        >
          <Cell
            style={styles.day}
            strong
          >
            {formatSleepDay(sleep.start)}
          </Cell>
          <Cell
            style={styles.time}
            right
          >
            {formatTime(sleep.start)}
          </Cell>
          <Text
            style={[styles.dash, styles.dashText]}
            numberOfLines={1}
          >
            —
          </Text>
          <Cell
            style={styles.time}
            right
          >
            {formatTime(sleep.end)}
          </Cell>
          <Cell
            style={styles.asleep}
            right
          >
            {formatDuration(sleep.asleepHours * 3_600_000)}
          </Cell>
          <Cell
            style={styles.hours}
            right
            color={NEED_TONE_COLORS[getAdenosineTone(sleep.before, maxHours)]}
          >
            {formatAdenosineHours(sleep.before)}
          </Cell>
          <Cell
            style={styles.hours}
            right
            color={Colors.type.desirable}
          >
            {formatAdenosineHours(sleep.after)}
          </Cell>
        </View>
      ))}
    </View>
  );
}

interface CellProps {
  children: string;
  style: object;
  header?: boolean;
  strong?: boolean;
  right?: boolean;
  center?: boolean;
  color?: string;
}

function Cell({ children, style, header, strong, right, center, color }: CellProps) {
  return (
    <Text
      style={[
        header ? styles.headerText : styles.cellText,
        strong && styles.strong,
        right && styles.right,
        center && styles.centered,
        color != null && { color, fontWeight: '700' },
        style,
      ]}
      numberOfLines={1}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 12,
    paddingBottom: 4,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 8 },
  headerRow: { borderBottomWidth: 1, borderBottomColor: Colors.border.default, paddingBottom: 6 },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border.default },
  headerText: { color: Colors.text.faint, fontSize: 10.5, fontWeight: '700', letterSpacing: 0.8 },
  cellText: { color: Colors.text.secondary, fontSize: 13 },
  strong: { color: Colors.text.primary, fontWeight: '700' },
  right: { textAlign: 'right' },
  centered: { textAlign: 'center' },
  day: { width: 34 },
  time: { flex: 1, flexBasis: 0, minWidth: 54 },
  dash: { width: 12 },
  dashText: { color: Colors.text.muted, fontSize: 13, textAlign: 'center' },
  asleep: { flex: 1, flexBasis: 0, minWidth: 54 },
  hours: { flex: 1, flexBasis: 0, minWidth: 42 },
});
