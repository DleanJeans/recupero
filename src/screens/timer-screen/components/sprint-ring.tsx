import React from 'react';
import { StyleSheet } from 'react-native';
import { ProgressRing } from '../../../components/progress-ring';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface Props {
  share: number;
  size: number;
  color: string;
  /** Big text in the middle. */
  time: string;
  caption: string;
  /** Caption in the ring's colour. */
  highlight?: boolean;
}

/** The countdown ring of the 2-minute timer. */
export const SprintRing = React.memo(function SprintRing({ share, size, color, time, caption, highlight }: Props) {
  return (
    <ProgressRing
      share={share}
      size={size}
      thickness={14}
      color={color}
      trackColor={Colors.bg.input}
    >
      <Text
        style={[styles.time, { fontSize: Math.round(size * 0.22) }]}
        numberOfLines={1}
      >
        {time}
      </Text>
      <Text
        style={[styles.caption, highlight && { color, fontWeight: '800' }]}
        numberOfLines={1}
      >
        {caption}
      </Text>
    </ProgressRing>
  );
});

const styles = StyleSheet.create({
  time: { color: Colors.text.primary, fontWeight: '800', fontVariant: ['tabular-nums'] },
  caption: { color: Colors.text.muted, fontSize: 13 },
});
