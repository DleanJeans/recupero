import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useScreenUiStore } from '../../store/screen-ui-store';
import { IDENTITY_PERIOD_OPTIONS } from '../../utils/identity-period-utils';
import { CueSegmentedControl } from '../cues/cue-segmented-control';

/** Week, Month, Year or All, shared by the Identity and Votes screens. */
export function IdentityPeriodControl() {
  const period = useScreenUiStore(state => state.identityPeriod);
  const setPeriod = useScreenUiStore(state => state.setIdentityPeriod);
  return (
    <View style={styles.control}>
      <CueSegmentedControl
        value={period}
        options={IDENTITY_PERIOD_OPTIONS}
        onChange={setPeriod}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  control: { width: '100%', maxWidth: 520, alignSelf: 'center', marginBottom: 14 },
});
