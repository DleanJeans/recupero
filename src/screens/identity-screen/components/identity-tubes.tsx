import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { IdentityWithVotes } from '../../../hooks/use-identity-votes';
import { useMeasuredWidth } from '../../../hooks/use-wide-layout';
import { getTubeLayout, TUBE_GAP } from '../../../utils/identity-layout-utils';
import type { PeriodStrength } from '../../../utils/identity-period-utils';
import { WIDE_CONTENT_MAX } from '../../../utils/wide-layout-utils';
import { IdentityTube } from './identity-tube';

interface Props {
  items: ReadonlyArray<IdentityWithVotes & { strength: PeriodStrength | null }>;
  onOpen: (identityId: string) => void;
}

/** All identities as tubes side by side, in as many as fit. */
export function IdentityTubes({ items, onOpen }: Props) {
  const [width, onLayout] = useMeasuredWidth();
  const window = useWindowDimensions();
  const layout = getTubeLayout(width, window.height, items.length);
  return (
    <View
      style={styles.row}
      onLayout={onLayout}
    >
      {width > 0 &&
        items.map(({ identity, stats, strength }) => (
          <IdentityTube
            key={identity.id}
            identity={identity}
            stats={stats}
            strength={strength}
            width={layout.itemWidth}
            height={layout.tubeHeight}
            onPress={() => onOpen(identity.id)}
          />
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: TUBE_GAP,
    rowGap: 22,
    width: '100%',
    maxWidth: WIDE_CONTENT_MAX,
    alignSelf: 'center',
  },
});
