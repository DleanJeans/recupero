import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useSettingsStore } from '../../../store/settings-store';
import type { TaskEntry } from '../../../types/task';
import { Colors } from '../../../utils/colors';
import { toDateString, yesterday } from '../../../utils/date-utils';
import { Label } from '../../../utils/strings';
import { getTaskStarsForDate } from '../../../utils/task-utils';
import { SectionVotes } from './section-votes';

interface SectionHeaderProps {
  title: string;
  tasks: TaskEntry[];
}

export const SectionHeader = React.memo(function SectionHeader({ title, tasks }: SectionHeaderProps) {
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const today = useMemo(() => toDateString(new Date(), dayCutoffHour), [dayCutoffHour]);
  const yesterdayStr = useMemo(() => toDateString(yesterday(new Date(), dayCutoffHour)), [dayCutoffHour]);
  const sectionDate = (() => {
    if (title === Label.TODAY) return today;
    if (title === Label.YESTERDAY) return yesterdayStr;
    return null;
  })();

  const taskStars = useMemo(() => (sectionDate ? getTaskStarsForDate(tasks, sectionDate) : 0), [tasks, sectionDate]);

  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeaderLeft}>
        <Text style={styles.sectionHeaderText}>{title}</Text>
        {sectionDate && <SectionVotes dateStr={sectionDate} />}
        {taskStars > 0 && (
          <View
            style={styles.sectionStarBadge}
            accessibilityLabel={`${taskStars} task stars ${title.toLowerCase()}`}
          >
            <Ionicons
              name="star"
              size={12}
              color={Colors.star.filled}
            />
            <Text style={styles.sectionStarBadgeText}>{taskStars}</Text>
          </View>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 4,
    marginHorizontal: 16,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionHeaderText: {
    color: Colors.text.faint,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionStarBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.bg.input,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  sectionStarBadgeText: {
    color: Colors.text.primary,
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
