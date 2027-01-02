import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { usePartMeeting } from '../../hooks/use-part-meeting';
import { usePartsStore } from '../../store/parts-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { getOpenDraft } from '../../utils/part-utils';
import { Button } from '../button';
import { NextStepCard } from './next-step-card';
import { PartButtonLabel } from './part-button-label';

interface PartsActionsProps {
  onAsk: (partId: string) => void;
}

/** The bottom of the Parts screen: the next step, then Check in and Meet a part. */
export function PartsActions({ onAsk }: PartsActionsProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const empty = usePartsStore(state => state.parts.length === 0);
  const draftId = usePartsStore(state => getOpenDraft(state.drafts)?.id);
  const { meet, resume } = usePartMeeting();

  return (
    <View style={styles.actions}>
      <NextStepCard onAsk={onAsk} />
      {empty ? (
        <Button
          variant="primary"
          onPress={() => (draftId ? resume(draftId) : meet())}
        >
          {draftId ? 'Carry on' : 'Start'}
        </Button>
      ) : (
        <View style={styles.row}>
          <Button
            style={styles.half}
            onPress={() => navigation.navigate('PartCheckIn')}
            accessibilityLabel="Check in"
          >
            <PartButtonLabel label="Check in">
              <Ionicons
                name="ear"
                size={18}
                color={Colors.text.primary}
              />
            </PartButtonLabel>
          </Button>
          <Button
            variant="primary"
            style={styles.half}
            onPress={() => meet()}
            accessibilityLabel="Meet a part"
          >
            <PartButtonLabel
              label="Meet a part"
              dark
            >
              <Ionicons
                name="add"
                size={20}
                color={Colors.bg.dark}
              />
            </PartButtonLabel>
          </Button>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1, flexBasis: 0, paddingHorizontal: 8 },
});
