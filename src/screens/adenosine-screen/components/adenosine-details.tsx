import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type { useAdenosine } from '../../../hooks/use-adenosine';
import { useAdenosineStore } from '../../../store/adenosine-store';
import { formatAdenosineHours, formatRedSince } from '../../../utils/adenosine-utils';
import { Colors } from '../../../utils/colors';
import { formatDuration, formatTime } from '../../../utils/time-utils';

const MS_PER_HOUR = 3_600_000;

interface AdenosineDetailsProps {
  adenosine: ReturnType<typeof useAdenosine>;
}

/** What's behind the built-up number: left over from the last sleep, time awake, when it's red and the sleep to clear it. */
export function AdenosineDetails({ adenosine }: AdenosineDetailsProps) {
  const model = useAdenosineStore(state => state.model);
  const { hours, wokeAt, leftover, hitMaxAt, redAt, sleepToClearMs, now } = adenosine;
  if (hours == null || wokeAt == null) return null;
  const rows: Array<{ label: string; value: string; color?: string }> = [
    { label: 'Left over from last sleep', value: formatAdenosineHours(leftover ?? 0) },
    {
      label: `Awake since ${formatTime(wokeAt)}`,
      // On the curve the longer you're up the less each hour adds, so these hours aren't a term in a sum.
      value: `${model === 'linear' ? '+' : ''}${formatAdenosineHours((now - wokeAt) / MS_PER_HOUR)}`,
    },
    hitMaxAt != null
      ? { label: 'Hit max (red)', value: formatRedSince(hitMaxAt, now, ts => formatTime(ts), formatDuration) }
      : { label: 'Red at', value: redAt != null ? formatTime(redAt) : '–' },
    {
      label: model === 'curve' ? 'Sleep to feel rested' : 'Sleep to clear it all',
      value:
        sleepToClearMs != null && sleepToClearMs >= 60_000
          ? formatDuration(sleepToClearMs)
          : model === 'curve'
            ? 'Already rested'
            : 'Nothing to clear',
      color: Colors.typeText.desirable,
    },
  ];

  return (
    <View style={styles.card}>
      {rows.map((row, index) => (
        <View
          key={row.label}
          style={[styles.kv, index === 0 && styles.first]}
        >
          <Text
            style={styles.kvLabel}
            numberOfLines={1}
          >
            {row.label}
          </Text>
          <Text
            style={[styles.kvValue, row.color != null && { color: row.color }]}
            numberOfLines={1}
          >
            {row.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  kv: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border.default,
  },
  first: { borderTopWidth: 0 },
  kvLabel: { color: Colors.text.muted, fontSize: 14, flexShrink: 1 },
  kvValue: { color: Colors.text.primary, fontSize: 14, fontWeight: '700', flexShrink: 0 },
});
