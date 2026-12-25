import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ColumnFlow } from '../../components/column-flow';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text } from '../../components/text';
import { useCheckIn } from '../../hooks/use-check-in';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { CheckInLogRow } from './components/check-in-log-row';
import { CheckInSettings } from './components/check-in-settings';
import { CheckInStats } from './components/check-in-stats';

const RECENT_LOGS = 12;

/** Check-in level, streak, recent logs and the nudge settings. */
export function CheckInScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const checkIn = useCheckIn();
  const recent = useMemo(() => [...checkIn.events].reverse().slice(0, RECENT_LOGS), [checkIn.events]);

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title="Check in"
        showBalance={false}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      >
        <ColumnFlow gap={12}>
          <CheckInStats checkIn={checkIn} />

          <Pressable
            style={({ pressed }) => [styles.moodLink, pressed && styles.pressed]}
            onPress={() => navigation.navigate('Mood')}
            accessibilityRole="button"
          >
            <Text style={styles.moodLinkText}>Your mood calendar and mix are on Mood</Text>
            <Ionicons
              name="chevron-forward"
              size={16}
              color={Colors.text.muted}
            />
          </Pressable>

          <View style={styles.section}>
            <CueSectionLabel>Recent logs</CueSectionLabel>
            {recent.map(event => (
              <CheckInLogRow
                key={event.id}
                event={event}
              />
            ))}
          </View>

          <View style={styles.section}>
            <CueSectionLabel>Settings</CueSectionLabel>
            <CheckInSettings />
          </View>
        </ColumnFlow>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  section: { gap: 8 },
  moodLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 12,
  },
  moodLinkText: { flex: 1, minWidth: 0, color: Colors.text.secondary, fontSize: 14 },
  pressed: { opacity: 0.72 },
});
