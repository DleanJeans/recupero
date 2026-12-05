import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useHealthStore } from '../../store/health-store';
import { Colors } from '../../utils/colors';
import { getGoogleHealthClientId } from '../../utils/google-health-auth';

/** Needs that Fitbit sleep data fills. */
const FITBIT_NEED_IDS = ['energy', 'body'];

/** Small warning badge on a need's emoji when Fitbit is set up in this build but disconnected. */
export function FitbitWarningBadge({ needId }: { needId: string }) {
  const disconnected = useHealthStore(state => state.tokens == null);
  if (!FITBIT_NEED_IDS.includes(needId) || !disconnected || getGoogleHealthClientId() == null) return null;
  return (
    <View
      style={styles.badge}
      accessibilityLabel="Fitbit disconnected"
    >
      <Ionicons
        name="warning"
        size={11}
        color={Colors.type.neutral}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    backgroundColor: Colors.bg.card,
    borderRadius: 6,
    padding: 1,
  },
});
