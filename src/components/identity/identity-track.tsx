import React from 'react';
import { StyleSheet, View } from 'react-native';
import { getIdentityTrackTones } from '../../utils/identity-color-utils';
import { getVoteBar, type IdentityStats } from '../../utils/identity-utils';

interface Props {
  color: string;
  stats: IdentityStats;
  /** Share (0..1) of a week, month or year, filled in place of the votes' bar. */
  share?: number;
}

/** A plain bar with today's votes as its brighter end. */
export function IdentityTrack({ color, stats, share }: Props) {
  const tones = getIdentityTrackTones(color);
  const { fill, today } = share === undefined ? getVoteBar(stats) : { fill: share, today: 0 };
  return (
    <View style={[styles.track, { backgroundColor: tones.empty }]}>
      <View style={[styles.fill, { width: `${fill * 100}%`, backgroundColor: tones.fill }]} />
      <View
        style={[
          styles.fill,
          { left: `${(fill - today) * 100}%`, width: `${today * 100}%`, backgroundColor: tones.today },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 14, borderRadius: 7, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
});
